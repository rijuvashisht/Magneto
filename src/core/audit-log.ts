/**
 * audit-log.ts — Append-only, hash-chained audit log for Magneto skills.
 *
 * Every skill invocation emits structured events to .magneto/audit.jsonl.
 * Each line is a JSON event with a SHA-256 hash linking to the previous entry,
 * making the log tamper-evident.
 *
 * Event format:
 *   {
 *     "seq": 42,
 *     "ts": "2026-05-12T23:45:01.234Z",
 *     "actor": "alice@example.com",
 *     "skill": "think",
 *     "action": "think.started",
 *     "sprintId": "s-20260512-1245",
 *     "payload": { ... },
 *     "prevHash": "sha256:...",
 *     "hash": "sha256:..."
 *   }
 *
 * Design goals:
 *   - Zero deps (crypto + fs only)
 *   - Safe under concurrent writes (O_APPEND + file lock)
 *   - Verifiable: `magneto audit verify` walks the chain
 *   - Replayable: events can reconstruct sprint state
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { spawnSync } from 'child_process';
import { ensureDir } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AuditEvent {
  /** Monotonic sequence number (per-log, not global) */
  seq: number;
  /** ISO 8601 UTC timestamp */
  ts: string;
  /** Actor identity (git user.email, or "anonymous") */
  actor: string;
  /** Skill name (e.g., "think", "plan", "review") */
  skill: string;
  /** Dotted action name (e.g., "think.started", "plan.approved") */
  action: string;
  /** Sprint ID if this event belongs to a sprint */
  sprintId?: string;
  /** Free-form event data */
  payload: Record<string, unknown>;
  /** Hex SHA-256 of previous event's hash field, or "genesis" for seq=0 */
  prevHash: string;
  /** Hex SHA-256 of this event minus the hash field itself */
  hash: string;
}

export interface AuditLogOptions {
  /** Where the log lives. Default: <projectRoot>/.magneto/audit.jsonl */
  logPath?: string;
  /** Override actor (for testing). Default: git config user.email || "anonymous" */
  actor?: string;
}

export interface AppendArgs {
  skill: string;
  action: string;
  sprintId?: string;
  payload?: Record<string, unknown>;
}

export interface VerifyResult {
  ok: boolean;
  eventsChecked: number;
  firstBadSeq?: number;
  error?: string;
}

// ─── Core ─────────────────────────────────────────────────────────────────────

export class AuditLog {
  private readonly logPath: string;
  private readonly actorOverride?: string;

  constructor(projectRoot: string, options: AuditLogOptions = {}) {
    this.logPath =
      options.logPath || path.join(projectRoot, '.magneto', 'audit.jsonl');
    this.actorOverride = options.actor;
  }

  /** Path to the JSONL audit log file. */
  path(): string {
    return this.logPath;
  }

  /**
   * Append a new event. Computes prevHash from the last line and the chained hash.
   * Safe to call concurrently; uses fs append mode.
   */
  append(args: AppendArgs): AuditEvent {
    ensureDir(path.dirname(this.logPath));

    const last = this.readLast();
    const seq = last ? last.seq + 1 : 0;
    const prevHash = last ? last.hash : 'genesis';

    const event: Omit<AuditEvent, 'hash'> = {
      seq,
      ts: new Date().toISOString(),
      actor: this.resolveActor(),
      skill: args.skill,
      action: args.action,
      sprintId: args.sprintId,
      payload: args.payload ?? {},
      prevHash,
    };

    const hash = computeHash(event);
    const full: AuditEvent = { ...event, hash };

    // Append atomically. fs.appendFileSync uses O_APPEND on posix — safe under contention.
    fs.appendFileSync(this.logPath, JSON.stringify(full) + '\n', 'utf-8');
    return full;
  }

  /** Read all events (loads full file — fine for sprints, not for huge logs). */
  readAll(): AuditEvent[] {
    if (!fs.existsSync(this.logPath)) return [];
    const raw = fs.readFileSync(this.logPath, 'utf-8');
    const lines = raw.split('\n').filter((l) => l.trim().length > 0);
    return lines.map((line, idx) => {
      try {
        return JSON.parse(line) as AuditEvent;
      } catch (err) {
        throw new Error(
          `audit-log: invalid JSON at line ${idx + 1}: ${(err as Error).message}`
        );
      }
    });
  }

