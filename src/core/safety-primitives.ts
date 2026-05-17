/**
 * safety-primitives.ts — Karpathy-inspired safety rails for Magneto.
 *
 * Provides four state-based primitives:
 *   - /careful   → warn before destructive commands (rm -rf, DROP TABLE, etc.)
 *   - /freeze    → restrict edits to one directory
 *   - /guard     → /careful + /freeze combined
 *   - /unfreeze  → release the freeze
 *
 * State persists to .magneto/safety.json so multiple Magneto invocations
 * share the same guard rails. Host agents (Claude, Cursor, etc.) read this
 * file via the SKILL.md contract and honor it.
 *
 * Destructive-command detection is a simple regex list — deliberately
 * conservative. Users can override a single warning or disable careful mode
 * entirely.
 */

import * as path from 'path';
import { ensureDir, writeJson, readJson, fileExists } from '../utils/fs';
import { logger } from '../utils/logger';
import { recordAuditEvent } from './audit-log';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SafetyState {
  /** /careful mode on/off. */
  careful: boolean;
  /** /freeze active: edits restricted to these glob patterns. Empty = no restriction. */
  freezeGlobs: string[];
  /** ISO timestamp of last update. */
  updatedAt: string;
  /** Actor who last changed state. */
  actor: string;
}

export interface DestructiveMatch {
  pattern: string;
  description: string;
  severity: 'high' | 'critical';
}

// ─── Destructive-command patterns ─────────────────────────────────────────────

export const DESTRUCTIVE_PATTERNS: readonly DestructiveMatch[] = [
  {
    pattern: String.raw`\brm\s+(-[rfR]+\s+|--recursive\s+|--force\s+)+`,
    description: 'Recursive file removal (rm -rf)',
    severity: 'critical',
  },
  {
    pattern: String.raw`\bDROP\s+(TABLE|DATABASE|SCHEMA)\b`,
    description: 'SQL schema destruction (DROP TABLE/DATABASE)',
    severity: 'critical',
  },
  {
    pattern: String.raw`\bTRUNCATE\s+TABLE\b`,
    description: 'SQL data wipe (TRUNCATE)',
    severity: 'high',
  },
  {
    pattern: String.raw`\bgit\s+push\s+(-f|--force|--force-with-lease)\b`,
    description: 'Force push',
    severity: 'high',
  },
  {
    pattern: String.raw`\bgit\s+reset\s+--hard\b`,
    description: 'Hard reset (discards uncommitted work)',
    severity: 'high',
  },
  {
    pattern: String.raw`\bgit\s+clean\s+(-[dfx]+)+\b`,
    description: 'Remove untracked files',
    severity: 'high',
  },
  {
    pattern: String.raw`\b(mkfs|dd\s+if=.+\s+of=/dev/)\b`,
    description: 'Filesystem format / raw disk write',
    severity: 'critical',
  },
  {
    pattern: String.raw`:\s*\(\s*\)\s*\{\s*:\|:&\s*\}\s*;\s*:`,
    description: 'Fork bomb',
    severity: 'critical',
  },
  {
    pattern: String.raw`>\s*/dev/sd[a-z]`,
    description: 'Raw disk redirect',
    severity: 'critical',
  },
  {
    pattern: String.raw`\bchmod\s+-R\s+777\b`,
    description: 'Recursive world-writable permissions',
    severity: 'high',
  },
  {
    pattern: String.raw`\bkubectl\s+delete\s+(ns|namespace|cluster)\b`,
    description: 'Kubernetes namespace/cluster deletion',
    severity: 'critical',
  },
  {
    pattern: String.raw`\bterraform\s+destroy\b`,
    description: 'Terraform destroy (removes infrastructure)',
    severity: 'critical',
  },
] as const;

// ─── Core ─────────────────────────────────────────────────────────────────────

