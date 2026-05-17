import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  DriftEngine,
  DriftReport,
  parseSpecSections,
  scanCodeFiles,
  matchScore,
  getDriftEngine,
} from '../../src/core/drift-engine';

function makeTmpProject(files: Record<string, string> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-drift-'));
  fs.mkdirSync(path.join(root, '.magneto'), { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(root, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf-8');
  }
  return root;
}

// ─── parseSpecSections ────────────────────────────────────────────────────────

describe('parseSpecSections', () => {
  it('extracts top-level headings', () => {
    const md = `# Auth Module\n\nSome intro.\n\n## Login Flow\n\nDetails.\n\n## Logout Flow\n\nMore details.`;
    const sections = parseSpecSections(md);
    expect(sections.length).toBe(3);
    expect(sections[0].heading).toBe('Auth Module');
    expect(sections[1].heading).toBe('Login Flow');
    expect(sections[2].heading).toBe('Logout Flow');
  });

  it('captures depth correctly', () => {
    const md = `# H1\n## H2\n### H3`;
    const sections = parseSpecSections(md);
    expect(sections[0].depth).toBe(1);
    expect(sections[1].depth).toBe(2);
    expect(sections[2].depth).toBe(3);
  });

  it('captures body text for each section', () => {
    const md = `## Auth\n\nHandle authentication here.\n\n## Billing\n\nHandle billing.`;
    const sections = parseSpecSections(md);
    expect(sections[0].body).toContain('authentication');
    expect(sections[1].body).toContain('billing');
  });

  it('returns empty array for empty input', () => {
    expect(parseSpecSections('')).toEqual([]);
  });

  it('sets lineStart and lineEnd', () => {
    const md = `# Section One\nline1\nline2\n\n# Section Two\nline3`;
    const sections = parseSpecSections(md);
    expect(sections[0].lineStart).toBe(0);
    expect(sections[1].lineStart).toBe(4);
  });
});

// ─── matchScore ───────────────────────────────────────────────────────────────

describe('matchScore', () => {
  it('returns 1.0 for exact matches', () => {
    expect(matchScore('auth service', 'auth service')).toBe(1.0);
  });

  it('returns high score for all words matching', () => {
    expect(matchScore('auth login', 'auth/login.ts')).toBeGreaterThan(0.7);
  });

  it('returns > threshold for partial matches', () => {
    expect(matchScore('payment processor', 'payment-processor.ts')).toBeGreaterThan(0.4);
  });

  it('returns 0 for completely unrelated terms', () => {
    expect(matchScore('quantum entanglement', 'auth.ts')).toBe(0);
  });

  it('handles empty strings gracefully', () => {
    expect(matchScore('', 'auth.ts')).toBe(0);
    expect(matchScore('auth', '')).toBe(0);
  });
});

// ─── scanCodeFiles ────────────────────────────────────────────────────────────

describe('scanCodeFiles', () => {
  it('finds TypeScript files in project', () => {
    const root = makeTmpProject({
      'src/auth.ts': 'export function login() {}',
      'src/billing.ts': 'export class BillingService {}',
      'src/utils/helper.ts': 'export const help = () => {};',
    });

    const files = scanCodeFiles(root);
    const names = files.map((f) => f.relativePath);
    expect(names.some((n) => n.includes('auth.ts'))).toBe(true);
    expect(names.some((n) => n.includes('billing.ts'))).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('extracts exported identifiers from TypeScript', () => {
    const root = makeTmpProject({
      'src/auth.ts': 'export function login() {}\nexport class AuthService {}\nexport const TOKEN = "x";',
    });

    const files = scanCodeFiles(root);
    const auth = files.find((f) => f.relativePath.includes('auth.ts'));
    expect(auth).toBeDefined();
    expect(auth!.exports).toContain('login');
    expect(auth!.exports).toContain('AuthService');
    expect(auth!.exports).toContain('TOKEN');

    fs.rmSync(root, { recursive: true });
  });

  it('excludes node_modules and dist', () => {
    const root = makeTmpProject({
      'src/app.ts': 'export const app = {};',
      'node_modules/some-pkg/index.ts': 'export const pkg = {};',
      'dist/app.js': 'const app = {};',
    });

    const files = scanCodeFiles(root);
    const paths = files.map((f) => f.relativePath);
    expect(paths.every((p) => !p.includes('node_modules'))).toBe(true);
    expect(paths.every((p) => !p.includes('dist'))).toBe(true);

    fs.rmSync(root, { recursive: true });
  });

  it('respects maxFiles limit', () => {
    const root = makeTmpProject(
      Object.fromEntries(
        Array.from({ length: 20 }, (_, i) => [`src/file${i}.ts`, `export const x${i} = ${i};`])
      )
    );

    const files = scanCodeFiles(root, { maxFiles: 5 });
    expect(files.length).toBeLessThanOrEqual(5);

    fs.rmSync(root, { recursive: true });
  });
});

// ─── DriftEngine ─────────────────────────────────────────────────────────────

describe('DriftEngine', () => {
  it('reports unimplemented sections for spec with no code', () => {
    const root = makeTmpProject({
      '.magneto/design.md':
        '# Auth Module\n\nHandle user authentication.\n\n## Login Flow\n\nDetailed login process.\n\n## Logout Flow\n\nDetailed logout process.',
    });

    const engine = new DriftEngine(root);
    const specPath = path.join(root, '.magneto', 'design.md');
    const report = engine.detect(specPath);

    expect(report.summary.unimplemented).toBeGreaterThan(0);
    expect(report.scannedFiles).toBe(0); // no code files

    fs.rmSync(root, { recursive: true });
  });

  it('reports ok when matching code exists', () => {
    const root = makeTmpProject({
      '.magneto/design.md':
        '## Authentication\n\nHandle login and logout.\n\n## Billing\n\nHandle payments.',
      'src/authentication.ts': 'export class AuthService { login() {} logout() {} }',
      'src/billing.ts': 'export class BillingService { charge() {} }',
    });

    const engine = new DriftEngine(root);
    const specPath = path.join(root, '.magneto', 'design.md');
    const report = engine.detect(specPath);

    expect(report.summary.ok).toBeGreaterThan(0);

    fs.rmSync(root, { recursive: true });
  });

  it('throws when spec file does not exist', () => {
    const root = makeTmpProject();
    const engine = new DriftEngine(root);

    expect(() => engine.detect(path.join(root, 'nonexistent.md'))).toThrow(/spec file not found/);

    fs.rmSync(root, { recursive: true });
  });

  it('generatedAt is a valid ISO timestamp', () => {
    const root = makeTmpProject({
      '.magneto/plan.md': '## Feature One\n\nDetails here with enough text to matter.',
    });
    const engine = new DriftEngine(root);
    const report = engine.detect(path.join(root, '.magneto', 'plan.md'));

    expect(report.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    fs.rmSync(root, { recursive: true });
  });
});

describe('DriftEngine.toMarkdown', () => {
  it('produces a valid markdown report', () => {
    const root = makeTmpProject({
      '.magneto/design.md': '## Login\n\nUser authentication flow details.',
    });
    const engine = new DriftEngine(root);
    const report = engine.detect(path.join(root, '.magneto', 'design.md'));
    const md = DriftEngine.toMarkdown(report);

    expect(md).toContain('# Drift Report');
    expect(md).toContain('## Summary');
    expect(md).toContain('Unimplemented');

    fs.rmSync(root, { recursive: true });
  });
});

describe('getDriftEngine singleton', () => {
  it('returns the same instance per root', () => {
    const root = makeTmpProject();
    const a = getDriftEngine(root);
    const b = getDriftEngine(root);
    expect(a).toBe(b);
    fs.rmSync(root, { recursive: true });
  });
});
