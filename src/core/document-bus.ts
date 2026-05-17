/**
 * document-bus.ts — Skill-to-skill handoff via a shared sprint directory.
 *
 * Every sprint has a directory under .magneto/sprints/<sprint-id>/ containing
 * the artifacts produced by each skill. Downstream skills auto-discover their
 * predecessors by reading well-known filenames.
 *
 * Sprint layout:
 *   .magneto/sprints/<id>/
 *     meta.json          # sprint metadata (title, created, owner, status)
 *     design.md          # /think output
 *     plan.md            # /plan output
 *     plan-reviews.md    # /plan-*-review merged scores
 *     test-plan.md       # /plan-eng-review test matrix
 *     audit.jsonl        # per-sprint audit events (symlink to global log)
 *     trace.json         # requirement ↔ design ↔ code ↔ test link graph
 *     scorecard.json     # plan scores vs audit scores (boomerang)
 *     qa-report.md       # /qa output
 *     review-report.md   # /review output
 *     retro.md           # /retro output
 *
 * This module handles:
 *   - Creating / resolving sprint IDs
 *   - Reading/writing the well-known artifacts
 *   - Listing sprints
 *   - Identifying the "current" sprint based on HEAD branch or last-modified
 */

import * as fs from 'fs';
import * as path from 'path';
import { ensureDir, writeText, readText, writeJson, readJson, fileExists } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export type SprintStatus = 'active' | 'shipped' | 'abandoned' | 'paused';

export interface SprintMeta {
  id: string;
  title: string;
  owner: string;
  createdAt: string;
  updatedAt: string;
  status: SprintStatus;
  branch?: string;
  tags: string[];
}

export type SprintArtifact =
  | 'design'
  | 'plan'
  | 'plan-reviews'
  | 'test-plan'
  | 'review-report'
  | 'qa-report'
  | 'retro'
  | 'scorecard'
  | 'trace';

export interface ArtifactInfo {
  name: SprintArtifact;
  path: string;
  exists: boolean;
  sizeBytes: number;
  modifiedAt?: string;
}

// ─── Filenames ────────────────────────────────────────────────────────────────

const ARTIFACT_FILES: Record<SprintArtifact, string> = {
  design: 'design.md',
  plan: 'plan.md',
  'plan-reviews': 'plan-reviews.md',
  'test-plan': 'test-plan.md',
  'review-report': 'review-report.md',
  'qa-report': 'qa-report.md',
  retro: 'retro.md',
  scorecard: 'scorecard.json',
  trace: 'trace.json',
};

// ─── Core API ─────────────────────────────────────────────────────────────────