export class SafetyController {
  private readonly stateFile: string;
  private readonly projectRoot: string;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.stateFile = path.join(projectRoot, '.magneto', 'safety.json');
  }

  path(): string {
    return this.stateFile;
  }

  /** Load the current safety state. Returns defaults if no state file exists. */
  load(): SafetyState {
    if (!fileExists(this.stateFile)) {
      return {
        careful: false,
        freezeGlobs: [],
        updatedAt: new Date().toISOString(),
        actor: 'default',
      };
    }
    try {
      return readJson<SafetyState>(this.stateFile);
    } catch (err) {
      logger.warn(`safety: corrupt state file, resetting. ${(err as Error).message}`);
      return {
        careful: false,
        freezeGlobs: [],
        updatedAt: new Date().toISOString(),
        actor: 'recovered',
      };
    }
  }

  /** Save the state and emit an audit event. */
  save(next: SafetyState, action: string): SafetyState {
    ensureDir(path.dirname(this.stateFile));
    const updated: SafetyState = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    writeJson(this.stateFile, updated);

    try {
      recordAuditEvent(this.projectRoot, {
        skill: 'safety',
        action,
        payload: {
          careful: updated.careful,
          freezeGlobs: updated.freezeGlobs,
        },
      });
    } catch {
      /* audit failure must not block safety ops */
    }
    return updated;
  }

  // ── /careful ────────────────────────────────────────────────────────────
  enableCareful(actor = 'user'): SafetyState {
    const current = this.load();
    return this.save(
      { ...current, careful: true, actor },
      'careful.activated'
    );
  }

  disableCareful(actor = 'user'): SafetyState {
    const current = this.load();
    return this.save(
      { ...current, careful: false, actor },
      'careful.disabled'
    );
  }

  // ── /freeze ─────────────────────────────────────────────────────────────
  freeze(globs: string[], actor = 'user'): SafetyState {
    if (globs.length === 0) {
      throw new Error('freeze requires at least one path glob');
    }
    const current = this.load();
    return this.save(
      { ...current, freezeGlobs: [...globs], actor },
      'freeze.activated'
    );
  }

  unfreeze(actor = 'user'): SafetyState {
    const current = this.load();
    return this.save(
      { ...current, freezeGlobs: [], actor },
      'unfreeze.activated'
    );
  }

  // ── /guard ──────────────────────────────────────────────────────────────
  guard(globs: string[], actor = 'user'): SafetyState {
    if (globs.length === 0) {
      throw new Error('guard requires at least one path glob (use /careful alone if you only want command warnings)');
    }
    const current = this.load();
    return this.save(
      { ...current, careful: true, freezeGlobs: [...globs], actor },
      'guard.activated'
    );
  }

  /** Check whether a given file path is allowed under current freeze. */
  isPathAllowed(relativePath: string): { allowed: boolean; reason?: string } {
    const state = this.load();
    if (state.freezeGlobs.length === 0) return { allowed: true };
    const matched = state.freezeGlobs.some((glob) => matchGlob(relativePath, glob));
    if (matched) return { allowed: true };
    return {
      allowed: false,
      reason: `Path "${relativePath}" is outside freeze scope: ${state.freezeGlobs.join(', ')}`,
    };
  }

  /** Check a command string for destructive patterns. */
  scanCommand(command: string): DestructiveMatch[] {
    const state = this.load();
    if (!state.careful) return [];
    return DESTRUCTIVE_PATTERNS.filter((pat) =>
      new RegExp(pat.pattern, 'i').test(command)
    );
  }

  /** Record that a user overrode a warning. */
  recordOverride(command: string, reason: string, actor = 'user'): void {
    try {
      recordAuditEvent(this.projectRoot, {
        skill: 'safety',
        action: 'careful.overridden',
        payload: { command, reason, actor },
      });
    } catch {
      /* audit failure non-fatal */
    }
  }
}

// ─── Simple glob matcher ──────────────────────────────────────────────────────

/**
 * Minimal glob matcher. Supports * (segment), ** (any), and literal paths.
 * Does NOT depend on the `glob` package to keep safety-primitives lean.
 */
function matchGlob(p: string, glob: string): boolean {
  // Normalize separators
  const normPath = p.replace(/\\/g, '/');
  const normGlob = glob.replace(/\\/g, '/');

  // Direct prefix match (common case: freeze on a directory)
  if (normPath === normGlob) return true;
  if (normPath.startsWith(normGlob + '/')) return true;

  // Regex conversion
  let regex = '';
  let i = 0;
  while (i < normGlob.length) {
    const c = normGlob[i]!;
    if (c === '*' && normGlob[i + 1] === '*') {
      regex += '.*';
      i += 2;
      if (normGlob[i] === '/') i += 1;
    } else if (c === '*') {
      regex += '[^/]*';
      i += 1;
    } else if (c === '?') {
      regex += '[^/]';
      i += 1;
    } else if (/[.+^${}()|[\]\\]/.test(c)) {
      regex += '\\' + c;
      i += 1;
    } else {
      regex += c;
      i += 1;
    }
  }
  return new RegExp('^' + regex + '(/.*)?$').test(normPath);
}

// ─── Singleton ────────────────────────────────────────────────────────────────

const instances = new Map<string, SafetyController>();

export function getSafetyController(projectRoot: string): SafetyController {
  const existing = instances.get(projectRoot);
  if (existing) return existing;
  const ctrl = new SafetyController(projectRoot);
  instances.set(projectRoot, ctrl);
  return ctrl;
}
