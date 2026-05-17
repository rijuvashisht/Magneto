/**
 * commands/codex.ts — CLI interface to the /codex cross-model review skill.
 *
 *   magneto codex review    [--diff <file>] [--code <file>] [--prompt <text>]
 *   magneto codex challenge [--diff <file>] [--code <file>]
 *   magneto codex consult   --prompt <text>
 *   magneto codex backends  (show which LLMs are configured)
 */

import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import { resolveProjectRoot } from '../utils/paths';
import { fileExists, writeText } from '../utils/fs';
import { logger } from '../utils/logger';
import { recordAuditEvent } from '../core/audit-log';
import { getDocumentBus } from '../core/document-bus';
import { CodexRunner, CodexMode, CodexConfig } from '../core/codex-runner';

export interface CodexCommandOptions {
  diff?: string;
  code?: string;
  prompt?: string;
  backends?: string[];
  model?: string;
  timeout?: number;
  budget?: number;
  json?: boolean;
  output?: string;
  sprint?: string;
  /** Which mode: review | challenge | consult */
  mode?: CodexMode;
}

function buildPrompt(options: CodexCommandOptions): string {
  const parts: string[] = [];

  if (options.diff) {
    const diffPath = path.resolve(options.diff);
    if (!fileExists(diffPath)) throw new Error(`Diff file not found: ${diffPath}`);
    const diffContent = fs.readFileSync(diffPath, 'utf-8');
    parts.push(`## Git Diff\n\`\`\`diff\n${diffContent}\n\`\`\``);
  }

  if (options.code) {
    const codePath = path.resolve(options.code);
    if (!fileExists(codePath)) throw new Error(`Code file not found: ${codePath}`);
    const codeContent = fs.readFileSync(codePath, 'utf-8');
    const ext = path.extname(codePath).slice(1);
    parts.push(`## Code: ${path.basename(codePath)}\n\`\`\`${ext}\n${codeContent}\n\`\`\``);
  }

  if (options.prompt) {
    parts.push(`## Additional Context\n${options.prompt}`);
  }

  if (parts.length === 0) {
    // Try to read a git diff from the working tree
    try {
      const { execSync } = require('child_process') as typeof import('child_process');
      const diff = execSync('git diff HEAD', { encoding: 'utf-8', timeout: 5000 });
      if (diff.trim()) {
        parts.push(`## Current Git Diff (git diff HEAD)\n\`\`\`diff\n${diff}\n\`\`\``);
        logger.info('Using current git diff (no --diff or --code specified).');
      }
    } catch {
      /* not a git repo or no diff */
    }
  }

  if (parts.length === 0) {
    throw new Error(
      'Nothing to review. Pass --diff <file>, --code <file>, --prompt <text>, or run from a git repo with uncommitted changes.'
    );
  }

  return parts.join('\n\n');
}

export async function codexReviewCommand(options: CodexCommandOptions): Promise<void> {
  await runCodex({ ...options, mode: 'review' });
}

export async function codexChallengeCommand(options: CodexCommandOptions): Promise<void> {
  await runCodex({ ...options, mode: 'challenge' });
}

export async function codexConsultCommand(options: CodexCommandOptions): Promise<void> {
  await runCodex({ ...options, mode: 'consult' });
}

export async function codexBackendsCommand(options: CodexCommandOptions): Promise<void> {
  const config = buildConfig(options);
  const runner = new CodexRunner(config);
  const backends = runner.detectAvailableBackends();

  console.log('');
  console.log(chalk.bold('/codex backend status:'));
  console.log('');
  for (const b of backends) {
    if ('reason' in b) {
      console.log(`  ${chalk.red('✗')} ${b.backend.padEnd(12)} ${chalk.dim(b.reason)}`);
    } else {
      console.log(`  ${chalk.green('✓')} ${chalk.bold(b.backend)}`);
    }
  }
  console.log('');
  const available = backends.filter((b) => !('reason' in b)).length;
  if (available === 0) {
    logger.warn('No backends configured. Set at least one of: OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, OLLAMA_HOST');
  } else {
    logger.info(`${available} backend${available === 1 ? '' : 's'} available for cross-model review.`);
  }
}

function buildConfig(options: CodexCommandOptions): CodexConfig {
  const cfg: CodexConfig = {};
  if (options.backends && options.backends.length > 0) {
    cfg.backends = options.backends as CodexConfig['backends'];
  }
  if (options.timeout) cfg.timeout = options.timeout;
  if (options.budget) cfg.costBudget = options.budget;
  return cfg;
}

async function runCodex(options: CodexCommandOptions & { mode: CodexMode }): Promise<void> {
  const root = resolveProjectRoot();
  const sprintId =
    options.sprint ??
    (() => {
      const bus = getDocumentBus(root);
      return bus.current()?.id ?? null;
    })();

  let prompt: string;
  try {
    prompt = buildPrompt(options);
  } catch (err) {
    logger.error((err as Error).message);
    process.exit(1);
  }

  const config = buildConfig(options);
  const runner = new CodexRunner(config);

  recordAuditEvent(root, {
    skill: 'codex',
    action: 'codex.started',
    payload: { mode: options.mode },
    sprintId: sprintId ?? undefined,
  });

  let report;
  try {
    report = await runner.run(prompt, options.mode);
  } catch (err) {
    logger.error(`/codex failed: ${(err as Error).message}`);
    process.exit(1);
  }

  // ── Output ──────────────────────────────────────────────────────────────────
  if (options.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    const md = CodexRunner.toMarkdown(report);

    // Inline summary
    console.log('');
    const icon = report.summary.highConfidence > 0 ? '🔴' : report.summary.mediumConfidence > 0 ? '🟡' : '✅';
    logger.info(
      `${icon} ${report.backendsUsed.length} models | ` +
        `${report.summary.highConfidence} high | ` +
        `${report.summary.mediumConfidence} medium | ` +
        `${report.summary.lowConfidence} low confidence findings | ` +
        `~$${report.totalCostUsd.toFixed(4)}`
    );

    // Top findings inline
    const topFindings = report.convergence.filter((c) => c.confidence !== 'low').slice(0, 5);
    if (topFindings.length > 0) {
      console.log('');
      console.log(chalk.bold('Top findings:'));
      for (const c of topFindings) {
        const icon2 = c.confidence === 'high' ? chalk.red('●') : chalk.yellow('●');
        console.log(`  ${icon2} [${c.finding.category}] ${c.finding.summary} (${c.backends.join('+')})`);
      }
      console.log('');
    }

    // Save to sprint if available
    if (sprintId) {
      const bus = getDocumentBus(root);
      try {
        bus.writeArtifact(sprintId, 'review-report', md);
        logger.success(`Saved review-report.md to sprint ${sprintId}`);
      } catch { /* sprint may not exist locally */ }
    }

    const outPath = options.output ?? path.join(root, '.magneto', 'codex-report.md');
    writeText(outPath, md);
    logger.success(`Full report: ${path.relative(root, outPath)}`);
  }

  recordAuditEvent(root, {
    skill: 'codex',
    action: 'codex.convergence_scored',
    payload: {
      mode: options.mode,
      backendsUsed: report.backendsUsed,
      highConfidence: report.summary.highConfidence,
      mediumConfidence: report.summary.mediumConfidence,
      totalCostUsd: report.totalCostUsd,
    },
    sprintId: sprintId ?? undefined,
  });

  recordAuditEvent(root, {
    skill: 'codex',
    action: 'codex.completed',
    payload: { passed: report.summary.highConfidence === 0 },
    sprintId: sprintId ?? undefined,
  });
}
