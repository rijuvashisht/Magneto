import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DocumentBus, generateSprintId, getDocumentBus } from '../../src/core/document-bus';

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-bus-'));
  fs.mkdirSync(path.join(root, '.magneto', 'sprints'), { recursive: true });
  return root;
}

describe('DocumentBus', () => {
  it('creates a sprint and returns meta', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const meta = bus.createSprint({ title: 'Auth refactor', owner: 'alice' });

    expect(meta.id).toMatch(/^s-\d{8}-\d{4}/);
    expect(meta.title).toBe('Auth refactor');
    expect(meta.owner).toBe('alice');
    expect(meta.status).toBe('active');
    expect(bus.exists(meta.id)).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('reads sprint meta back from disk', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const created = bus.createSprint({ title: 'Payment flow' });
    const read = bus.readMeta(created.id);

    expect(read.id).toBe(created.id);
    expect(read.title).toBe('Payment flow');

    fs.rmSync(root, { recursive: true });
  });

  it('throws when reading meta for unknown sprint', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    expect(() => bus.readMeta('nonexistent-id')).toThrow(/Sprint not found/);

    fs.rmSync(root, { recursive: true });
  });

  it('lists sprints, newest first', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    bus.createSprint({ title: 'First' });
    // Tiny delay to ensure different timestamps
    const s2 = bus.createSprint({ title: 'Second' });

    const all = bus.list();
    expect(all.length).toBeGreaterThanOrEqual(2);
    // Newest should be at index 0
    expect(all[0].id).toBe(s2.id);

    fs.rmSync(root, { recursive: true });
  });

  it('returns empty list when no sprints exist', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    expect(bus.list()).toEqual([]);

    fs.rmSync(root, { recursive: true });
  });

  it('writes and reads a markdown artifact', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Design sprint' });
    bus.writeArtifact(sprint.id, 'design', '# Design\n\nSome content.');

    const content = bus.readArtifact(sprint.id, 'design');
    expect(content).toBe('# Design\n\nSome content.');

    fs.rmSync(root, { recursive: true });
  });

  it('writes and reads a JSON artifact', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Trace sprint' });
    bus.writeJsonArtifact(sprint.id, 'trace', { nodes: [{ id: 'req-1' }] });

    const data = bus.readJsonArtifact<{ nodes: { id: string }[] }>(sprint.id, 'trace');
    expect(data).not.toBeNull();
    expect(data!.nodes[0].id).toBe('req-1');

    fs.rmSync(root, { recursive: true });
  });

  it('readArtifact returns null for missing artifact', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Empty sprint' });
    expect(bus.readArtifact(sprint.id, 'plan')).toBeNull();

    fs.rmSync(root, { recursive: true });
  });

  it('throws when writing artifact to nonexistent sprint', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    expect(() => bus.writeArtifact('ghost-sprint', 'design', 'content')).toThrow(
      /sprint.*does not exist/i
    );

    fs.rmSync(root, { recursive: true });
  });

  it('hasPredecessor returns true only after artifact is written', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Predecessor test' });
    expect(bus.hasPredecessor(sprint.id, 'plan')).toBe(false);

    bus.writeArtifact(sprint.id, 'plan', '# Plan');
    expect(bus.hasPredecessor(sprint.id, 'plan')).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('listArtifacts returns info for all artifact types', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Artifacts test' });
    bus.writeArtifact(sprint.id, 'design', '# Design');

    const artifacts = bus.listArtifacts(sprint.id);
    expect(artifacts.length).toBeGreaterThan(0);

    const design = artifacts.find((a) => a.name === 'design');
    expect(design).toBeDefined();
    expect(design!.exists).toBe(true);
    expect(design!.sizeBytes).toBeGreaterThan(0);

    const plan = artifacts.find((a) => a.name === 'plan');
    expect(plan!.exists).toBe(false);

    fs.rmSync(root, { recursive: true });
  });

  it('updateMeta merges status without overwriting id', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const sprint = bus.createSprint({ title: 'Status test' });
    const updated = bus.updateMeta(sprint.id, { status: 'shipped' });

    expect(updated.id).toBe(sprint.id);
    expect(updated.status).toBe('shipped');
    expect(updated.title).toBe('Status test');

    fs.rmSync(root, { recursive: true });
  });

  it('current() returns the most recent active sprint', () => {
    const root = makeTmpProject();
    const bus = new DocumentBus(root);

    const old = bus.createSprint({ title: 'Old sprint' });
    bus.updateMeta(old.id, { status: 'shipped' });
    const active = bus.createSprint({ title: 'Active sprint' });

    const cur = bus.current();
    expect(cur).not.toBeNull();
    expect(cur!.id).toBe(active.id);

    fs.rmSync(root, { recursive: true });
  });

  it('getDocumentBus singleton returns same instance per root', () => {
    const root = makeTmpProject();
    const a = getDocumentBus(root);
    const b = getDocumentBus(root);
    expect(a).toBe(b);
    fs.rmSync(root, { recursive: true });
  });
});

describe('generateSprintId', () => {
  it('produces IDs matching the s-YYYYMMDD-HHMM-slug pattern', () => {
    const id = generateSprintId('My Feature Sprint');
    expect(id).toMatch(/^s-\d{8}-\d{4}-[a-z0-9-]+$/);
  });

  it('slug is filesystem-safe (no spaces or special chars)', () => {
    const id = generateSprintId('Auth & Payments: v2!');
    expect(id).not.toMatch(/[ &:!]/);
  });

  it('empty title still produces a valid ID', () => {
    const id = generateSprintId('');
    expect(id).toMatch(/^s-\d{8}-\d{4}$/);
  });
});
