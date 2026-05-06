/**
 * Structural prompt compression.
 *
 * Deterministic, dependency-free passes that strip predictable / redundant
 * tokens from file contents before they're injected into LLM prompts.
 *
 * This is *Layer 2* of Magneto's compression stack — it sits between
 * coarse file scoping (Layer 0) and model-based token compression
 * (Layer 3, LLMLingua).
 *
 * Design goals:
 *   - Lossless for code semantics. Output must compile / run / type-check.
 *   - Pure functions. No filesystem or network access.
 *   - Conservative defaults — when in doubt, keep the token.
 *
 * References:
 *   - Microsoft Research, "LLMLingua: Innovating LLM efficiency with prompt
 *     compression" (2023).
 *     https://www.microsoft.com/en-us/research/blog/llmlingua-innovating-llm-efficiency-with-prompt-compression/
 */

export type CompressionLevel = 'off' | 'light' | 'standard' | 'aggressive';

export interface CompressionOptions {
  level: CompressionLevel;
  /** When true, treat the file as reference-only (more aggressive). */
  referenceOnly?: boolean;
  /** Drop license / banner comment blocks at the top of files. */
  stripBanners?: boolean;
  /** Collapse runs of >1 blank lines into a single blank line. */
  collapseBlanks?: boolean;
  /** Strip JSDoc / block comments (kept by default — they help LLMs). */
  stripBlockComments?: boolean;
  /** Strip line comments. Off by default. */
  stripLineComments?: boolean;
  /** Strip import / require statements (only safe for reference files). */
  stripImports?: boolean;
}

export interface CompressionResult {
  original: string;
  compressed: string;
  originalChars: number;
  compressedChars: number;
  ratio: number;
  appliedPasses: string[];
}

const DEFAULTS: Record<CompressionLevel, Required<Omit<CompressionOptions, 'level' | 'referenceOnly'>>> = {
  off: {
    stripBanners: false,
    collapseBlanks: false,
    stripBlockComments: false,
    stripLineComments: false,
    stripImports: false,
  },
  light: {
    stripBanners: true,
    collapseBlanks: true,
    stripBlockComments: false,
    stripLineComments: false,
    stripImports: false,
  },
  standard: {
    stripBanners: true,
    collapseBlanks: true,
    stripBlockComments: false,
    stripLineComments: true,
    stripImports: false,
  },
  aggressive: {
    stripBanners: true,
    collapseBlanks: true,
    stripBlockComments: true,
    stripLineComments: true,
    stripImports: true,
  },
};

/**
 * Compress a single file's contents.
 * Returns both the compressed string and metadata about what was applied.
 */
export function compressContent(
  content: string,
  filePath: string,
  options: CompressionOptions,
): CompressionResult {
  if (options.level === 'off') {
    return {
      original: content,
      compressed: content,
      originalChars: content.length,
      compressedChars: content.length,
      ratio: 1,
      appliedPasses: [],
    };
  }

  const defaults = DEFAULTS[options.level];
  const opts = {
    stripBanners: options.stripBanners ?? defaults.stripBanners,
    collapseBlanks: options.collapseBlanks ?? defaults.collapseBlanks,
    stripBlockComments: options.stripBlockComments ?? defaults.stripBlockComments,
    stripLineComments: options.stripLineComments ?? defaults.stripLineComments,
    stripImports: options.stripImports ?? defaults.stripImports,
  };

  // Reference-only files are safe to compress more aggressively.
  if (options.referenceOnly) {
    opts.stripImports = true;
    opts.stripBlockComments = true;
  }

  const lang = inferLanguage(filePath);
  const passes: string[] = [];
  let working = content;

  if (opts.stripBanners) {
    const next = stripBannerComment(working, lang);
    if (next !== working) {
      passes.push('stripBanners');
      working = next;
    }
  }

  if (opts.stripBlockComments) {
    const next = stripBlockComments(working, lang);
    if (next !== working) {
      passes.push('stripBlockComments');
      working = next;
    }
  }

  if (opts.stripLineComments) {
    const next = stripLineComments(working, lang);
    if (next !== working) {
      passes.push('stripLineComments');
      working = next;
    }
  }

  if (opts.stripImports) {
    const next = stripImportBlock(working, lang);
    if (next !== working) {
      passes.push('stripImports');
      working = next;
    }
  }

  if (opts.collapseBlanks) {
    const next = collapseBlankLines(working);
    if (next !== working) {
      passes.push('collapseBlanks');
      working = next;
    }
  }

  return {
    original: content,
    compressed: working,
    originalChars: content.length,
    compressedChars: working.length,
    ratio: content.length === 0 ? 1 : working.length / content.length,
    appliedPasses: passes,
  };
}

// ─── Language inference ─────────────────────────────────────────────────────

type Language =
  | 'ts'
  | 'js'
  | 'py'
  | 'go'
  | 'rs'
  | 'java'
  | 'rb'
  | 'sh'
  | 'md'
  | 'yaml'
  | 'unknown';

function inferLanguage(filePath: string): Language {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'ts';
  if (lower.endsWith('.js') || lower.endsWith('.jsx') || lower.endsWith('.mjs') || lower.endsWith('.cjs')) return 'js';
  if (lower.endsWith('.py')) return 'py';
  if (lower.endsWith('.go')) return 'go';
  if (lower.endsWith('.rs')) return 'rs';
  if (lower.endsWith('.java')) return 'java';
  if (lower.endsWith('.rb')) return 'rb';
  if (lower.endsWith('.sh') || lower.endsWith('.bash') || lower.endsWith('.zsh')) return 'sh';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  if (lower.endsWith('.yml') || lower.endsWith('.yaml')) return 'yaml';
  return 'unknown';
}

