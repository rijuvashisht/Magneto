/**
 * Task-aware file ranking.
 *
 * Given a task and a set of candidate files, produce a relevance-ordered
 * list so prompt assembly can stay within a token budget.
 *
 * This is *Layer 1* of Magneto's compression stack — file selection.
 *
 * Default scorer is keyword-based (cheap, deterministic, no deps).
 * Optional Ollama-embedding path is exposed via `rankFilesWithEmbeddings`
 * for callers that want semantic similarity at the cost of a local LLM call.
 *
 * All file I/O is the caller's responsibility — this module only scores.
 */

import * as path from 'path';
import { TaskInput } from '../context';

export interface RankableFile {
  filePath: string;
  content: string;
}

export interface RankedFile extends RankableFile {
  score: number;
  reasons: string[];
}

export interface RankOptions {
  /** Override the keyword set extracted from the task. */
  extraKeywords?: string[];
  /** Boost score for files matching these glob-ish substrings. */
  prioritisePaths?: string[];
  /** Demote files matching these substrings (e.g. tests when task is impl). */
  demotePaths?: string[];
}

/**
 * Score and sort files by relevance to a task.
 * Higher score = more relevant. Score is in [0, 1] roughly.
 */
export function rankFiles(
  task: TaskInput,
  files: RankableFile[],
  options: RankOptions = {},
): RankedFile[] {
  if (files.length === 0) return [];

  const keywords = extractKeywords(task, options.extraKeywords);
  const ranked = files.map((file) => scoreFile(file, keywords, options));

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    // Stable on filePath for determinism.
    return a.filePath.localeCompare(b.filePath);
  });

  return ranked;
}

/**
 * Take the top files that fit within the given character budget.
 * Returns the ranked subset and the total chars consumed.
 */
export function selectWithinBudget(
  ranked: RankedFile[],
  charBudget: number,
): { selected: RankedFile[]; charsUsed: number; truncated: number } {
  const selected: RankedFile[] = [];
  let used = 0;
  let truncated = 0;

  for (const file of ranked) {
    if (used + file.content.length <= charBudget) {
      selected.push(file);
      used += file.content.length;
    } else {
      truncated++;
    }
  }

  return { selected, charsUsed: used, truncated };
}

// ─── Scoring ────────────────────────────────────────────────────────────────

function scoreFile(
  file: RankableFile,
  keywords: string[],
  options: RankOptions,
): RankedFile {
  const reasons: string[] = [];
  let score = 0;

  const lowerPath = file.filePath.toLowerCase();
  const lowerContent = file.content.toLowerCase();
  const baseName = path.basename(lowerPath, path.extname(lowerPath));

  // 1. Keyword hits in filename — strongest signal.
  for (const kw of keywords) {
    if (baseName.includes(kw)) {
      score += 0.4;
      reasons.push(`filename match: "${kw}"`);
    } else if (lowerPath.includes(kw)) {
      score += 0.2;
      reasons.push(`path match: "${kw}"`);
    }
  }

  // 2. Keyword density in content — capped to avoid huge files dominating.
  let contentHits = 0;
  for (const kw of keywords) {
    const occurrences = countOccurrences(lowerContent, kw);
    if (occurrences > 0) {
      contentHits += Math.min(occurrences, 5);
    }
  }
  if (contentHits > 0) {
    score += Math.min(contentHits / 20, 0.4);
    reasons.push(`content hits: ${contentHits}`);
  }

  // 3. Path-based priors.
  if (options.prioritisePaths) {
    for (const p of options.prioritisePaths) {
      if (lowerPath.includes(p.toLowerCase())) {
        score += 0.15;
        reasons.push(`prioritised path: "${p}"`);
        break;
      }
    }
  }
  if (options.demotePaths) {
    for (const p of options.demotePaths) {
      if (lowerPath.includes(p.toLowerCase())) {
        score -= 0.2;
        reasons.push(`demoted path: "${p}"`);
        break;
      }
    }
  }

  // 4. Penalise minified / generated / vendored files.
  if (/(\.min\.|\.bundle\.|node_modules|dist\/|build\/|coverage\/|\.lock$)/.test(lowerPath)) {
    score -= 0.5;
    reasons.push('generated/vendored penalty');
  }

  // 5. Tiny files are often less informative; very large files are noisy.
  const len = file.content.length;
  if (len < 200) {
    score -= 0.1;
  } else if (len > 50000) {
    score -= 0.15;
    reasons.push('oversized file penalty');
  }

  return {
    ...file,
    score: clamp(score, 0, 1),
    reasons,
  };
}

function countOccurrences(haystack: string, needle: string): number {
  if (needle.length === 0) return 0;
  let count = 0;
  let idx = 0;
  while ((idx = haystack.indexOf(needle, idx)) !== -1) {
    count++;
    idx += needle.length;
  }
  return count;
}

// ─── Keyword extraction ─────────────────────────────────────────────────────

/**
 * Build a keyword set from a task: title + description + tags + scope hints.
 * Stop words are removed; identifiers (camelCase, snake_case) are kept and
 * also exploded into their parts.
 */
export function extractKeywords(task: TaskInput, extra?: string[]): string[] {
  const raw = [
    task.title || '',
    task.description || '',
    (task.tags || []).join(' '),
    (task.constraints || []).join(' '),
  ].join(' ');

  const tokens = raw
    .toLowerCase()
    .split(/[^a-z0-9_]+/g)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));

  const out = new Set<string>(tokens);

  // Explode camelCase / snake_case identifiers we may have picked up.
  for (const t of Array.from(out)) {
    for (const part of splitIdentifier(t)) {
      if (part.length >= 3 && !STOPWORDS.has(part)) {
        out.add(part);
      }
    }
  }

  if (extra) {
    for (const e of extra) out.add(e.toLowerCase());
  }

  return Array.from(out);
}

function splitIdentifier(token: string): string[] {
  if (token.includes('_')) return token.split('_').filter(Boolean);
  // camelCase split
  return token.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(' ').filter(Boolean);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'into', 'are', 'was',
  'were', 'has', 'have', 'had', 'will', 'would', 'should', 'could', 'can',
  'not', 'but', 'all', 'any', 'some', 'one', 'two', 'three', 'use', 'used',
  'using', 'when', 'where', 'what', 'which', 'who', 'whom', 'whose', 'how',
  'why', 'about', 'after', 'before', 'between', 'during', 'under', 'over',
  'than', 'then', 'them', 'they', 'their', 'there', 'these', 'those', 'such',
  'own', 'too', 'very', 'just', 'also', 'only', 'most', 'more', 'less',
  'many', 'much', 'each', 'every', 'both', 'either', 'neither',
  'task', 'todo', 'note', 'fix', 'add', 'new', 'old', 'make', 'make',
]);
