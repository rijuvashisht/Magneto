/**
 * Shared prompt-builder for LLM runners.
 *
 * Centralises the system / user prompt construction that was previously
 * duplicated across `openai.ts`, `ollama.ts`, and `gemini.ts`.
 *
 * Two render paths:
 *   1. compressedFiles present → embed the compressed file blocks
 *      (the "Magneto context-compression" path).
 *   2. compressedFiles missing  → fall back to a bare filename list
 *      (legacy behaviour, preserved for back-compat).
 *
 * This is the integration point for Layer 3 (LLMLingua-style token
 * compression) — when the sidecar lands, the compressed content here will
 * already have been through both the structural and the model-based passes.
 */

import * as path from 'path';
import { RunnerInput, RunnerCompressedFile } from './types';

export interface PromptBuilderOptions {
  /** Hard cap on file blocks embedded in the user prompt. */
  maxFileBlocks?: number;
  /** Hard cap on the total characters of embedded file content. */
  maxEmbeddedChars?: number;
}

const DEFAULT_OPTIONS: Required<PromptBuilderOptions> = {
  maxFileBlocks: 30,
  maxEmbeddedChars: 200_000,
};

/**
 * Build the system prompt — agent identity, security envelope, output schema.
 * Stable across runners; only the runtime tag (e.g. "Ollama") changes.
 */
export function buildSystemPrompt(
  input: RunnerInput,
  runtimeTag: string = '',
): string {
  const roles = input.context.roles.join(', ');
  const mode = input.mode;
  const tag = runtimeTag ? `, running locally via ${runtimeTag}` : '';
  const blocked = input.security.blockedActions.join(', ') || 'none';
  const protectedPaths = input.security.protectedPathsAccessed.join(', ') || 'none';

  return `You are a Magneto AI reasoning agent operating in "${mode}" mode${tag}.
Your assigned roles: ${roles}
Task classification: ${input.context.classification}

Security constraints:
- Security risk level: ${input.security.securityRisk}
- Approval required: ${input.security.approvalRequired}
- Blocked actions: ${blocked}
- Protected paths: ${protectedPaths}

You MUST respond with a single valid JSON object with this shape:
{
  "findings": [{"source": "agent-role", "content": "finding description", "confidence": 0.0}],
  "risks": [{"severity": "low|medium|high|critical", "description": "risk description", "source": "agent-role"}],
  "summary": "brief summary"
}

Never include prose before or after the JSON object.
Never suggest actions that violate security constraints.
Never access protected paths.
Always report a confidence level between 0.0 and 1.0.`;
}

/**
 * Build the user prompt for the runner.
 *
 * When compressed file content is attached, embed it as fenced code blocks
 * so the model sees the actual code, not just paths. When it isn't, fall
 * back to the original "list of filenames" rendering.
 */
export function buildUserPrompt(
  input: RunnerInput,
  options: PromptBuilderOptions = {},
): string {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const task = input.task;
  const tags = ((task.tags as string[]) || []).join(', ');

  const header = [
    'Analyze the following task:',
    '',
    `Title: ${task.title || 'Untitled'}`,
    `Description: ${task.description || 'No description'}`,
    `Type: ${task.type || 'general'}`,
    `Tags: ${tags}`,
    '',
  ];

  const fileSection = renderFileSection(input, opts);
  const footer = [
    '',
    'Respond with only the structured JSON object.',
  ];

  return [...header, ...fileSection, ...footer].join('\n');
}

function renderFileSection(
  input: RunnerInput,
  opts: Required<PromptBuilderOptions>,
): string[] {
  if (input.compressedFiles && input.compressedFiles.length > 0) {
    return renderCompressedFiles(input.compressedFiles, input, opts);
  }
  return renderFilenameListFallback(input);
}

function renderCompressedFiles(
  files: RunnerCompressedFile[],
  input: RunnerInput,
  opts: Required<PromptBuilderOptions>,
): string[] {
  const lines: string[] = [];
  const stats = input.compressionStats;

  const tokensSaved = stats?.estimatedTokensSaved ?? 0;
  const headerLine =
    stats
      ? `Relevant file contents (compressed via Magneto, ~${tokensSaved} tokens saved, level=${stats.level}):`
      : 'Relevant file contents (compressed via Magneto):';
  lines.push(headerLine);
  lines.push('');

  let charsUsed = 0;
  let blocksEmitted = 0;
  let truncated = 0;

  for (const f of files) {
    if (blocksEmitted >= opts.maxFileBlocks) {
      truncated++;
      continue;
    }
    const blockChars = f.content.length;
    if (charsUsed + blockChars > opts.maxEmbeddedChars) {
      truncated++;
      continue;
    }

    const ext = path.extname(f.filePath).slice(1) || 'text';
    lines.push(`### \`${f.filePath}\``);
    lines.push('```' + ext);
    lines.push(f.content);
    lines.push('```');
    lines.push('');

    charsUsed += blockChars;
    blocksEmitted++;
  }

  if (truncated > 0) {
    lines.push(
      `> ${truncated} additional file(s) omitted to stay within prompt budget.`,
    );
  }

  return lines;
}

function renderFilenameListFallback(input: RunnerInput): string[] {
  const files = input.context.relevantFiles.slice(0, 20);
  if (files.length === 0) {
    return ['Relevant files:', '- No files specified'];
  }
  return [
    'Relevant files:',
    ...files.map((f) => `- ${f}`),
  ];
}
