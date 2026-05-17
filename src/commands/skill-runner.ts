/**
 * commands/skill-runner.ts — CLI runners for /trace, /drift, and /qa skills.
 *
 * These commands bridge the Magneto CLI to the real primitive implementations:
 *   - magneto trace  → TraceDB (SQLite link graph)
 *   - magneto drift  → DriftEngine (spec ↔ code diff)
 *   - magneto qa     → QABrowserRunner (Playwright browser automation)
 *
 * Each command also writes its output to the current sprint artifact via
 * DocumentBus and emits an audit event.
 */

import * as path from 'path';
import * as fs from 'fs';
import chalk from 'chalk';
import { resolveProjectRoot } from '../utils/paths';
import { fileExists, writeText } from '../utils/fs';
import { logger } from '../utils/logger';
import { recordAuditEvent } from '../core/audit-log';
import { getDocumentBus } from '../core/document-bus';
import { TraceDB, TraceNode, TraceEdge, NodeType, EdgeRel } from '../core/trace-db';
import { getDriftEngine, DriftEngine } from '../core/drift-engine';
import { QABrowserRunner } from '../core/qa-browser';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function projectRoot(): string {
  return resolveProjectRoot();
}

function currentSprintId(root: string): string | null {
  const bus = getDocumentBus(root);
  const sprint = bus.current();
  return sprint?.id ?? null;
}

// ─── magneto trace ────────────────────────────────────────────────────────────

export interface TraceCommandOptions {
  add?: boolean;
  link?: boolean;
  impact?: string;
  coverage?: boolean;
  export?: boolean;
  import?: string;
  list?: boolean;
  json?: boolean;
  sprint?: string;
}

