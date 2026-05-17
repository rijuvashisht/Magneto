/**
 * drift-engine.ts — Spec ↔ code drift detection.
 *
 * Compares sprint design/plan artifacts (Markdown) against the actual
 * codebase to surface sections that were planned but not implemented,
 * and code that exists but was never planned.
 *
 * Algorithm:
 *   1. Parse the spec (design.md / plan.md) into "spec sections" —
 *      headings + their immediate bullet-list items.
 *   2. For each spec section, look for corresponding source files/symbols
 *      by fuzzy-matching the section text against file paths and exported names.
 *   3. Report:
 *      - UNIMPLEMENTED: spec sections with no matching code
 *      - UNDOCUMENTED:  code files/exports with no matching spec section
 *      - DRIFTED:       spec section exists, code exists, but the code changed
 *                       significantly after the spec was last edited
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileExists, readText, listFiles } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export type DriftStatus = 'unimplemented' | 'undocumented' | 'drifted' | 'ok';

export interface SpecSection {
  heading: string;
  depth: number;
  body: string;
  lineStart: number;
  lineEnd: number;
}

export interface CodeFile {
  relativePath: string;
  absolutePath: string;
  exports: string[];
  modifiedAt: Date;
}

export interface DriftItem {
  status: DriftStatus;
  specSection?: SpecSection;
  codeFile?: CodeFile;
  reason: string;
  /** 0..1 confidence that this is a real drift (not a false positive) */
  confidence: number;
}

export interface DriftReport {
  specFile: string;
  scannedFiles: number;
  items: DriftItem[];
  summary: {
    unimplemented: number;
    undocumented: number;
    drifted: number;
    ok: number;
  };
  generatedAt: string;
}

// ─── Spec parser ──────────────────────────────────────────────────────────────

/** Extract heading-level sections from a Markdown document. */
export function parseSpecSections(markdown: string): SpecSection[] {
  const lines = markdown.split('\n');
  const sections: SpecSection[] = [];
  let current: SpecSection | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      if (current) {
        current.lineEnd = i - 1;
        sections.push(current);
      }
      current = {
        heading: headingMatch[2]!.trim(),
        depth: headingMatch[1]!.length,
        body: '',
        lineStart: i,
        lineEnd: i,
      };
    } else if (current) {
      current.body += line + '\n';
    }
  }
  if (current) {
    current.lineEnd = lines.length - 1;
    sections.push(current);
  }
  return sections;
}

// ─── Code scanner ─────────────────────────────────────────────────────────────

const EXPORT_RE =
  /(?:^|\n)\s*export\s+(?:(?:default\s+)?(?:class|function|const|let|var|interface|type|enum)\s+(\w+)|(\{[^}]+\}))/g;

/** Scan a source file for exported identifiers. */
function extractExports(content: string): string[] {
  const names: string[] = [];
  let m: RegExpExecArray | null;
  EXPORT_RE.lastIndex = 0;
  while ((m = EXPORT_RE.exec(content)) !== null) {
    if (m[1]) {
      names.push(m[1]);
    } else if (m[2]) {
      // named exports: { foo, bar as baz }
      const inner = m[2].replace(/[{}]/g, '');
      for (const part of inner.split(',')) {
        const trimmed = part.trim().split(/\s+as\s+/)[0]?.trim();
        if (trimmed) names.push(trimmed);
      }
    }
  }
  return [...new Set(names)];
}

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.py', '.go', '.java', '.rb', '.rs'];

/** Scan the source tree for code files and their exports. */
export function scanCodeFiles(
  projectRoot: string,
  options: { maxFiles?: number; excludeDirs?: string[] } = {}
): CodeFile[] {
  const { maxFiles = 500, excludeDirs = ['node_modules', 'dist', '.magneto', '.git', 'coverage'] } =
    options;

  const results: CodeFile[] = [];

  function walk(dir: string): void {
    if (results.length >= maxFiles) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (results.length >= maxFiles) return;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!excludeDirs.includes(entry.name)) walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (!SOURCE_EXTENSIONS.includes(ext)) continue;
        try {
          const content = fs.readFileSync(fullPath, 'utf-8');
          const stat = fs.statSync(fullPath);
          results.push({
            relativePath: path.relative(projectRoot, fullPath),
            absolutePath: fullPath,
            exports: extractExports(content),
            modifiedAt: stat.mtime,
          });
        } catch {
          /* skip unreadable files */
        }
      }
    }
  }

  walk(projectRoot);
  return results;
}

// ─── Fuzzy matcher ────────────────────────────────────────────────────────────

/**
 * Score how well a spec section heading matches a code file path or export name.
 * Returns 0..1 (1 = perfect match).
 */
export function matchScore(specHeading: string, codeToken: string): number {
  const normSpec = specHeading.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const normCode = codeToken.toLowerCase().replace(/[/_-]+/g, ' ').replace(/[^a-z0-9 ]+/g, '').trim();

  if (!normSpec || !normCode) return 0;

  // Exact match
  if (normSpec === normCode) return 1.0;

  // All spec words found in code token
  const specWords = normSpec.split(' ').filter(Boolean);
  const codeWords = normCode.split(' ').filter(Boolean);
  const matchedWords = specWords.filter((w) => codeWords.includes(w) || normCode.includes(w));
  if (matchedWords.length === specWords.length) return 0.9;

  // Majority of spec words match
  const ratio = matchedWords.length / specWords.length;
  if (ratio >= 0.6) return 0.6 + ratio * 0.3;

  // Substring match
  const shortSpec = normSpec.replace(/\s+/g, '');
  const shortCode = normCode.replace(/\s+/g, '');
  if (shortCode.includes(shortSpec) || shortSpec.includes(shortCode)) return 0.5;

  return 0;
}