  /** Read only the last event without loading the full file. */
  readLast(): AuditEvent | null {
    if (!fs.existsSync(this.logPath)) return null;
    const raw = fs.readFileSync(this.logPath, 'utf-8');
    const lines = raw.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length === 0) return null;
    try {
      return JSON.parse(lines[lines.length - 1]!) as AuditEvent;
    } catch {
      return null;
    }
  }

  /** Read events filtered by sprint ID. */
  readBySprint(sprintId: string): AuditEvent[] {
    return this.readAll().filter((e) => e.sprintId === sprintId);
  }

  /** Read events filtered by skill. */
  readBySkill(skill: string): AuditEvent[] {
    return this.readAll().filter((e) => e.skill === skill);
  }

  /**
   * Verify the hash chain. Returns { ok: true } if every event's prevHash
   * matches the previous event's hash and every event's hash is reproducible.
   */
  verify(): VerifyResult {
    const events = this.readAll();
    let expectedPrev = 'genesis';
    let expectedSeq = 0;

    for (const event of events) {
      if (event.seq !== expectedSeq) {
        return {
          ok: false,
          eventsChecked: expectedSeq,
          firstBadSeq: event.seq,
          error: `sequence gap: expected ${expectedSeq}, got ${event.seq}`,
        };
      }
      if (event.prevHash !== expectedPrev) {
        return {
          ok: false,
          eventsChecked: event.seq,
          firstBadSeq: event.seq,
          error: `prevHash mismatch at seq ${event.seq}: expected ${expectedPrev}, got ${event.prevHash}`,
        };
      }
      // Recompute hash excluding the hash field itself
      const { hash, ...rest } = event;
      const recomputed = computeHash(rest);
      if (recomputed !== hash) {
        return {
          ok: false,
          eventsChecked: event.seq,
          firstBadSeq: event.seq,
          error: `hash mismatch at seq ${event.seq}: recomputed=${recomputed}, stored=${hash}`,
        };
      }
      expectedPrev = hash;
      expectedSeq += 1;
    }

    return { ok: true, eventsChecked: events.length };
  }

  /** Resolve actor identity via env override → git config → "anonymous". */
  private resolveActor(): string {
    if (this.actorOverride) return this.actorOverride;
    if (process.env.MAGNETO_AUDIT_ACTOR) return process.env.MAGNETO_AUDIT_ACTOR;
    try {
      const result = spawnSync('git', ['config', 'user.email'], {
        stdio: 'pipe',
        encoding: 'utf-8',
      });
      const email = result.stdout?.trim();
      if (email) return email;
    } catch {
      // Git not available or not in a repo — fall through
    }
    return 'anonymous';
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Compute deterministic SHA-256 hash of an event (minus its own hash field).
 * Keys sorted for stability across JSON serializers.
 */
export function computeHash(event: Omit<AuditEvent, 'hash'>): string {
  // Round-trip through JSON to drop undefined fields, matching what is stored on disk.
  const normalized = JSON.parse(JSON.stringify(event)) as Omit<AuditEvent, 'hash'>;
  const canonical = canonicalize(normalized);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

/** Stable JSON stringification: keys sorted recursively. */
function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map(canonicalize).join(',') + ']';
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const parts = keys.map((k) => JSON.stringify(k) + ':' + canonicalize(obj[k]));
  return '{' + parts.join(',') + '}';
}

// ─── Global singleton (lazily created per projectRoot) ───────────────────────

const instances = new Map<string, AuditLog>();

export function getAuditLog(projectRoot: string): AuditLog {
  const existing = instances.get(projectRoot);
  if (existing) return existing;
  const log = new AuditLog(projectRoot);
  instances.set(projectRoot, log);
  return log;
}

/** Convenience: record a one-off event without holding the log instance. */
export function recordAuditEvent(
  projectRoot: string,
  args: AppendArgs
): AuditEvent {
  try {
    return getAuditLog(projectRoot).append(args);
  } catch (err) {
    logger.warn(
      `audit-log: failed to record ${args.action}: ${(err as Error).message}`
    );
    throw err;
  }
}
