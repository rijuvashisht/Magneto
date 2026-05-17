import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { TraceDB, getTraceDB, TraceNode, TraceEdge } from '../../src/core/trace-db';

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-trace-'));
  fs.mkdirSync(path.join(root, '.magneto'), { recursive: true });
  return root;
}

function node(id: string, type: TraceNode['type'], label: string): TraceNode {
  return { id, type, label, meta: {} };
}

function edge(fromId: string, toId: string, rel: TraceEdge['rel']): TraceEdge {
  return { fromId, toId, rel, createdAt: new Date().toISOString() };
}

describe('TraceDB: nodes', () => {
  it('upserts and retrieves a node', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'User can log in'));
    const got = db.getNode('req-1');
    expect(got).not.toBeNull();
    expect(got!.label).toBe('User can log in');
    expect(got!.type).toBe('requirement');

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('upsert overwrites an existing node', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'Old label'));
    db.upsertNode(node('req-1', 'requirement', 'New label'));
    expect(db.getNode('req-1')!.label).toBe('New label');

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('getNode returns null for unknown id', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);
    expect(db.getNode('ghost')).toBeNull();
    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('listNodes returns all nodes', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.upsertNode(node('cod-1', 'code', 'C1'));

    expect(db.listNodes()).toHaveLength(3);

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('listNodes filters by type', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('req-2', 'requirement', 'R2'));
    db.upsertNode(node('des-1', 'design', 'D1'));

    const reqs = db.listNodes('requirement');
    expect(reqs).toHaveLength(2);
    expect(reqs.every((n) => n.type === 'requirement')).toBe(true);

    db.close();
    fs.rmSync(root, { recursive: true });
  });
});

describe('TraceDB: edges', () => {
  it('adds and retrieves edges', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));

    const edges = db.listEdges();
    expect(edges).toHaveLength(1);
    expect(edges[0].rel).toBe('traces');

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('addEdge is idempotent', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('a', 'requirement', 'A'));
    db.upsertNode(node('b', 'design', 'B'));
    db.addEdge(edge('a', 'b', 'traces'));
    db.addEdge(edge('a', 'b', 'traces'));

    expect(db.listEdges()).toHaveLength(1);

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('listEdges filters by rel', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.upsertNode(node('cod-1', 'code', 'C1'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));
    db.addEdge(edge('des-1', 'cod-1', 'implements'));

    expect(db.listEdges('traces')).toHaveLength(1);
    expect(db.listEdges('implements')).toHaveLength(1);

    db.close();
    fs.rmSync(root, { recursive: true });
  });
});

describe('TraceDB: impact analysis', () => {
  it('traverses the full chain from requirement', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'User login'));
    db.upsertNode(node('des-1', 'design', 'Auth design'));
    db.upsertNode(node('cod-1', 'code', 'AuthService'));
    db.upsertNode(node('tst-1', 'test', 'LoginTest'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));
    db.addEdge(edge('des-1', 'cod-1', 'implements'));
    db.addEdge(edge('cod-1', 'tst-1', 'tests'));

    const result = db.impact('req-1');
    expect(result.node.id).toBe('req-1');
    expect(result.affected.map((n) => n.id)).toContain('des-1');
    expect(result.affected.map((n) => n.id)).toContain('cod-1');
    expect(result.affected.map((n) => n.id)).toContain('tst-1');

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('throws for unknown node', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);
    expect(() => db.impact('ghost')).toThrow(/node not found/);
    db.close();
    fs.rmSync(root, { recursive: true });
  });
});

describe('TraceDB: coverage report', () => {
  it('reports full coverage for a complete chain', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.upsertNode(node('cod-1', 'code', 'C1'));
    db.upsertNode(node('tst-1', 'test', 'T1'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));
    db.addEdge(edge('des-1', 'cod-1', 'implements'));
    db.addEdge(edge('cod-1', 'tst-1', 'tests'));

    const report = db.coverage();
    expect(report.totalRequirements).toBe(1);
    expect(report.coveredByDesign).toBe(1);
    expect(report.coveredByCode).toBe(1);
    expect(report.coveredByTests).toBe(1);
    expect(report.uncoveredRequirements).toHaveLength(0);

    db.close();
    fs.rmSync(root, { recursive: true });
  });

  it('flags uncovered requirements', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('req-2', 'requirement', 'R2 (no impl)'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.upsertNode(node('cod-1', 'code', 'C1'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));
    db.addEdge(edge('des-1', 'cod-1', 'implements'));

    const report = db.coverage();
    expect(report.totalRequirements).toBe(2);
    expect(report.uncoveredRequirements.map((n) => n.id)).toContain('req-2');

    db.close();
    fs.rmSync(root, { recursive: true });
  });
});

describe('TraceDB: JSON export/import', () => {
  it('round-trips through toJSON / fromJSON', () => {
    const root = makeTmpProject();
    const db = new TraceDB(root);

    db.upsertNode(node('req-1', 'requirement', 'R1'));
    db.upsertNode(node('des-1', 'design', 'D1'));
    db.addEdge(edge('req-1', 'des-1', 'traces'));

    const exported = db.toJSON();
    db.close();

    const root2 = makeTmpProject();
    const db2 = new TraceDB(root2);
    db2.fromJSON(exported);

    expect(db2.listNodes()).toHaveLength(2);
    expect(db2.listEdges()).toHaveLength(1);

    db2.close();
    fs.rmSync(root, { recursive: true });
    fs.rmSync(root2, { recursive: true });
  });
});

describe('getTraceDB singleton', () => {
  it('returns the same instance per project root', () => {
    const root = makeTmpProject();
    const a = getTraceDB(root);
    const b = getTraceDB(root);
    expect(a).toBe(b);
    a.close();
    fs.rmSync(root, { recursive: true });
  });
});
