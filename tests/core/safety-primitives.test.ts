import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  SafetyController,
  getSafetyController,
  DESTRUCTIVE_PATTERNS,
} from '../../src/core/safety-primitives';

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-safety-'));
  fs.mkdirSync(path.join(root, '.magneto'), { recursive: true });
  return root;
}

describe('SafetyController: initial state', () => {
  it('defaults to careful=false, no freeze globs', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    const state = ctrl.load();
    expect(state.careful).toBe(false);
    expect(state.freezeGlobs).toEqual([]);
    fs.rmSync(root, { recursive: true });
  });

  it('path() returns the safety.json path inside .magneto/', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    expect(ctrl.path()).toBe(path.join(root, '.magneto', 'safety.json'));
    fs.rmSync(root, { recursive: true });
  });
});

describe('SafetyController: /careful', () => {
  it('enableCareful sets careful=true and persists', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    const state = ctrl.load();
    expect(state.careful).toBe(true);
    expect(fs.existsSync(path.join(root, '.magneto', 'safety.json'))).toBe(true);
    fs.rmSync(root, { recursive: true });
  });

  it('disableCareful sets careful=false', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    ctrl.disableCareful();
    expect(ctrl.load().careful).toBe(false);
    fs.rmSync(root, { recursive: true });
  });
});

describe('SafetyController: /freeze', () => {
  it('freeze persists globs to disk', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.freeze(['src/auth', 'src/payments']);
    const state = ctrl.load();
    expect(state.freezeGlobs).toContain('src/auth');
    expect(state.freezeGlobs).toContain('src/payments');
    fs.rmSync(root, { recursive: true });
  });

  it('freeze with zero globs throws', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    expect(() => ctrl.freeze([])).toThrow(/requires at least one/);
    fs.rmSync(root, { recursive: true });
  });

  it('unfreeze clears all globs', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.freeze(['src/auth']);
    ctrl.unfreeze();
    expect(ctrl.load().freezeGlobs).toEqual([]);
    fs.rmSync(root, { recursive: true });
  });
});

describe('SafetyController: /guard', () => {
  it('guard enables careful AND sets freeze globs', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.guard(['src/auth']);
    const state = ctrl.load();
    expect(state.careful).toBe(true);
    expect(state.freezeGlobs).toContain('src/auth');
    fs.rmSync(root, { recursive: true });
  });

  it('guard with zero globs throws', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    expect(() => ctrl.guard([])).toThrow(/requires at least one/);
    fs.rmSync(root, { recursive: true });
  });
});

describe('SafetyController: isPathAllowed', () => {
  it('allows any path when no freeze is active', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    expect(ctrl.isPathAllowed('src/anything/file.ts').allowed).toBe(true);
    fs.rmSync(root, { recursive: true });
  });

  it('allows paths under frozen dir', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.freeze(['src/auth']);
    expect(ctrl.isPathAllowed('src/auth/login.ts').allowed).toBe(true);
    expect(ctrl.isPathAllowed('src/auth').allowed).toBe(true);
    fs.rmSync(root, { recursive: true });
  });

  it('blocks paths outside frozen dir', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.freeze(['src/auth']);
    const result = ctrl.isPathAllowed('src/payments/card.ts');
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain('src/auth');
    fs.rmSync(root, { recursive: true });
  });

  it('allows paths matching wildcard glob', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.freeze(['src/**/*.ts']);
    expect(ctrl.isPathAllowed('src/utils/helper.ts').allowed).toBe(true);
    fs.rmSync(root, { recursive: true });
  });
});

describe('SafetyController: scanCommand', () => {
  it('returns empty array when careful is off', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    // careful defaults to false
    expect(ctrl.scanCommand('rm -rf dist/')).toEqual([]);
    fs.rmSync(root, { recursive: true });
  });

  it('detects rm -rf when careful is on', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    const matches = ctrl.scanCommand('rm -rf dist/');
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].severity).toBe('critical');
    fs.rmSync(root, { recursive: true });
  });

  it('detects git push --force when careful is on', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    const matches = ctrl.scanCommand('git push --force origin main');
    expect(matches.length).toBeGreaterThan(0);
    fs.rmSync(root, { recursive: true });
  });

  it('detects DROP TABLE when careful is on', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    const matches = ctrl.scanCommand('DROP TABLE users;');
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].severity).toBe('critical');
    fs.rmSync(root, { recursive: true });
  });

  it('detects terraform destroy when careful is on', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    const matches = ctrl.scanCommand('terraform destroy -auto-approve');
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].severity).toBe('critical');
    fs.rmSync(root, { recursive: true });
  });

  it('does not flag safe commands', () => {
    const root = makeTmpProject();
    const ctrl = new SafetyController(root);
    ctrl.enableCareful();
    expect(ctrl.scanCommand('npm run build')).toEqual([]);
    expect(ctrl.scanCommand('git commit -m "fix: auth bug"')).toEqual([]);
    expect(ctrl.scanCommand('ls -la src/')).toEqual([]);
    fs.rmSync(root, { recursive: true });
  });
});

describe('DESTRUCTIVE_PATTERNS', () => {
  it('has at least 10 patterns', () => {
    expect(DESTRUCTIVE_PATTERNS.length).toBeGreaterThanOrEqual(10);
  });

  it('every pattern has description, severity, and valid regex', () => {
    for (const pat of DESTRUCTIVE_PATTERNS) {
      expect(pat.description.length).toBeGreaterThan(0);
      expect(['high', 'critical']).toContain(pat.severity);
      expect(() => new RegExp(pat.pattern, 'i')).not.toThrow();
    }
  });
});

describe('getSafetyController singleton', () => {
  it('returns the same instance per project root', () => {
    const root = makeTmpProject();
    const a = getSafetyController(root);
    const b = getSafetyController(root);
    expect(a).toBe(b);
    fs.rmSync(root, { recursive: true });
  });
});
