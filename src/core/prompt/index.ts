/**
 * Prompt-compression pipeline.
 *
 * Composes the ranker (Layer 1) and the structural compressor (Layer 2)
 * into a single helper that callers (CLI / runners) use.
 *
 *   raw files ──► rankFiles ──► selectWithinBudget ──► compressContent ──► out
 *
 * Layer 3 (LLMLingua-style token compression) will plug in after this
 * module — it consumes the same `CompressedContext` shape.
 */

import { TaskInput } from '../context';
import {
  RankableFile,
  RankedFile,
  rankFiles,
  selectWithinBudget,
} from './file-ranker';
import {
  CompressionLevel,
  CompressionResult,
  compressContent,
} from './structural-compressor';

export type { CompressionLevel } from './structural-compressor';
export {
  compressContent,
  type CompressionResult,
  type CompressionOptions,
} from './structural-compressor';
export {
  rankFiles,
  selectWithinBudget,
  extractKeywords,
  type RankableFile,
  type RankedFile,
} from './file-ranker';
export {
  prepareRunnerCompression,
  type PrepareCompressionOptions,
  type PrepareCompressionResult,
} from './runner-prepare';

export interface CompressContextOptions {
  level: CompressionLevel;
  /** Approximate character budget after compression. ~4 chars/token. */
  charBudget?: number;
  /** Max number of files to keep regardless of budget. */
  maxFiles?: number;
  /**
   * Files matching these substrings are treated as reference-only
   * (more aggressive structural passes).
   */
  referencePathHints?: string[];
}

export interface CompressedFile {
  filePath: string;
  content: string;
  score: number;
  originalChars: number;
  compressedChars: number;
  appliedPasses: string[];
}

export interface CompressedContext {
  files: CompressedFile[];
  stats: {
    inputFiles: number;
    outputFiles: number;
    droppedForBudget: number;
    inputChars: number;
    outputChars: number;
    ratio: number;
    /** Approximate token savings using the standard 4-char/token rule. */
    estimatedTokensSaved: number;
  };
}

/**
 * End-to-end: rank files for the task, select within the char budget,
 * apply structural compression, and return the result + measurement.
 *
 * Pure function — no I/O. Caller is responsible for loading file contents.
 */
export function compressContext(
  task: TaskInput,
  files: RankableFile[],
  options: CompressContextOptions,
): CompressedContext {
  const inputChars = files.reduce((sum, f) => sum + f.content.length, 0);

  // Step 1: rank.
  const ranked: RankedFile[] = rankFiles(task, files);

  // Step 2: budget-aware selection (if a budget is set).
  const budget = options.charBudget ?? Number.POSITIVE_INFINITY;
  const { selected, truncated } = selectWithinBudget(ranked, budget);

  // Step 3: per-file compression.
  const maxFiles = options.maxFiles ?? selected.length;
  const refHints = (options.referencePathHints ?? ['test', 'mock', 'fixture', 'example']);

  const compressed: CompressedFile[] = [];
  let outputChars = 0;

  for (const f of selected.slice(0, maxFiles)) {
    const isRef = refHints.some((h) => f.filePath.toLowerCase().includes(h));
    const result: CompressionResult = compressContent(f.content, f.filePath, {
      level: options.level,
      referenceOnly: isRef,
    });

    compressed.push({
      filePath: f.filePath,
      content: result.compressed,
      score: f.score,
      originalChars: result.originalChars,
      compressedChars: result.compressedChars,
      appliedPasses: result.appliedPasses,
    });
    outputChars += result.compressedChars;
  }

  const droppedForBudget = truncated + Math.max(selected.length - maxFiles, 0);
  const ratio = inputChars === 0 ? 1 : outputChars / inputChars;

  return {
    files: compressed,
    stats: {
      inputFiles: files.length,
      outputFiles: compressed.length,
      droppedForBudget,
      inputChars,
      outputChars,
      ratio,
      estimatedTokensSaved: Math.max(0, Math.floor((inputChars - outputChars) / 4)),
    },
  };
}

/**
 * Coerce arbitrary user input into a valid CompressionLevel.
 * Used by the CLI flag parser and config loader.
 */
export function parseCompressionLevel(input: unknown): CompressionLevel {
  if (typeof input === 'boolean') return input ? 'standard' : 'off';
  if (typeof input !== 'string') return 'off';
  const lower = input.toLowerCase().trim();
  if (lower === '' || lower === 'true') return 'standard';
  if (lower === 'false') return 'off';
  if (lower === 'off' || lower === 'light' || lower === 'standard' || lower === 'aggressive') {
    return lower;
  }
  return 'off';
}
