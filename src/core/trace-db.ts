/**
 * trace-db.ts — SQLite-backed requirement ↔ design ↔ code ↔ test link graph.
 *
 * Supports the /trace skill: creates and queries a traceability matrix so
 * that every requirement has a design decision, every design decision has
 * code, and every code path has tests.
 *
 * Schema:
 *   nodes  (id TEXT PK, type TEXT, label TEXT, file TEXT, line INT, meta JSON)
 *   edges  (from_id TEXT, to_id TEXT, rel TEXT, created_at TEXT)
 *
 * Node types: requirement | design | code | test
 * Edge rels:  implements | tests | traces | refines
 *
 * Falls back to in-memory JSON when better-sqlite3 is not installed.
 */

import * as fs from 'fs';
import * as path from 'path';
import { ensureDir } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export type NodeType = 'requirement' | 'design' | 'code' | 'test';
export type EdgeRel = 'implements' | 'tests' | 'traces' | 'refines';

export interface TraceNode {
  id: string;
  type: NodeType;
  label: string;
  file?: string;
  line?: number;
  meta: Record<string, unknown>;
}

export interface TraceEdge {
  fromId: string;
  toId: string;
  rel: EdgeRel;
  createdAt: string;
}

export interface ImpactResult {
  node: TraceNode;
  affected: TraceNode[];
  coverageGaps: TraceNode[];
}

export interface CoverageReport {
  totalRequirements: number;
  coveredByDesign: number;
  coveredByCode: number;
  coveredByTests: number;
  uncoveredRequirements: TraceNode[];
}

// ─── SQLite backend ───────────────────────────────────────────────────────────

type BetterSqlite3 = typeof import('better-sqlite3');
type Database = InstanceType<BetterSqlite3>;

function tryLoadSqlite(): BetterSqlite3 | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('better-sqlite3') as BetterSqlite3;
  } catch {
    return null;
  }
}

// ─── In-memory fallback ───────────────────────────────────────────────────────

interface MemStore {
  nodes: TraceNode[];
  edges: TraceEdge[];
}

// ─── TraceDB class ────────────────────────────────────────────────────────────

export class TraceDB {
  private readonly dbPath: string;
  private db: Database | null = null;
  private mem: MemStore | null = null;
  private readonly SqliteCtor: BetterSqlite3 | null;

  constructor(projectRoot: string) {
    this.dbPath = path.join(projectRoot, '.magneto', 'trace.db');
    this.SqliteCtor = tryLoadSqlite();
  }

