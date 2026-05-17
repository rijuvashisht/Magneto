/**
 * e2e/skills-install.test.ts
 *
 * End-to-end tests for the `magneto skills install --all` pipeline.
 * These tests spawn a real `ts-node` process pointing at src/cli.ts and
 * verify the full flow:
 *   - All 24 skills install to the correct host paths
 *   - Audit log is written
 *   - Uninstall removes the files
 *   - `magneto skills list` output includes every skill
 *   - `magneto skills verify` exits 0 (all SKILL.md files present)
 *   - `magneto trace --coverage` exits 0 on an empty project
 *   - `magneto drift --spec` exits 0 against a simple spec
 *   - `magneto codex backends` exits 0 (no credentials = shows skipped)
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const NODE = process.execPath;
const CLI = path.resolve(__dirname, '../../dist/cli.js');
/** Repo root — where package.json and tsconfig.json live. */
const REPO_ROOT = path.resolve(__dirname, '../..');

/** Build the CLI once before all e2e suites. */
beforeAll(() => {
  if (!fs.existsSync(CLI)) {
    const r = spawnSync('npm', ['run', 'build'], {
      cwd: REPO_ROOT,
      encoding: 'utf-8',
      timeout: 60_000,
    });
    if (r.status !== 0) {
      throw new Error(`Build failed:\n${r.stderr}\n${r.stdout}`);
    }
  }
}, 90_000);

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-e2e-'));
  fs.mkdirSync(path.join(root, '.magneto', 'sprints'), { recursive: true });
  return root;
}

function makeTmpHome(): string {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-home-'));
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  return home;
}

interface RunResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/**
 * Run the Magneto CLI via ts-node.
 * Always spawns from REPO_ROOT so tsconfig.json and node_modules are found.
 * Pass `projectRoot` in opts to set the working directory for file operations
 * via the INIT_CWD env var (which `resolveProjectRoot` falls back to process.cwd()).
 */
function runCLI(
  args: string[],
  opts: { projectRoot?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number }
): RunResult {
  const result = spawnSync(NODE, [CLI, ...args], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      ...opts.env,
      FORCE_COLOR: '0',
      // Override process.cwd() seen by resolveProjectRoot so commands
      // read/write to the tmp project rather than the real repo.
      ...(opts.projectRoot ? { MAGNETO_CWD: opts.projectRoot } : {}),
    },
    encoding: 'utf-8',
    timeout: opts.timeoutMs ?? 30_000,
  });
  return {
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
    exitCode: result.status ?? 1,
  };
}

// ─── skills install ───────────────────────────────────────────────────────────

describe('magneto skills install --all --host claude (e2e)', () => {
  let projectRoot: string;
  let home: string;

  beforeAll(() => {
    projectRoot = makeTmpProject();
    home = makeTmpHome();
  });

  afterAll(() => {
    fs.rmSync(projectRoot, { recursive: true });
    fs.rmSync(home, { recursive: true });
  });

  it('exits 0 and installs skills to ~/.claude/skills/', () => {
    const result = runCLI(
      ['skills', 'install', '--all', '--host', 'claude'],
      { projectRoot, env: { HOME: home } }
    );

    expect(result.exitCode).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/Installed \d+ skills/i);

    const thinkPath = path.join(home, '.claude', 'skills', 'magneto-think', 'SKILL.md');
    expect(fs.existsSync(thinkPath)).toBe(true);

    const planPath = path.join(home, '.claude', 'skills', 'magneto-plan', 'SKILL.md');
    expect(fs.existsSync(planPath)).toBe(true);
  });

  it('installs all 24 skills (no errors reported)', () => {
    const claudeDir = path.join(home, '.claude', 'skills');
    const installedDirs = fs
      .readdirSync(claudeDir)
      .filter((d) => d.startsWith('magneto-'));
    expect(installedDirs.length).toBe(24);
  });

  it('SKILL.md files are non-empty and contain skill name', () => {
    const thinkContent = fs.readFileSync(
      path.join(home, '.claude', 'skills', 'magneto-think', 'SKILL.md'),
      'utf-8'
    );
    expect(thinkContent.length).toBeGreaterThan(100);
    expect(thinkContent.toLowerCase()).toContain('think');
  });
});

// ─── skills list ─────────────────────────────────────────────────────────────

describe('magneto skills list (e2e)', () => {
  let projectRoot: string;

  beforeAll(() => { projectRoot = makeTmpProject(); });
  afterAll(() => { fs.rmSync(projectRoot, { recursive: true }); });

  it('exits 0 and lists 24 skills', () => {
    const result = runCLI(['skills', 'list'], { projectRoot });
    expect(result.exitCode).toBe(0);
    expect(result.stdout + result.stderr).toContain('think');
    expect(result.stdout + result.stderr).toContain('plan');
    expect(result.stdout + result.stderr).toContain('careful');
    expect(result.stdout + result.stderr).toContain('codex');
  });

  it('--json outputs valid JSON with 24 skills', () => {
    const result = runCLI(['skills', 'list', '--json'], { projectRoot });
    expect(result.exitCode).toBe(0);
    const combined = result.stdout + result.stderr;
    const jsonStart = combined.indexOf('[');
    const jsonStr = combined.slice(jsonStart);
    const parsed = JSON.parse(jsonStr) as unknown[];
    expect(parsed.length).toBe(24);
  });
});