export async function traceCommand(options: TraceCommandOptions): Promise<void> {
  const root = projectRoot();
  const db = new TraceDB(root);

  const sprintId = options.sprint ?? currentSprintId(root);

  // ── magneto trace --list ───────────────────────────────────────────────────
  if (options.list) {
    const nodes = db.listNodes();
    if (options.json) {
      console.log(JSON.stringify(db.toJSON(), null, 2));
    } else {
      if (nodes.length === 0) {
        logger.info('No trace nodes yet. Use "magneto trace --add" to create one.');
        return;
      }
      const byType: Record<NodeType, TraceNode[]> = {
        requirement: [],
        design: [],
        code: [],
        test: [],
      };
      for (const n of nodes) byType[n.type].push(n);

      for (const [type, list] of Object.entries(byType)) {
        if (list.length === 0) continue;
        console.log('');
        console.log(chalk.bold(`${type.toUpperCase()} (${list.length})`));
        for (const n of list) {
          const file = n.file ? chalk.dim(` [${n.file}:${n.line ?? '?'}]`) : '';
          console.log(`  ${chalk.cyan(n.id)}  ${n.label}${file}`);
        }
      }
      console.log('');
      const edges = db.listEdges();
      logger.info(`${nodes.length} nodes, ${edges.length} edges`);
    }
    db.close();
    return;
  }

  // ── magneto trace --coverage ───────────────────────────────────────────────
  if (options.coverage) {
    const report = db.coverage();
    if (options.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log('');
      console.log(chalk.bold.white('Trace Coverage Report'));
      console.log('');
      const pct = (n: number) =>
        report.totalRequirements === 0
          ? 'N/A'
          : `${Math.round((n / report.totalRequirements) * 100)}%`;
      console.log(`  Requirements:   ${chalk.bold(String(report.totalRequirements))}`);
      console.log(
        `  → Design:       ${chalk.yellow(String(report.coveredByDesign))} (${pct(report.coveredByDesign)})`
      );
      console.log(
        `  → Code:         ${chalk.yellow(String(report.coveredByCode))} (${pct(report.coveredByCode)})`
      );
      console.log(
        `  → Tests:        ${chalk.yellow(String(report.coveredByTests))} (${pct(report.coveredByTests)})`
      );
      if (report.uncoveredRequirements.length > 0) {
        console.log('');
        console.log(chalk.red('  Uncovered requirements:'));
        for (const n of report.uncoveredRequirements) {
          console.log(`    ${chalk.dim('●')} ${n.id}: ${n.label}`);
        }
      }
      console.log('');

      if (sprintId) {
        const bus = getDocumentBus(root);
        bus.writeJsonArtifact(sprintId, 'trace', db.toJSON());
        logger.info(`Saved trace.json to sprint ${sprintId}`);
      }
    }
    db.close();
    recordAuditEvent(root, { skill: 'trace', action: 'trace.coverage_reported' });
    return;
  }

  // ── magneto trace --impact <node-id> ──────────────────────────────────────
  if (options.impact) {
    try {
      const result = db.impact(options.impact);
      if (options.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        console.log('');
        console.log(chalk.bold(`Impact of: ${result.node.id} — ${result.node.label}`));
        console.log('');
        if (result.affected.length === 0) {
          logger.info('No downstream nodes affected.');
        } else {
          for (const n of result.affected) {
            const icon =
              n.type === 'requirement'
                ? '📋'
                : n.type === 'design'
                ? '📐'
                : n.type === 'code'
                ? '💻'
                : '🧪';
            console.log(`  ${icon} [${n.type}] ${n.id}: ${n.label}`);
          }
        }
        if (result.coverageGaps.length > 0) {
          console.log('');
          console.log(chalk.yellow('  Coverage gaps (code with no tests):'));
          for (const n of result.coverageGaps) {
            console.log(`    ⚠️  ${n.id}: ${n.label}`);
          }
        }
        console.log('');
      }
    } catch (err) {
      logger.error((err as Error).message);
      process.exit(1);
    }
    db.close();
    recordAuditEvent(root, {
      skill: 'trace',
      action: 'trace.impact_queried',
      payload: { nodeId: options.impact },
    });
    return;
  }

  // ── magneto trace --export ─────────────────────────────────────────────────
  if (options.export) {
    const data = db.toJSON();
    if (options.json) {
      console.log(JSON.stringify(data, null, 2));
    } else {
      const outPath = path.join(root, '.magneto', 'trace-export.json');
      writeText(outPath, JSON.stringify(data, null, 2));
      logger.success(`Exported ${data.nodes.length} nodes, ${data.edges.length} edges → ${outPath}`);
    }
    db.close();
    return;
  }

  // ── magneto trace --import <file> ─────────────────────────────────────────
  if (options.import) {
    const importPath = path.resolve(options.import);
    if (!fileExists(importPath)) {
      logger.error(`File not found: ${importPath}`);
      process.exit(1);
    }
    const data = JSON.parse(fs.readFileSync(importPath, 'utf-8')) as {
      nodes: TraceNode[];
      edges: TraceEdge[];
    };
    db.fromJSON(data);
    logger.success(`Imported ${data.nodes.length} nodes, ${data.edges.length} edges from ${importPath}`);
    db.close();
    recordAuditEvent(root, {
      skill: 'trace',
      action: 'trace.link_added',
      payload: { source: importPath },
    });
    return;
  }

  // ── default: show help ─────────────────────────────────────────────────────
  db.close();
  logger.info('Usage: magneto trace [--list] [--coverage] [--impact <id>] [--export] [--import <file>]');
}

// ─── magneto drift ────────────────────────────────────────────────────────────

export interface DriftCommandOptions {
  spec?: string;
  maxFiles?: number;
  json?: boolean;
  output?: string;
  sprint?: string;
  threshold?: number;
}