  /** Open (or create) the database. Called lazily on first use. */
  private open(): void {
    if (this.db || this.mem) return;

    if (this.SqliteCtor) {
      ensureDir(path.dirname(this.dbPath));
      this.db = new this.SqliteCtor(this.dbPath);
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS nodes (
          id         TEXT PRIMARY KEY,
          type       TEXT NOT NULL,
          label      TEXT NOT NULL,
          file       TEXT,
          line       INTEGER,
          meta       TEXT NOT NULL DEFAULT '{}'
        );
        CREATE TABLE IF NOT EXISTS edges (
          from_id    TEXT NOT NULL,
          to_id      TEXT NOT NULL,
          rel        TEXT NOT NULL,
          created_at TEXT NOT NULL,
          PRIMARY KEY (from_id, to_id, rel)
        );
        CREATE INDEX IF NOT EXISTS edges_from ON edges(from_id);
        CREATE INDEX IF NOT EXISTS edges_to   ON edges(to_id);
      `);
      logger.debug('trace-db: opened SQLite database at ' + this.dbPath);
    } else {
      logger.warn(
        'trace-db: better-sqlite3 not available — using in-memory store. ' +
          'Run "npm install better-sqlite3" for persistent traceability.'
      );
      this.mem = { nodes: [], edges: [] };
    }
  }

  /** Add or upsert a node. */
  upsertNode(node: TraceNode): void {
    this.open();
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO nodes (id, type, label, file, line, meta)
           VALUES (@id, @type, @label, @file, @line, @meta)
           ON CONFLICT(id) DO UPDATE SET
             type  = excluded.type,
             label = excluded.label,
             file  = excluded.file,
             line  = excluded.line,
             meta  = excluded.meta`
        )
        .run({
          id: node.id,
          type: node.type,
          label: node.label,
          file: node.file ?? null,
          line: node.line ?? null,
          meta: JSON.stringify(node.meta),
        });
    } else {
      const idx = this.mem!.nodes.findIndex((n) => n.id === node.id);
      if (idx >= 0) this.mem!.nodes[idx] = node;
      else this.mem!.nodes.push(node);
    }
  }

  /** Add an edge (idempotent). */
  addEdge(edge: TraceEdge): void {
    this.open();
    if (this.db) {
      this.db
        .prepare(
          `INSERT OR IGNORE INTO edges (from_id, to_id, rel, created_at)
           VALUES (@fromId, @toId, @rel, @createdAt)`
        )
        .run(edge);
    } else {
      const exists = this.mem!.edges.some(
        (e) => e.fromId === edge.fromId && e.toId === edge.toId && e.rel === edge.rel
      );
      if (!exists) this.mem!.edges.push(edge);
    }
  }

  /** Get a node by ID. */
  getNode(id: string): TraceNode | null {
    this.open();
    if (this.db) {
      const row = this.db.prepare('SELECT * FROM nodes WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      return row ? rowToNode(row) : null;
    }
    return this.mem!.nodes.find((n) => n.id === id) ?? null;
  }

  /** List all nodes, optionally filtered by type. */
  listNodes(type?: NodeType): TraceNode[] {
    this.open();
    if (this.db) {
      const rows = type
        ? (this.db.prepare('SELECT * FROM nodes WHERE type = ?').all(type) as Record<
            string,
            unknown
          >[])
        : (this.db.prepare('SELECT * FROM nodes').all() as Record<string, unknown>[]);
      return rows.map(rowToNode);
    }
    return type ? this.mem!.nodes.filter((n) => n.type === type) : [...this.mem!.nodes];
  }

  /** List all edges, optionally filtered by rel. */
  listEdges(rel?: EdgeRel): TraceEdge[] {
    this.open();
    if (this.db) {
      const rows = rel
        ? (this.db.prepare('SELECT * FROM edges WHERE rel = ?').all(rel) as Record<
            string,
            unknown
          >[])
        : (this.db.prepare('SELECT * FROM edges').all() as Record<string, unknown>[]);
      return rows.map(rowToEdge);
    }
    return rel ? this.mem!.edges.filter((e) => e.rel === rel) : [...this.mem!.edges];
  }

  /** Find all nodes reachable from a given node (BFS). */
  impact(nodeId: string): ImpactResult {
    this.open();
    const root = this.getNode(nodeId);
    if (!root) throw new Error(`trace-db: node not found: ${nodeId}`);

    const visited = new Set<string>([nodeId]);
    const queue = [nodeId];
    const affected: TraceNode[] = [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const outgoing = this.listEdges().filter((e) => e.fromId === current);
      for (const edge of outgoing) {
        if (!visited.has(edge.toId)) {
          visited.add(edge.toId);
          queue.push(edge.toId);
          const node = this.getNode(edge.toId);
          if (node) affected.push(node);
        }
      }
    }

    const coverageGaps = affected.filter(
      (n) => n.type === 'code' && !affected.some((t) => t.type === 'test')
    );

    return { node: root, affected, coverageGaps };
  }

  /** Generate a coverage report: which requirements have design/code/test chains. */
  coverage(): CoverageReport {
    this.open();
    const requirements = this.listNodes('requirement');
    const edges = this.listEdges();

    const coveredByDesign = requirements.filter((r) =>
      edges.some((e) => e.fromId === r.id && e.rel === 'traces')
    );
    const coveredByCode = requirements.filter((r) => {
      const designs = edges
        .filter((e) => e.fromId === r.id && e.rel === 'traces')
        .map((e) => e.toId);
      return designs.some((d) => edges.some((e) => e.fromId === d && e.rel === 'implements'));
    });
    const coveredByTests = requirements.filter((r) => {
      const designs = edges
        .filter((e) => e.fromId === r.id && e.rel === 'traces')
        .map((e) => e.toId);
      const codes = designs.flatMap((d) =>
        edges.filter((e) => e.fromId === d && e.rel === 'implements').map((e) => e.toId)
      );
      return codes.some((c) => edges.some((e) => e.fromId === c && e.rel === 'tests'));
    });

    const uncoveredRequirements = requirements.filter(
      (r) => !coveredByCode.some((c) => c.id === r.id)
    );

    return {
      totalRequirements: requirements.length,
      coveredByDesign: coveredByDesign.length,
      coveredByCode: coveredByCode.length,
      coveredByTests: coveredByTests.length,
      uncoveredRequirements,
    };
  }

  /** Export the full graph as JSON (for sprint artifact trace.json). */
  toJSON(): { nodes: TraceNode[]; edges: TraceEdge[] } {
    return { nodes: this.listNodes(), edges: this.listEdges() };
  }

  /** Import from a previously exported JSON artifact. */
  fromJSON(data: { nodes: TraceNode[]; edges: TraceEdge[] }): void {
    for (const node of data.nodes) this.upsertNode(node);
    for (const edge of data.edges) this.addEdge(edge);
  }

  /** Close the database connection (no-op for in-memory). */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  /** Whether this instance is backed by SQLite (vs in-memory). */
  get isPersistent(): boolean {
    return this.SqliteCtor !== null;
  }
}

// ─── Row converters ───────────────────────────────────────────────────────────

function rowToNode(row: Record<string, unknown>): TraceNode {
  return {
    id: row['id'] as string,
    type: row['type'] as NodeType,
    label: row['label'] as string,
    file: (row['file'] as string | null) ?? undefined,
    line: (row['line'] as number | null) ?? undefined,
    meta: JSON.parse((row['meta'] as string) || '{}') as Record<string, unknown>,
  };
}

function rowToEdge(row: Record<string, unknown>): TraceEdge {
  return {
    fromId: row['from_id'] as string,
    toId: row['to_id'] as string,
    rel: row['rel'] as EdgeRel,
    createdAt: row['created_at'] as string,
  };
}

// ─── Singleton ────────────────────────────────────────────────────────────────

const instances = new Map<string, TraceDB>();

export function getTraceDB(projectRoot: string): TraceDB {
  const existing = instances.get(projectRoot);
  if (existing) return existing;
  const db = new TraceDB(projectRoot);
  instances.set(projectRoot, db);
  return db;
}