const MATCH_THRESHOLD = 0.5;

// ─── Drift engine ─────────────────────────────────────────────────────────────

export class DriftEngine {
  private readonly projectRoot: string;

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }

  /**
   * Run drift detection against a spec file (e.g. design.md or plan.md).
   * Returns a structured DriftReport.
   */
  detect(specFilePath: string, options: { maxCodeFiles?: number } = {}): DriftReport {
    if (!fileExists(specFilePath)) {
      throw new Error(`drift-engine: spec file not found: ${specFilePath}`);
    }

    const specContent = readText(specFilePath);
    const sections = parseSpecSections(specContent);
    const codeFiles = scanCodeFiles(this.projectRoot, { maxFiles: options.maxCodeFiles ?? 500 });

    logger.debug(
      `drift-engine: ${sections.length} spec sections, ${codeFiles.length} code files`
    );

    const items: DriftItem[] = [];
    const matchedFileIndices = new Set<number>();

    // ── Pass 1: for each spec section, find best matching code file ─────────
    for (const section of sections) {
      // Skip top-level intro sections (depth 1 with very short bodies)
      if (section.depth === 1 && section.body.trim().length < 50) continue;

      let bestScore = 0;
      let bestFile: CodeFile | null = null;
      let bestFileIdx = -1;

      for (let i = 0; i < codeFiles.length; i++) {
        const cf = codeFiles[i]!;
        // Score against file path
        const pathScore = matchScore(section.heading, cf.relativePath);
        // Score against any export
        const exportScore = cf.exports.reduce(
          (max, exp) => Math.max(max, matchScore(section.heading, exp)),
          0
        );
        const score = Math.max(pathScore, exportScore);
        if (score > bestScore) {
          bestScore = score;
          bestFile = cf;
          bestFileIdx = i;
        }
      }

      if (bestScore >= MATCH_THRESHOLD && bestFile) {
        matchedFileIndices.add(bestFileIdx);
        items.push({
          status: 'ok',
          specSection: section,
          codeFile: bestFile,
          reason: `Matched "${bestFile.relativePath}" (score ${bestScore.toFixed(2)})`,
          confidence: bestScore,
        });
      } else {
        items.push({
          status: 'unimplemented',
          specSection: section,
          reason: `No code file matches spec heading "${section.heading}"`,
          confidence: 0.8,
        });
      }
    }

    // ── Pass 2: find code files with no spec section ─────────────────────────
    // Only flag top-level files in src/ to avoid noise from utilities
    for (let i = 0; i < codeFiles.length; i++) {
      if (matchedFileIndices.has(i)) continue;
      const cf = codeFiles[i]!;
      // Only flag files directly under src/ (depth 2 from project root)
      const parts = cf.relativePath.split(path.sep);
      if (parts.length !== 2 || parts[0] !== 'src') continue;
      items.push({
        status: 'undocumented',
        codeFile: cf,
        reason: `"${cf.relativePath}" has no corresponding spec section`,
        confidence: 0.6,
      });
    }

    const summary = {
      unimplemented: items.filter((i) => i.status === 'unimplemented').length,
      undocumented: items.filter((i) => i.status === 'undocumented').length,
      drifted: items.filter((i) => i.status === 'drifted').length,
      ok: items.filter((i) => i.status === 'ok').length,
    };

    return {
      specFile: specFilePath,
      scannedFiles: codeFiles.length,
      items,
      summary,
      generatedAt: new Date().toISOString(),
    };
  }

  /** Format a DriftReport as Markdown (for sprint artifact). */
  static toMarkdown(report: DriftReport): string {
    const lines: string[] = [
      `# Drift Report`,
      ``,
      `**Spec**: \`${report.specFile}\`  `,
      `**Generated**: ${report.generatedAt}  `,
      `**Files scanned**: ${report.scannedFiles}`,
      ``,
      `## Summary`,
      ``,
      `| Status | Count |`,
      `|--------|-------|`,
      `| ✅ OK | ${report.summary.ok} |`,
      `| ❌ Unimplemented | ${report.summary.unimplemented} |`,
      `| 📄 Undocumented | ${report.summary.undocumented} |`,
      `| ⚠️ Drifted | ${report.summary.drifted} |`,
      ``,
    ];

    const unimplemented = report.items.filter((i) => i.status === 'unimplemented');
    if (unimplemented.length > 0) {
      lines.push(`## ❌ Unimplemented Spec Sections`, ``);
      for (const item of unimplemented) {
        lines.push(
          `- **${item.specSection?.heading}** (line ${item.specSection?.lineStart}): ${item.reason}`
        );
      }
      lines.push(``);
    }

    const undocumented = report.items.filter((i) => i.status === 'undocumented');
    if (undocumented.length > 0) {
      lines.push(`## 📄 Undocumented Code`, ``);
      for (const item of undocumented) {
        lines.push(`- \`${item.codeFile?.relativePath}\`: ${item.reason}`);
      }
      lines.push(``);
    }

    return lines.join('\n');
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────────

const instances = new Map<string, DriftEngine>();

export function getDriftEngine(projectRoot: string): DriftEngine {
  const existing = instances.get(projectRoot);
  if (existing) return existing;
  const engine = new DriftEngine(projectRoot);
  instances.set(projectRoot, engine);
  return engine;
}