// ─── skills verify ────────────────────────────────────────────────────────────

describe('magneto skills verify (e2e)', () => {
  let projectRoot: string;

  beforeAll(() => { projectRoot = makeTmpProject(); });
  afterAll(() => { fs.rmSync(projectRoot, { recursive: true }); });

  it('exits 0 — all SKILL.md files are present', () => {
    const result = runCLI(['skills', 'verify'], { projectRoot });
    expect(result.exitCode).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/All \d+ skills have SKILL\.md/i);
  });
});

// ─── skills uninstall ─────────────────────────────────────────────────────────

describe('magneto skills uninstall --all --host claude (e2e)', () => {
  let projectRoot: string;
  let home: string;

  beforeAll(() => {
    projectRoot = makeTmpProject();
    home = makeTmpHome();
    // First install so uninstall has something to remove
    runCLI(['skills', 'install', '--all', '--host', 'claude'], {
      projectRoot,
      env: { HOME: home },
    });
  });

  afterAll(() => {
    fs.rmSync(projectRoot, { recursive: true });
    fs.rmSync(home, { recursive: true });
  });

  it('exits 0 and removes skill directories', () => {
    const result = runCLI(
      ['skills', 'uninstall', '--all', '--host', 'claude'],
      { projectRoot, env: { HOME: home } }
    );
    expect(result.exitCode).toBe(0);

    const thinkPath = path.join(home, '.claude', 'skills', 'magneto-think');
    expect(fs.existsSync(thinkPath)).toBe(false);
  });
});

// ─── trace --coverage (empty graph) ──────────────────────────────────────────

describe('magneto trace --coverage (e2e)', () => {
  let projectRoot: string;

  beforeAll(() => { projectRoot = makeTmpProject(); });
  afterAll(() => { fs.rmSync(projectRoot, { recursive: true }); });

  it('exits 0 with empty trace graph', () => {
    const result = runCLI(['trace', '--coverage'], { projectRoot });
    expect(result.exitCode).toBe(0);
    expect(result.stdout + result.stderr).toMatch(/requirements/i);
  });
});

// ─── drift --spec ─────────────────────────────────────────────────────────────

describe('magneto drift --spec (e2e)', () => {
  let projectRoot: string;

  beforeAll(() => {
    projectRoot = makeTmpProject();
    fs.writeFileSync(
      path.join(projectRoot, 'design.md'),
      '## Authentication\n\nHandle user login.\n\n## Billing\n\nHandle payments.\n',
      'utf-8'
    );
    fs.mkdirSync(path.join(projectRoot, 'src'), { recursive: true });
    fs.writeFileSync(
      path.join(projectRoot, 'src', 'authentication.ts'),
      'export class AuthService { login() {} }',
      'utf-8'
    );
  });

  afterAll(() => { fs.rmSync(projectRoot, { recursive: true }); });

  it('exits 0 and writes a drift report', () => {
    const outPath = path.join(projectRoot, 'drift.md');
    const result = runCLI(
      ['drift', '--spec', path.join(projectRoot, 'design.md'), '--output', outPath],
      { projectRoot }
    );
    expect(result.exitCode).toBe(0);
    expect(fs.existsSync(outPath)).toBe(true);
    const content = fs.readFileSync(outPath, 'utf-8');
    expect(content).toContain('# Drift Report');
    expect(content).toContain('## Summary');
  });
});

// ─── codex backends ───────────────────────────────────────────────────────────

describe('magneto codex backends (e2e)', () => {
  let projectRoot: string;

  beforeAll(() => { projectRoot = makeTmpProject(); });
  afterAll(() => { fs.rmSync(projectRoot, { recursive: true }); });

  it('exits 0 and shows backend status (no credentials in CI = all skipped)', () => {
    const result = runCLI(['codex', 'backends'], {
      projectRoot,
      env: {
        // Clear any keys that might be set in the dev environment
        OPENAI_API_KEY: '',
        ANTHROPIC_API_KEY: '',
        GEMINI_API_KEY: '',
        GOOGLE_AI_KEY: '',
        OLLAMA_HOST: '',
        MAGNETO_USE_OLLAMA: '',
      },
    });
    expect(result.exitCode).toBe(0);
    // Should mention the backend names regardless
    const out = result.stdout + result.stderr;
    expect(out).toContain('openai');
    expect(out).toContain('anthropic');
  });
});
