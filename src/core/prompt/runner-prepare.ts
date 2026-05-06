/**
 * Bridge from `magneto run` into the prompt-compression pipeline.
 *
 * `runCommand` calls `prepareRunnerCompression` after building the
 * execution context. The helper:
 *   1. Loads file contents for `context.relevantFiles` from disk
 *   2. Runs them through `compressContext` (rank + structural strip)
 *   3. Returns the result in the shape `RunnerInput.compressedFiles` expects
 *
 * Pure of any runner-specific knowledge — the runners themselves decide
 * how to render the compressed blocks.
 */

import * as fs from 'fs';
import * as path from 'path';
import { TaskInput } from '../context';
import {
  RunnerCompressedFile,
  RunnerCompressionStats,
} from '../../runners/types';
import {
  CompressionLevel,
  compressContext,
} from './index';

export interface PrepareCompressionOptions {
  level: CompressionLevel;
  charBudget?: number;
  /** Paths relative to projectRoot to load. Usually `context.relevantFiles`. */
  relevantFiles: string[];
  /** Hard cap on file size (chars) loaded per file. */
  maxFileChars?: number;
  /** Hard cap on number of files loaded. */
  maxFiles?: number;
}

export interface PrepareCompressionResult {
  files: RunnerCompressedFile[];
  stats: RunnerCompressionStats;
  /** True when compression was a no-op (level=off or no files). */
  bypassed: boolean;
}

const DEFAULT_MAX_FILE_CHARS = 50_000;
const DEFAULT_MAX_FILES = 30;

/**
 * Load file contents and run them through the compression pipeline.
 *
 * Returns a structure ready to drop into `RunnerInput.compressedFiles` /
 * `RunnerInput.compressionStats`. Returns `bypassed=true` and an empty
 * file list when the level is "off" so callers can skip the runner-side
 * code path entirely.
 */
export function prepareRunnerCompression(
  projectRoot: string,
  task: TaskInput,
  options: PrepareCompressionOptions,
): PrepareCompressionResult {
  if (options.level === 'off' || options.relevantFiles.length === 0) {
    return {
      files: [],
      stats: {
        inputChars: 0,
        outputChars: 0,
        estimatedTokensSaved: 0,
        level: options.level,
      },
      bypassed: true,
    };
  }

  const maxFileChars = options.maxFileChars ?? DEFAULT_MAX_FILE_CHARS;
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_FILES;

  const loaded: { filePath: string; content: string }[] = [];
  for (const rel of options.relevantFiles) {
    if (loaded.length >= maxFiles) break;
    const abs = path.resolve(projectRoot, rel);
    try {
      const stat = fs.statSync(abs);
      if (!stat.isFile() || stat.size > maxFileChars) continue;
      const content = fs.readFileSync(abs, 'utf-8');
      loaded.push({ filePath: rel, content });
    } catch {
      // skip unreadable / missing files silently — relevantFiles can include
      // patterns that don't resolve to actual files in this snapshot.
    }
  }

  if (loaded.length === 0) {
    return {
      files: [],
      stats: {
        inputChars: 0,
        outputChars: 0,
        estimatedTokensSaved: 0,
        level: options.level,
      },
      bypassed: true,
    };
  }

  const compressed = compressContext(task, loaded, {
    level: options.level,
    charBudget: options.charBudget,
  });

  const files: RunnerCompressedFile[] = compressed.files.map((f) => ({
    filePath: f.filePath,
    content: f.content,
    originalChars: f.originalChars,
    compressedChars: f.compressedChars,
  }));

  return {
    files,
    stats: {
      inputChars: compressed.stats.inputChars,
      outputChars: compressed.stats.outputChars,
      estimatedTokensSaved: compressed.stats.estimatedTokensSaved,
      level: options.level,
    },
    bypassed: false,
  };
}