export async function driftCommand(options: DriftCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? currentSprintId(root);

  // Resolve spec file: explicit --spec, or current sprint design.md, or plan.md
  let specFile = options.spec;
  if (!specFile && sprintId) {
    const bus = getDocumentBus(root);
    const designPath = bus.artifactPath(sprintId, 'design');
    const planPath = bus.artifactPath(sprintId, 'plan');
    if (fileExists(designPath)) specFile = designPath;
    else if (fileExists(planPath)) specFile = planPath;
  }

  if (!specFile) {
    logger.error(
      'No spec file found. Pass --spec <path>, or create a sprint with "magneto skills install" and run /think first.'
    );
    process.exit(1);
  }

  logger.info(`Running drift detection against: ${path.relative(root, specFile)}`);
  const engine = getDriftEngine(root);

  let report;
  try {
    report = engine.detect(specFile, { maxCodeFiles: options.maxFiles });
  } catch (err) {
    logger.error((err as Error).message);
    process.exit(1);
  }

  const icon = report.summary.unimplemented === 0 ? '✅' : '⚠️ ';
  logger.info(
    `${icon} Scanned ${report.scannedFiles} files | ` +
      `${report.summary.ok} ok | ` +
      `${report.summary.unimplemented} unimplemented | ` +
      `${report.summary.undocumented} undocumented | ` +
      `${report.summary.drifted} drifted`
  );

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const md = DriftEngine.toMarkdown(report);

    const outPath =
      options.output ??
      (sprintId ? getDocumentBus(root).artifactPath(sprintId, 'review-report') : null) ??
      path.join(root, '.magneto', 'drift-report.md');

    writeText(outPath, md);
    logger.success(`Drift report written to: ${path.relative(root, outPath)}`);

    // Surface the most important unimplemented items inline
    const unimplemented = report.items.filter((i) => i.status === 'unimplemented').slice(0, 5);
    if (unimplemented.length > 0) {
      console.log('');
      console.log(chalk.bold.yellow('Top unimplemented spec sections:'));
      for (const item of unimplemented) {
        console.log(`  ❌ ${item.specSection?.heading}`);
      }
      console.log('');
    }
  }

  recordAuditEvent(root, {
    skill: 'drift',
    action: 'drift.scanned',
    payload: {
      specFile,
      scannedFiles: report.scannedFiles,
      unimplemented: report.summary.unimplemented,
      undocumented: report.summary.undocumented,
    },
  });
}

// ─── magneto qa ───────────────────────────────────────────────────────────────

export interface QACommandOptions {
  url?: string;
  paths?: string[];
  browser?: 'chromium' | 'firefox' | 'webkit';
  headed?: boolean;
  timeout?: number;
  output?: string;
  json?: boolean;
  sprint?: string;
  noA11y?: boolean;
}

export async function qaCommand(options: QACommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? currentSprintId(root);

  const baseUrl = options.url ?? process.env.MAGNETO_QA_URL;
  if (!baseUrl) {
    logger.error(
      'No URL specified. Pass --url <url> or set MAGNETO_QA_URL environment variable.'
    );
    logger.info('Example: magneto qa --url http://localhost:3000');
    process.exit(1);
  }

  const outputDir = path.join(root, '.magneto', 'qa-traces');
  logger.info(`Running QA against: ${baseUrl}`);

  const runner = new QABrowserRunner({
    baseUrl,
    paths: options.paths ?? ['/'],
    browser: options.browser ?? 'chromium',
    headless: !options.headed,
    timeout: options.timeout ?? 15_000,
    outputDir,
    checkA11y: !options.noA11y,
  });

  let report;
  try {
    report = await runner.run();
  } catch (err) {
    logger.error(`QA run failed: ${(err as Error).message}`);
    process.exit(1);
  }

  const icon = report.summary.passed ? '✅' : '❌';
  logger.info(
    `${icon} ${report.mode} | ${report.summary.pagesChecked} pages | ` +
      `${report.summary.totalErrors} errors | ` +
      `${report.summary.totalNetworkFailures} net failures | ` +
      `${report.summary.totalA11yViolations} a11y violations | ` +
      `${(report.durationMs / 1000).toFixed(1)}s`
  );

  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  const md = QABrowserRunner.toMarkdown(report);

  // Write to sprint artifact if we have a sprint, otherwise to .magneto/
  if (sprintId) {
    const bus = getDocumentBus(root);
    try {
      bus.writeArtifact(sprintId, 'qa-report', md);
      logger.success(`QA report saved to sprint ${sprintId}/qa-report.md`);
    } catch {
      /* sprint may not exist locally */
    }
  }

  const outPath =
    options.output ?? path.join(root, '.magneto', 'qa-report.md');
  writeText(outPath, md);
  logger.success(`Full QA report: ${path.relative(root, outPath)}`);

  if (report.mode === 'http-fallback') {
    console.log('');
    logger.warn(
      'Running in HTTP fallback mode (no browser). ' +
        'For full QA, run: npm install playwright && npx playwright install chromium'
    );
  }

  recordAuditEvent(root, {
    skill: 'qa',
    action: 'qa.completed',
    payload: {
      url: baseUrl,
      mode: report.mode,
      passed: report.summary.passed,
      pagesChecked: report.summary.pagesChecked,
      totalErrors: report.summary.totalErrors,
    },
  });

  if (!report.summary.passed) {
    process.exit(1);
  }
}