export class DocumentBus {
  private readonly projectRoot: string;
  private readonly sprintsDir: string;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.sprintsDir = path.join(projectRoot, '.magneto', 'sprints');
  }

  /** Root directory for all sprints. */
  root(): string {
    return this.sprintsDir;
  }

  /** Create a new sprint. Returns the sprint ID. */
  createSprint(args: {
    title: string;
    owner?: string;
    branch?: string;
    tags?: string[];
  }): SprintMeta {
    const id = generateSprintId(args.title);
    const dir = this.sprintDir(id);
    ensureDir(dir);

    const meta: SprintMeta = {
      id,
      title: args.title,
      owner: args.owner || 'anonymous',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'active',
      branch: args.branch,
      tags: args.tags ?? [],
    };

    writeJson(path.join(dir, 'meta.json'), meta);
    return meta;
  }

  /** Path to a sprint's directory. */
  sprintDir(id: string): string {
    return path.join(this.sprintsDir, id);
  }

  /** Does a sprint exist? */
  exists(id: string): boolean {
    return fileExists(path.join(this.sprintDir(id), 'meta.json'));
  }

  /** Read sprint meta. Throws if missing. */
  readMeta(id: string): SprintMeta {
    const metaPath = path.join(this.sprintDir(id), 'meta.json');
    if (!fileExists(metaPath)) {
      throw new Error(`Sprint not found: ${id}`);
    }
    return readJson<SprintMeta>(metaPath);
  }

  /** Update sprint meta. Merges with existing. */
  updateMeta(id: string, updates: Partial<Omit<SprintMeta, 'id'>>): SprintMeta {
    const current = this.readMeta(id);
    const updated: SprintMeta = {
      ...current,
      ...updates,
      id: current.id,
      updatedAt: new Date().toISOString(),
    };
    writeJson(path.join(this.sprintDir(id), 'meta.json'), updated);
    return updated;
  }

  /** List all sprints, newest first. */
  list(): SprintMeta[] {
    if (!fileExists(this.sprintsDir)) return [];
    const entries = fs.readdirSync(this.sprintsDir, { withFileTypes: true });
    const metas: SprintMeta[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const metaPath = path.join(this.sprintsDir, entry.name, 'meta.json');
      if (!fileExists(metaPath)) continue;
      try {
        metas.push(readJson<SprintMeta>(metaPath));
      } catch (err) {
        logger.warn(`document-bus: corrupt meta for sprint ${entry.name}: ${(err as Error).message}`);
      }
    }
    return metas.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  /**
   * Identify the "current" sprint:
   *   1. $MAGNETO_SPRINT_ID env override
   *   2. Sprint matching the current git branch
   *   3. Most recently updated active sprint
   */
  current(): SprintMeta | null {
    if (process.env.MAGNETO_SPRINT_ID) {
      try {
        return this.readMeta(process.env.MAGNETO_SPRINT_ID);
      } catch {
        /* ignore */
      }
    }

    const all = this.list();
    const currentBranch = detectGitBranch(this.projectRoot);
    if (currentBranch) {
      const byBranch = all.find((s) => s.branch === currentBranch && s.status === 'active');
      if (byBranch) return byBranch;
    }

    const active = all.filter((s) => s.status === 'active');
    return active[0] ?? null;
  }

  /** Read a sprint artifact. Returns null if missing. */
  readArtifact(id: string, artifact: SprintArtifact): string | null {
    const artifactPath = this.artifactPath(id, artifact);
    if (!fileExists(artifactPath)) return null;
    return readText(artifactPath);
  }

  /** Read a JSON artifact. Returns null if missing. */
  readJsonArtifact<T = unknown>(id: string, artifact: SprintArtifact): T | null {
    const raw = this.readArtifact(id, artifact);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as T;
    } catch (err) {
      logger.warn(`document-bus: invalid JSON in ${artifact}: ${(err as Error).message}`);
      return null;
    }
  }

  /** Write a sprint artifact. Ensures sprint directory exists. */
  writeArtifact(id: string, artifact: SprintArtifact, content: string): void {
    if (!this.exists(id)) {
      throw new Error(`Cannot write artifact: sprint ${id} does not exist`);
    }
    const artifactPath = this.artifactPath(id, artifact);
    writeText(artifactPath, content);
    this.updateMeta(id, {});
  }

  /** Write a JSON artifact. */
  writeJsonArtifact(id: string, artifact: SprintArtifact, data: unknown): void {
    if (!this.exists(id)) {
      throw new Error(`Cannot write artifact: sprint ${id} does not exist`);
    }
    const artifactPath = this.artifactPath(id, artifact);
    writeJson(artifactPath, data);
    this.updateMeta(id, {});
  }

  /** Full path to an artifact (may not exist). */
  artifactPath(id: string, artifact: SprintArtifact): string {
    return path.join(this.sprintDir(id), ARTIFACT_FILES[artifact]);
  }

  /** Get info on every artifact in a sprint. */
  listArtifacts(id: string): ArtifactInfo[] {
    return (Object.keys(ARTIFACT_FILES) as SprintArtifact[]).map((artifact) => {
      const p = this.artifactPath(id, artifact);
      const exists = fileExists(p);
      const info: ArtifactInfo = {
        name: artifact,
        path: p,
        exists,
        sizeBytes: 0,
      };
      if (exists) {
        const stat = fs.statSync(p);
        info.sizeBytes = stat.size;
        info.modifiedAt = stat.mtime.toISOString();
      }
      return info;
    });
  }

  /** Check whether a predecessor artifact exists (used by skills to detect chain). */
  hasPredecessor(id: string, artifact: SprintArtifact): boolean {
    return fileExists(this.artifactPath(id, artifact));
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Generate a sprint ID: s-YYYYMMDD-HHMM-<slug>.
 * Slug is a short, filesystem-safe slice of the title.
 */
export function generateSprintId(title: string): string {
  const now = new Date();
  const pad = (n: number): string => n.toString().padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}-${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}`;
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return `s-${stamp}${slug ? '-' + slug : ''}`;
}

function detectGitBranch(projectRoot: string): string | null {
  try {
    const headPath = path.join(projectRoot, '.git', 'HEAD');
    if (!fileExists(headPath)) return null;
    const content = readText(headPath).trim();
    const match = content.match(/^ref:\s+refs\/heads\/(.+)$/);
    return match ? match[1]! : null;
  } catch {
    return null;
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────────

const instances = new Map<string, DocumentBus>();

export function getDocumentBus(projectRoot: string): DocumentBus {
  const existing = instances.get(projectRoot);
  if (existing) return existing;
  const bus = new DocumentBus(projectRoot);
  instances.set(projectRoot, bus);
  return bus;
}
