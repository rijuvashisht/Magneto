import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { prepareRunnerCompression } from '../../src/core/prompt';
import { TaskInput } from '../../src/core/context';

const TASK: TaskInput = {
  id: 't-1',
  title: 'Add JWT authentication to login endpoint',
  description: 'Implement JWT-based auth in the login handler.',
  type: 'feature-implementation',
  tags: ['auth', 'jwt'],
};

function makeTempProject(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-prep-'));
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf-8');
  }
  return dir;
}

describe('prepareRunnerCompression', () => {
  it('bypasses when level is off', () => {
    const root = makeTempProject({
      'src/login.ts': 'export const login = () => {};\n',
    });
    const out = prepareRunnerCompression(root, TASK, {
      level: 'off',
      relevantFiles: ['src/login.ts'],
    });
    expect(out.bypassed).toBe(true);
    expect(out.files).toEqual([]);
    expect(out.stats.estimatedTokensSaved).toBe(0);
  });

  it('bypasses when relevantFiles is empty', () => {
    const root = makeTempProject({});
    const out = prepareRunnerCompression(root, TASK, {
      level: 'standard',
      relevantFiles: [],
    });
    expect(out.bypassed).toBe(true);
  });

  it('loads, ranks, and structurally compresses files', () => {
    const root = makeTempProject({
      'src/auth/login.ts': `/* Copyright 2024 ACME. Licensed under MIT. */
import jwt from 'jsonwebtoken';

// JWT login handler


export function login(email: string) {
  return jwt.sign({ email }, 'secret');
}
`,
      'src/util/unrelated.ts': 'export const x = 1;\n',
    });
    const out = prepareRunnerCompression(root, TASK, {
      level: 'standard',
      relevantFiles: ['src/auth/login.ts', 'src/util/unrelated.ts'],
    });

    expect(out.bypassed).toBe(false);
    expect(out.files.length).toBe(2);
    // Banner stripped, comments stripped, blanks collapsed.
    const login = out.files.find((f) => f.filePath === 'src/auth/login.ts')!;
    expect(login.content).not.toContain('Copyright');
    expect(login.content).toContain('export function login');
    // Auth-related file ranked first.
    expect(out.files[0].filePath).toBe('src/auth/login.ts');
    expect(out.stats.estimatedTokensSaved).toBeGreaterThanOrEqual(0);
    expect(out.stats.outputChars).toBeLessThan(out.stats.inputChars);
    expect(out.stats.level).toBe('standard');
  });

  it('skips missing files silently', () => {
    const root = makeTempProject({
      'src/exists.ts': 'export const x = 1;\n',
    });
    const out = prepareRunnerCompression(root, TASK, {
      level: 'light',
      relevantFiles: ['src/exists.ts', 'src/does-not-exist.ts'],
    });
    expect(out.bypassed).toBe(false);
    expect(out.files.map((f) => f.filePath)).toEqual(['src/exists.ts']);
  });

  it('skips files larger than maxFileChars', () => {
    const big = 'a'.repeat(60_000);
    const root = makeTempProject({
      'src/big.ts': big,
      'src/small.ts': 'const x = 1;',
    });
    const out = prepareRunnerCompression(root, TASK, {
      level: 'light',
      relevantFiles: ['src/big.ts', 'src/small.ts'],
      maxFileChars: 50_000,
    });
    expect(out.files.map((f) => f.filePath)).toEqual(['src/small.ts']);
  });

  it('respects maxFiles cap', () => {
    const files: Record<string, string> = {};
    const list: string[] = [];
    for (let i = 0; i < 10; i++) {
      files[`src/f${i}.ts`] = `export const f${i} = ${i};\n`;
      list.push(`src/f${i}.ts`);
    }
    const root = makeTempProject(files);
    const out = prepareRunnerCompression(root, TASK, {
      level: 'light',
      relevantFiles: list,
      maxFiles: 3,
    });
    expect(out.files.length).toBeLessThanOrEqual(3);
  });
});
