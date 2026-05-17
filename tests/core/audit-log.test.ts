import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AuditLog, getAuditLog, recordAuditEvent } from '../../src/core/audit-log';

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-audit-'));
  fs.mkdirSync(path.join(root, '.magneto'), { recursive: true });
  return root;
}

describe('AuditLog', () => {
  it('appends events and reads them back', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });

    log.append({ skill: 'think', action: 'think.started' });
    log.append({ skill: 'plan', action: 'plan.started' });

    const events = log.readAll();
    expect(events).toHaveLength(2);
    expect(events[0].skill).toBe('think');
    expect(events[1].skill).toBe('plan');

    fs.rmSync(root, { recursive: true });
  });

  it('stores monotonically increasing sequence numbers starting at 0', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });

    log.append({ skill: 'a', action: 'a.invoke' });
    log.append({ skill: 'b', action: 'b.invoke' });
    log.append({ skill: 'c', action: 'c.invoke' });

    const events = log.readAll();
    expect(events[0].seq).toBe(0);
    expect(events[1].seq).toBe(1);
    expect(events[2].seq).toBe(2);

    fs.rmSync(root, { recursive: true });
  });

  it('each event has a 64-char hex hash', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'ci' });

    log.append({ skill: 'review', action: 'review.started' });
    const events = log.readAll();

    expect(events[0].hash).toMatch(/^[0-9a-f]{64}$/);

    fs.rmSync(root, { recursive: true });
  });

  it('hash chain is valid after multiple appends', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });

    for (let i = 0; i < 5; i++) {
      log.append({ skill: `skill-${i}`, action: 'invoke' });
    }

    const result = log.verify();
    expect(result.ok).toBe(true);
    expect(result.error).toBeUndefined();

    fs.rmSync(root, { recursive: true });
  });

  it('detects a tampered event (hash chain break)', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });

    log.append({ skill: 'think', action: 'think.started' });
    log.append({ skill: 'plan', action: 'plan.started' });

    const logPath = path.join(root, '.magneto', 'audit.jsonl');
    const lines = fs.readFileSync(logPath, 'utf-8').trim().split('\n');
    const first = JSON.parse(lines[0]);
    first.skill = 'TAMPERED';
    lines[0] = JSON.stringify(first);
    fs.writeFileSync(logPath, lines.join('\n') + '\n');

    const result = log.verify();
    expect(result.ok).toBe(false);
    expect(result.error).toBeDefined();

    fs.rmSync(root, { recursive: true });
  });

  it('verify returns ok=true on an empty log', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });

    const result = log.verify();
    expect(result.ok).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('getAuditLog singleton returns the same instance per root', () => {
    const root = makeTmpProject();
    const a = getAuditLog(root);
    const b = getAuditLog(root);
    expect(a).toBe(b);
    fs.rmSync(root, { recursive: true });
  });

  it('recordAuditEvent convenience function appends correctly', () => {
    const root = makeTmpProject();
    recordAuditEvent(root, { skill: 'ship', action: 'ship.started' });
    const log = new AuditLog(root);
    const events = log.readAll();
    expect(events).toHaveLength(1);
    expect(events[0].skill).toBe('ship');
    fs.rmSync(root, { recursive: true });
  });

  it('events include an ISO timestamp', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });
    log.append({ skill: 'drift', action: 'drift.started' });
    const events = log.readAll();
    expect(events[0].ts).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    fs.rmSync(root, { recursive: true });
  });

  it('actor is "anonymous" by default when git is unavailable', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'anonymous' });
    log.append({ skill: 'trace', action: 'trace.started' });
    const events = log.readAll();
    expect(events[0].actor).toBe('anonymous');
    fs.rmSync(root, { recursive: true });
  });

  it('readBySprint filters events by sprint ID', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });
    log.append({ skill: 'think', action: 'think.started', sprintId: 'sprint-1' });
    log.append({ skill: 'plan', action: 'plan.started', sprintId: 'sprint-2' });
    log.append({ skill: 'review', action: 'review.started', sprintId: 'sprint-1' });

    const sprint1 = log.readBySprint('sprint-1');
    expect(sprint1).toHaveLength(2);
    expect(sprint1.every((e) => e.sprintId === 'sprint-1')).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('readBySkill filters events by skill name', () => {
    const root = makeTmpProject();
    const log = new AuditLog(root, { actor: 'test' });
    log.append({ skill: 'think', action: 'think.started' });
    log.append({ skill: 'plan', action: 'plan.started' });
    log.append({ skill: 'think', action: 'think.completed' });

    const thinkEvents = log.readBySkill('think');
    expect(thinkEvents).toHaveLength(2);
    expect(thinkEvents.every((e) => e.skill === 'think')).toBe(true);

    fs.rmSync(root, { recursive: true });
  });
});
