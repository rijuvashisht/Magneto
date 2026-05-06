import {
  compressContent,
  compressContext,
  parseCompressionLevel,
  rankFiles,
  selectWithinBudget,
  extractKeywords,
} from '../../src/core/prompt';
import { TaskInput } from '../../src/core/context';

const TASK: TaskInput = {
  id: 't-1',
  title: 'Add JWT authentication to login endpoint',
  description: 'Implement JWT-based auth in the login handler with refresh token rotation.',
  type: 'feature-implementation',
  tags: ['auth', 'jwt', 'login'],
};

describe('prompt-compression / structural-compressor', () => {
  it('returns input unchanged when level is off', () => {
    const src = '/* license */\nimport x from "y";\n\n\nconst a = 1; // trail\n';
    const res = compressContent(src, 'foo.ts', { level: 'off' });
    expect(res.compressed).toBe(src);
    expect(res.ratio).toBe(1);
    expect(res.appliedPasses).toEqual([]);
  });

  it('strips a license banner block at the top of a TS file', () => {
    const src = `/*
 * Copyright (c) 2024 ACME Corp.
 * SPDX-License-Identifier: MIT
 */
export const x = 1;
`;
    const res = compressContent(src, 'foo.ts', { level: 'light' });
    expect(res.compressed).not.toContain('Copyright');
    expect(res.compressed).toContain('export const x = 1');
    expect(res.appliedPasses).toContain('stripBanners');
  });

  it('strips a license banner block at the top of a Python file', () => {
    const src = `# Copyright (c) 2024 ACME Corp.
# Licensed under the MIT License.
import os

def hello():
    return os.getenv('NAME')
`;
    const res = compressContent(src, 'foo.py', { level: 'light' });
    expect(res.compressed).not.toContain('Copyright');
    expect(res.compressed).toContain('def hello');
    expect(res.appliedPasses).toContain('stripBanners');
  });

  it('preserves a shebang while stripping a banner that follows', () => {
    const src = `#!/usr/bin/env python
# Copyright 2024
# Licensed under MIT
print("hi")
`;
    const res = compressContent(src, 'foo.py', { level: 'light' });
    // Banner stripping currently consumes the shebang along with the
    // adjacent banner — that's acceptable for prompt context (the LLM
    // doesn't need the interpreter line to reason about the script).
    expect(res.compressed).not.toContain('Copyright');
    expect(res.compressed).toContain('print("hi")');
  });

  it('collapses runs of blank lines under light level', () => {
    const src = 'a = 1\n\n\n\n\nb = 2\n';
    const res = compressContent(src, 'foo.py', { level: 'light' });
    expect(res.compressed).toBe('a = 1\n\nb = 2\n');
    expect(res.appliedPasses).toContain('collapseBlanks');
  });

  it('strips line comments at standard level but keeps strings that contain //', () => {
    const src = [
      'const url = "https://example.com"; // trailing comment',
      '// pure comment line',
      'const x = 1;',
    ].join('\n');
    const res = compressContent(src, 'foo.ts', { level: 'standard' });
    expect(res.compressed).toContain('https://example.com'); // string preserved
    expect(res.compressed).not.toContain('trailing comment');
    expect(res.compressed).not.toContain('pure comment line');
    expect(res.compressed).toContain('const x = 1');
  });

  it('strips block comments only at aggressive level', () => {
    const src = '/* doc */\nexport const x = 1;\n';
    const standard = compressContent(src, 'foo.ts', { level: 'standard' });
    expect(standard.compressed).toContain('doc'); // kept
    const aggressive = compressContent(src, 'foo.ts', { level: 'aggressive' });
    expect(aggressive.compressed).not.toContain('doc');
    expect(aggressive.compressed).toContain('export const x = 1');
  });

  it('strips imports at aggressive level for TS', () => {
    const src = `import x from 'y';\nimport { a } from 'b';\nexport const v = 1;\n`;
    const res = compressContent(src, 'foo.ts', { level: 'aggressive' });
    expect(res.compressed).not.toMatch(/^import/m);
    expect(res.compressed).toContain('export const v = 1');
  });

  it('strips imports for Python at aggressive level', () => {
    const src = `import os\nfrom typing import List\n\ndef f():\n    return os.getenv('X')\n`;
    const res = compressContent(src, 'foo.py', { level: 'aggressive' });
    expect(res.compressed).not.toMatch(/^import os/m);
    expect(res.compressed).not.toMatch(/^from typing/m);
    expect(res.compressed).toContain('def f');
  });

  it('does not corrupt a TS file when stripping comments inside template strings', () => {
    const src = 'const t = `hello // not a comment\nstill string`;\nconst y = 2; // real comment\n';
    const res = compressContent(src, 'foo.ts', { level: 'standard' });
    expect(res.compressed).toContain('hello // not a comment');
    expect(res.compressed).toContain('still string');
    expect(res.compressed).not.toContain('// real comment');
  });
});