// ─── Pass: strip banner / license comment at top of file ────────────────────

/**
 * Removes a leading license / copyright comment block.
 *
 * Only touches *the very first comment block* in the file, and only when it
 * looks like boilerplate (contains words like "license", "copyright",
 * "all rights reserved", "spdx"). This is intentionally conservative.
 */
function stripBannerComment(content: string, lang: Language): string {
  const trimmedStart = content.replace(/^\uFEFF/, ''); // strip BOM
  const bannerWords = /(licen[sc]e|copyright|all rights reserved|spdx-license-identifier)/i;

  // C-style block: /* ... */
  if (['ts', 'js', 'go', 'rs', 'java'].includes(lang)) {
    const match = trimmedStart.match(/^\s*\/\*[\s\S]*?\*\/\s*\n?/);
    if (match && bannerWords.test(match[0])) {
      return trimmedStart.slice(match[0].length);
    }
  }

  // Python / shell / ruby / yaml — `#` lines at top
  if (['py', 'sh', 'rb', 'yaml'].includes(lang)) {
    const lines = trimmedStart.split('\n');
    let bannerEnd = -1;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      // Allow a shebang as line 0; banner comments follow.
      if (i === 0 && line.startsWith('#!')) continue;
      if (line === '' || line.startsWith('#')) {
        bannerEnd = i;
        continue;
      }
      break;
    }
    if (bannerEnd >= 0) {
      const banner = lines.slice(0, bannerEnd + 1).join('\n');
      if (bannerWords.test(banner)) {
        return lines.slice(bannerEnd + 1).join('\n').replace(/^\n+/, '');
      }
    }
  }

  return trimmedStart;
}

// ─── Pass: strip block comments (/* ... */) ─────────────────────────────────

function stripBlockComments(content: string, lang: Language): string {
  if (!['ts', 'js', 'go', 'rs', 'java'].includes(lang)) return content;
  // Remove /* ... */ but preserve string literals — naive approach skipped:
  // we use a tokenizer-light regex that respects backtick / quote spans.
  return removeCStyleBlockComments(content);
}

function removeCStyleBlockComments(src: string): string {
  let out = '';
  let i = 0;
  const n = src.length;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      out += ch;
      if (ch === '\n') inLineComment = false;
      i++;
      continue;
    }

    if (inSingle) {
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }
    if (inBacktick) {
      out += ch;
      if (ch === '\\' && i + 1 < n) {
        out += src[i + 1];
        i += 2;
        continue;
      }
      if (ch === '`') inBacktick = false;
      i++;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      // Skip until closing */
      i += 2;
      while (i < n - 1 && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2; // consume */
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;

    out += ch;
    i++;
  }
  return out;
}

// ─── Pass: strip line comments ──────────────────────────────────────────────

function stripLineComments(content: string, lang: Language): string {
  if (lang === 'unknown' || lang === 'md') return content;

  const lineCommentToken: Record<Language, string | null> = {
    ts: '//',
    js: '//',
    py: '#',
    go: '//',
    rs: '//',
    java: '//',
    rb: '#',
    sh: '#',
    yaml: '#',
    md: null,
    unknown: null,
  };
  const token = lineCommentToken[lang];
  if (!token) return content;

  // Walk line by line, skip lines that are *only* a comment, drop trailing
  // comments only when no quotes appear on the line (cheap correctness guard).
  const lines = content.split('\n');
  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.trimStart();
    if (trimmed.startsWith(token)) {
      // Pure comment line — drop entirely.
      continue;
    }
    const idx = findUnquoted(line, token);
    if (idx >= 0) {
      const before = line.slice(0, idx).trimEnd();
      if (before.length === 0) continue;
      out.push(before);
    } else {
      out.push(line);
    }
  }
  return out.join('\n');
}

function findUnquoted(line: string, token: string): number {
  let inS = false;
  let inD = false;
  let inB = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\\') { i++; continue; }
    if (!inD && !inB && c === "'") inS = !inS;
    else if (!inS && !inB && c === '"') inD = !inD;
    else if (!inS && !inD && c === '`') inB = !inB;
    else if (!inS && !inD && !inB && line.startsWith(token, i)) {
      return i;
    }
  }
  return -1;
}

// ─── Pass: strip imports ────────────────────────────────────────────────────

function stripImportBlock(content: string, lang: Language): string {
  if (lang === 'ts' || lang === 'js') {
    return content.replace(
      /^\s*(import\s[^;]+;|const\s+[\w{},\s]+=\s*require\([^)]+\);)\s*\n/gm,
      '',
    );
  }
  if (lang === 'py') {
    return content.replace(/^\s*(from\s+\S+\s+import\s+.+|import\s+\S+(\s+as\s+\S+)?)\s*\n/gm, '');
  }
  if (lang === 'go') {
    return content.replace(/^import\s*\([\s\S]*?\)\s*\n/m, '').replace(/^import\s+"[^"]+"\s*\n/gm, '');
  }
  if (lang === 'java') {
    return content.replace(/^\s*import\s+[^;]+;\s*\n/gm, '');
  }
  return content;
}

// ─── Pass: collapse blank lines ─────────────────────────────────────────────

function collapseBlankLines(content: string): string {
  return content.replace(/\n[ \t]*\n([ \t]*\n)+/g, '\n\n');
}
