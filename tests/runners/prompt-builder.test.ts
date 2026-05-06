import {
  buildSystemPrompt,
  buildUserPrompt,
} from '../../src/runners/prompt-builder';
import { RunnerInput } from '../../src/runners/types';

function makeInput(over: Partial<RunnerInput> = {}): RunnerInput {
  const base: RunnerInput = {
    task: {
      id: 't-1',
      title: 'Add JWT auth',
      description: 'Wire JWT into the login handler',
      type: 'feature-implementation',
      tags: ['auth', 'jwt'],
    },
    context: {
      projectRoot: '/tmp',
      classification: 'feature-implementation',
      roles: ['orchestrator', 'backend'],
      subAgents: [],
      relevantFiles: ['src/auth/login.ts', 'src/auth/jwt.ts'],
      memoryContext: {},
      config: {},
    },
    security: {
      securityRisk: 'low',
      approvalRequired: false,
      blockedActions: [],
      protectedPathsAccessed: [],
      reasons: [],
      telepathyLevel: 1,
    } as any,
    mode: 'assist',
    projectRoot: '/tmp',
  };
  return { ...base, ...over };
}

describe('runners / prompt-builder', () => {
  describe('buildSystemPrompt', () => {
    it('includes the runtime tag when provided (Ollama path)', () => {
      const out = buildSystemPrompt(makeInput(), 'Ollama');
      expect(out).toContain('running locally via Ollama');
      expect(out).toContain('Your assigned roles: orchestrator, backend');
    });

    it('omits the runtime tag for cloud OpenAI path', () => {
      const out = buildSystemPrompt(makeInput());
      expect(out).not.toContain('running locally');
    });

    it('contains the JSON output contract', () => {
      const out = buildSystemPrompt(makeInput());
      expect(out).toContain('"findings"');
      expect(out).toContain('"risks"');
      expect(out).toContain('"summary"');
    });
  });

  describe('buildUserPrompt — fallback (no compressed files)', () => {
    it('renders task header + filename list', () => {
      const out = buildUserPrompt(makeInput());
      expect(out).toContain('Title: Add JWT auth');
      expect(out).toContain('Tags: auth, jwt');
      expect(out).toContain('Relevant files:');
      expect(out).toContain('- src/auth/login.ts');
      expect(out).toContain('- src/auth/jwt.ts');
      expect(out).not.toContain('```');
    });

    it('handles empty relevantFiles gracefully', () => {
      const input = makeInput({
        context: { ...makeInput().context, relevantFiles: [] },
      });
      const out = buildUserPrompt(input);
      expect(out).toContain('No files specified');
    });
  });

  describe('buildUserPrompt — compressed-file path', () => {
    it('embeds fenced code blocks with file paths and language', () => {
      const input = makeInput({
        compressedFiles: [
          { filePath: 'src/auth/login.ts', content: 'export const login = () => true;' },
          { filePath: 'src/auth/jwt.py',   content: 'def jwt():\n    return 1\n' },
        ],
        compressionStats: {
          inputChars: 200,
          outputChars: 100,
          estimatedTokensSaved: 25,
          level: 'standard',
        },
      });
      const out = buildUserPrompt(input);
      expect(out).toContain('compressed via Magneto');
      expect(out).toContain('25 tokens saved');
      expect(out).toContain('### `src/auth/login.ts`');
      expect(out).toContain('```ts');
      expect(out).toContain('export const login = () => true;');
      expect(out).toContain('### `src/auth/jwt.py`');
      expect(out).toContain('```py');
      expect(out).toContain('def jwt():');
      // Filename-only fallback should NOT appear when content is embedded.
      expect(out).not.toMatch(/^- src\/auth\/login\.ts$/m);
    });

    it('truncates blocks beyond maxFileBlocks and reports omitted count', () => {
      const input = makeInput({
        compressedFiles: Array.from({ length: 5 }, (_, i) => ({
          filePath: `src/file${i}.ts`,
          content: `const f${i} = ${i};`,
        })),
      });
      const out = buildUserPrompt(input, { maxFileBlocks: 2 });
      expect(out).toContain('### `src/file0.ts`');
      expect(out).toContain('### `src/file1.ts`');
      expect(out).not.toContain('### `src/file2.ts`');
      expect(out).toContain('3 additional file(s) omitted');
    });

    it('truncates by total embedded char budget too', () => {
      const big = 'x'.repeat(500);
      const input = makeInput({
        compressedFiles: [
          { filePath: 'a.ts', content: big },
          { filePath: 'b.ts', content: big },
          { filePath: 'c.ts', content: big },
        ],
      });
      const out = buildUserPrompt(input, { maxEmbeddedChars: 800 });
      // Only one full file fits in 800 chars.
      const matches = out.match(/### `\w+\.ts`/g) || [];
      expect(matches.length).toBe(1);
      expect(out).toContain('2 additional file(s) omitted');
    });
  });
});