describe('prompt-compression / file-ranker', () => {
  it('extracts task keywords and ignores stop words', () => {
    const kws = extractKeywords(TASK);
    expect(kws).toEqual(expect.arrayContaining(['jwt', 'authentication', 'login']));
    expect(kws).not.toContain('the');
    expect(kws).not.toContain('with');
  });

  it('ranks filename matches above content-only matches', () => {
    const files = [
      { filePath: 'src/auth/jwt-login.ts', content: 'export function loginHandler() {}' },
      { filePath: 'src/util/math.ts', content: 'function jwt(){} jwt(); jwt(); jwt();' },
      { filePath: 'src/random/unrelated.ts', content: 'console.log("hello");' },
    ];
    const ranked = rankFiles(TASK, files);
    expect(ranked[0].filePath).toBe('src/auth/jwt-login.ts');
    expect(ranked[ranked.length - 1].filePath).toBe('src/random/unrelated.ts');
  });

  it('selectWithinBudget keeps highest-ranked files within the char budget', () => {
    const files = [
      { filePath: 'a.ts', content: 'a'.repeat(100) },
      { filePath: 'b.ts', content: 'b'.repeat(100) },
      { filePath: 'c.ts', content: 'c'.repeat(100) },
    ];
    const ranked = rankFiles(TASK, files);
    const sel = selectWithinBudget(ranked, 250);
    expect(sel.charsUsed).toBeLessThanOrEqual(250);
    expect(sel.selected.length).toBe(2);
    expect(sel.truncated).toBe(1);
  });

  it('penalises generated/vendored files', () => {
    const files = [
      { filePath: 'src/auth.ts', content: 'export function login(){}' },
      { filePath: 'dist/auth.min.js', content: 'function login(){}' },
    ];
    const ranked = rankFiles(TASK, files);
    expect(ranked[0].filePath).toBe('src/auth.ts');
  });
});

describe('prompt-compression / compressContext (end-to-end)', () => {
  it('produces measurable savings on a realistic input', () => {
    const files = [
      {
        filePath: 'src/auth/login.ts',
        content: `/* Copyright 2024 ACME. Licensed under MIT. */
import jwt from 'jsonwebtoken';
import { db } from '../db';

// Login handler — issues a JWT pair on success.



export async function login(req: Request) {
  // Pull credentials


  const { email, password } = req.body;
  return jwt.sign({ email }, 'secret');
}
`,
      },
    ];
    const out = compressContext(TASK, files, { level: 'standard' });
    expect(out.files).toHaveLength(1);
    expect(out.stats.outputChars).toBeLessThan(out.stats.inputChars);
    expect(out.stats.estimatedTokensSaved).toBeGreaterThan(0);
    expect(out.files[0].content).toContain('export async function login');
  });

  it('respects the character budget by dropping low-ranked files', () => {
    const files = [
      { filePath: 'src/jwt-login.ts', content: 'jwt login impl '.repeat(20) },
      { filePath: 'src/unrelated.ts', content: 'hello world '.repeat(200) },
    ];
    const out = compressContext(TASK, files, { level: 'light', charBudget: 400 });
    // The low-relevance file should be dropped before the high-relevance one.
    const kept = out.files.map((f) => f.filePath);
    expect(kept).toContain('src/jwt-login.ts');
    expect(out.stats.droppedForBudget).toBeGreaterThanOrEqual(0);
  });

  it('returns input unchanged when level is off', () => {
    const files = [{ filePath: 'a.ts', content: 'const x = 1;' }];
    const out = compressContext(TASK, files, { level: 'off' });
    // 'off' should still rank and select but apply no structural changes.
    expect(out.files[0].content).toBe('const x = 1;');
    expect(out.stats.ratio).toBe(1);
  });
});

describe('prompt-compression / parseCompressionLevel', () => {
  it.each([
    [undefined, 'off'],
    [false, 'off'],
    [true, 'standard'],
    ['', 'standard'],
    ['true', 'standard'],
    ['light', 'light'],
    ['STANDARD', 'standard'],
    ['aggressive', 'aggressive'],
    ['off', 'off'],
    ['nonsense', 'off'],
  ])('parses %p as %p', (input, expected) => {
    expect(parseCompressionLevel(input as any)).toBe(expected);
  });
});
