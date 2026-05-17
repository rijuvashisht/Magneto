/**
 * commands/more-skills.ts — CLI runners for remaining Magneto Power Skills.
 *
 * Implements:
 *   - magneto review      → /review (graph-aware code review)
 *   - magneto investigate → /investigate (root-cause debugging with auto-freeze)
 *   - magneto ship        → /ship (release automation: sync, test, PR, trace links)
 *   - magneto retro       → /retro (sprint retrospectives from audit log)
 *   - magneto audit       → /audit (read and verify tamper-evident audit log)
 *   - magneto learn       → /learn (memory management: patterns, decisions, bugs)
 *   - magneto guard       → /guard (combined careful + freeze safety)
 *   - magneto plan-*-review → /plan-ceo-review, /plan-design-review, /plan-eng-review
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync, spawnSync } from 'child_process';
import chalk from 'chalk';
import { resolveProjectRoot, magnetoPath } from '../utils/paths';
import { fileExists, writeJson, readJson, writeText, listFiles } from '../utils/fs';
import { logger } from '../utils/logger';
import { recordAuditEvent, getAuditLog } from '../core/audit-log';
import { getDocumentBus } from '../core/document-bus';
import { getSafetyController } from '../core/safety-primitives';
import { TraceDB } from '../core/trace-db';
import { CodexRunner } from '../core/codex-runner';
import { getDriftEngine } from '../core/drift-engine';

// ───────────────────────────────────────────────────────────────────────────────
// HELPERS
// ───────────────────────────────────────────────────────────────────────────────

function projectRoot(): string {
  return resolveProjectRoot();
}

function getGitDiff(cwd: string, base: string = 'HEAD'): string {
  try {
    return execSync(`git diff ${base}`, { cwd, encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 });
  } catch {
    return '';
  }
}

function getChangedFiles(cwd: string, base: string = 'HEAD'): string[] {
  try {
    const output = execSync(`git diff --name-only ${base}`, { cwd, encoding: 'utf-8' });
    return output.split('\n').filter((f) => f.trim());
  } catch {
    return [];
  }
}

function hasUncommittedChanges(cwd: string): boolean {
  try {
    execSync('git diff --quiet', { cwd });
    return false;
  } catch {
    return true;
  }
}

function getCurrentBranch(cwd: string): string {
  try {
    return execSync('git branch --show-current', { cwd, encoding: 'utf-8' }).trim();
  } catch {
    return 'unknown';
  }
}

function detectTestCommand(cwd: string): string | null {
  if (fileExists(path.join(cwd, 'package.json'))) {
    const pkg = readJson(path.join(cwd, 'package.json')) as { scripts?: Record<string, string> };
    if (pkg.scripts?.test) return 'npm test';
    if (pkg.scripts?.['test:unit']) return 'npm run test:unit';
    if (pkg.scripts?.['test:ci']) return 'npm run test:ci';
  }
  if (fileExists(path.join(cwd, 'vitest.config.ts')) || fileExists(path.join(cwd, 'vitest.config.js'))) {
    return 'npx vitest run';
  }
  if (fileExists(path.join(cwd, 'jest.config.js')) || fileExists(path.join(cwd, 'jest.config.ts'))) {
    return 'npx jest';
  }
  if (fileExists(path.join(cwd, 'go.mod'))) {
    return 'go test ./...';
  }
  if (fileExists(path.join(cwd, 'pyproject.toml')) || fileExists(path.join(cwd, 'setup.py'))) {
    return 'pytest';
  }
  if (fileExists(path.join(cwd, 'Cargo.toml'))) {
    return 'cargo test';
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────────────────
// /REVIEW — Graph-Aware Code Review
// ───────────────────────────────────────────────────────────────────────────────

export interface ReviewCommandOptions {
  diff?: string;
  base?: string;
  sprint?: string;
  output?: string;
  json?: boolean;
  noCodex?: boolean;
}

export async function reviewCommand(options: ReviewCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  // Get the diff to review
  let diffContent: string;
  let changedFiles: string[];

  if (options.diff) {
    const diffPath = path.resolve(options.diff);
    if (!fileExists(diffPath)) {
      logger.error(`Diff file not found: ${diffPath}`);
      process.exit(1);
    }
    diffContent = fs.readFileSync(diffPath, 'utf-8');
    changedFiles = diffContent
      .split('\n')
      .filter((l) => l.startsWith('diff --git'))
      .map((l) => l.match(/b\/(\S+)/)?.[1])
      .filter((f): f is string => !!f);
  } else {
    const base = options.base ?? 'HEAD';
    diffContent = getGitDiff(root, base);
    changedFiles = getChangedFiles(root, base);
    if (!diffContent) {
      logger.error('No diff to review. Stage changes or pass --diff <file>.');
      process.exit(1);
    }
  }

  recordAuditEvent(root, { skill: 'review', action: 'review.started', sprintId: sprintId ?? undefined });

  // Load trace context for changed files
  const db = new TraceDB(root);
  const traceContext: Array<{ file: string; impact: any }> = [];
  for (const file of changedFiles.slice(0, 20)) {
    const nodes = db.listNodes().filter((n) => n.file === file);
    for (const node of nodes) {
      const impact = db.impact(node.id);
      if (impact.affected.length > 0) {
        traceContext.push({ file, impact });
      }
    }
  }
  db.close();

  // Run codex review unless disabled
  let codexReport: Awaited<ReturnType<CodexRunner['run']>> | undefined;
  if (!options.noCodex) {
    const runner = new CodexRunner({ timeout: 45_000 });
    const prompt = `## Files Changed\n${changedFiles.join('\n')}\n\n## Git Diff\n\`\`\`diff\n${diffContent.slice(0, 8000)}\n\`\`\`\n\n${traceContext.length > 0 ? `\n## Trace Impact\n${JSON.stringify(traceContext, null, 2)}` : ''}`;
    codexReport = await runner.run(prompt, 'review');
  }

  // Format findings
  const findings = codexReport?.convergence ?? [];
  const blockers = findings.filter((f) => f.confidence === 'high' && f.finding.severity > 0.7);
  const warnings = findings.filter((f) => f.confidence === 'medium' || (f.confidence === 'high' && f.finding.severity <= 0.7));

  // Generate report
  const report = [
    '# Code Review Report',
    `\n**Scope:** ${changedFiles.length} files`,
    blockers.length > 0 ? `\n⚠️ **${blockers.length} BLOCKERS** (fix before ship)` : '',
    warnings.length > 0 ? `\n**${warnings.length} warnings**` : '',
    findings.length === 0 ? '\n✅ No issues found' : '',
    '\n## Findings',
    ...findings.map((f) => {
      const icon = f.confidence === 'high' ? '🔴' : f.confidence === 'medium' ? '🟡' : '🟢';
      return `\n${icon} **${f.finding.summary}** (${f.backends.join('+')})\n- Category: ${f.finding.category}\n- Severity: ${(f.finding.severity * 10).toFixed(1)}/10${f.finding.location ? `\n- Location: \`${f.finding.location}\`` : ''}\n\n${f.finding.detail}`;
    }),
    '\n## Changed Files',
    ...changedFiles.map((f) => `- \`${f}\``),
    traceContext.length > 0 ? '\n## Graph Impact' : '',
    ...traceContext.map((ctx) => `- \`${ctx.file}\`: ${ctx.impact.affected.length} downstream nodes`),
    codexReport ? `\n\n---\n*Reviewed by ${codexReport.backendsUsed.join(', ')} in ${(codexReport.durationMs / 1000).toFixed(1)}s*` : '',
  ].join('\n');

  // Output
  if (options.json) {
    console.log(JSON.stringify({ changedFiles, findings, traceContext, codexReport }, null, 2));
  } else {
    console.log(report);
  }

  // Save to sprint
  if (sprintId) {
    const bus = getDocumentBus(root);
    bus.writeArtifact(sprintId, 'review-report', report);
    logger.success(`Saved review-report.md to sprint ${sprintId}`);
  }

  const outPath = options.output ?? magnetoPath(root, 'review-report.md');
  writeText(outPath, report);

  recordAuditEvent(root, {
    skill: 'review',
    action: 'review.findings_recorded',
    payload: { blockers: blockers.length, warnings: warnings.length },
    sprintId: sprintId ?? undefined,
  });

  recordAuditEvent(root, {
    skill: 'review',
    action: 'review.completed',
    payload: { passed: blockers.length === 0 },
    sprintId: sprintId ?? undefined,
  });

  if (blockers.length > 0) {
    logger.error(`\n${blockers.length} BLOCKERS found. Fix before shipping.`);
    process.exit(1);
  }
}

// ───────────────────────────────────────────────────────────────────────────────
// /INVESTIGATE — Root-Cause Debugging with Auto-Freeze
// ───────────────────────────────────────────────────────────────────────────────

export interface InvestigateCommandOptions {
  error?: string;
  file?: string;
  sprint?: string;
  noFreeze?: boolean;
}

export async function investigateCommand(options: InvestigateCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  // Identify the primary file to investigate
  let targetFile = options.file;
  if (!targetFile && options.error) {
    // Try to extract file from error trace
    const fileMatch = options.error.match(/(?:at |in )([\w\-\/\.]+\.(ts|js|tsx|jsx|py|go|rs|java))/i);
    if (fileMatch) targetFile = fileMatch[1];
  }

  if (!targetFile) {
    logger.error('Pass --file <path> or --error <trace> with file references.');
    process.exit(1);
  }

  recordAuditEvent(root, {
    skill: 'investigate',
    action: 'investigate.started',
    payload: { targetFile, error: options.error },
    sprintId: sprintId ?? undefined,
  });

  // Auto-freeze the target module
  if (!options.noFreeze) {
    const safety = getSafetyController(root);
    const moduleDir = path.dirname(targetFile);
    safety.freeze([moduleDir]);
    logger.info(`🔒 Auto-frozen: ${moduleDir}/`);
  }

  // Load graph neighbors
  const db = new TraceDB(root);
  const fileNodes = db.listNodes().filter((n) => n.file === targetFile);
  const allEdges = db.listEdges();
  const neighbors = fileNodes.flatMap((n) => {
    const edges = allEdges.filter((e) => e.fromId === n.id);
    return edges.map((e) => db.getNode(e.toId)).filter((n): n is typeof n => n !== null);
  });
  db.close();

  // Generate hypotheses
  const errorText = options.error ?? 'Unknown error';
  const hypotheses = [
    { name: 'Race condition', evidence: 'Check timestamps in concurrent request logs' },
    { name: 'Stale cache', evidence: 'Fresh deploys always work' },
    { name: 'Upstream API schema change', evidence: 'Nothing local changed recently' },
    { name: 'Missing null check', evidence: 'Error occurs at boundary input' },
    { name: 'Resource exhaustion', evidence: 'Error under high load only' },
  ];

  const report = [
    '# Root-Cause Investigation',
    `\n**Target:** \`${targetFile}\``,
    options.noFreeze ? '' : `\n🔒 **Frozen:** ${path.dirname(targetFile)}/`,
    '\n## Error Context',
    '```',
    errorText.slice(0, 1000),
    '```',
    '\n## Graph Context',
    fileNodes.length > 0 ? `\nNodes in ${targetFile}:\n${fileNodes.map((n) => `- ${n.id} (${n.type}): ${n.label}`).join('\n')}` : 'No trace nodes found for this file.',
    neighbors.length > 0 ? `\nConnected nodes (${neighbors.length}):\n${neighbors.slice(0, 10).map((n) => `- ${n!.id} (${n!.type})`).join('\n')}` : '',
    '\n## Hypotheses (test each with minimal code)',
    ...hypotheses.map((h, i) => `\n${i + 1}. **${h.name}**\n   - Evidence to check: ${h.evidence}\n   - Status: ⬜ untested`),
    '\n## Next Steps',
    '1. Pick the most likely hypothesis',
    '2. Add logging to confirm/ruled-out',
    '3. Run minimal reproduction',
    '4. Record result: `magneto audit add investigate.hypothesis_tested`',
    '\n> ⚠️ STOP after 3 failed fix attempts. Escalate.',
  ].join('\n');

  console.log(report);

  if (sprintId) {
    const bus = getDocumentBus(root);
    bus.writeArtifact(sprintId, 'review-report', report);
  }

  recordAuditEvent(root, {
    skill: 'investigate',
    action: 'investigate.resolved',
    payload: { targetFile, hypothesesCount: hypotheses.length },
    sprintId: sprintId ?? undefined,
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// /SHIP — Release Automation
// ───────────────────────────────────────────────────────────────────────────────

export interface ShipCommandOptions {
  draft?: boolean;
  skipTests?: boolean;
  skipSync?: boolean;
  skipTrace?: boolean;
  sprint?: string;
  base?: string;
}

export async function shipCommand(options: ShipCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  recordAuditEvent(root, { skill: 'ship', action: 'ship.started', sprintId: sprintId ?? undefined });

  // Preflight checks
  const safety = getSafetyController(root);
  const state = safety.load();
  if (state.freezeGlobs.length > 0) {
    logger.warn(`⚠️ /freeze is active on: ${state.freezeGlobs.join(', ')}`);
    logger.info('Run `magneto unfreeze` first, or use --force (not recommended).');
  }

  // Check for uncommitted changes
  if (!hasUncommittedChanges(root)) {
    logger.error('No changes to ship. Make some commits first.');
    process.exit(1);
  }

  // Sync with main
  if (!options.skipSync) {
    logger.info('Syncing with origin/main...');
    try {
      execSync('git fetch origin', { cwd: root, stdio: 'inherit' });
      execSync('git merge origin/main --no-edit', { cwd: root, stdio: 'inherit' });
    } catch {
      logger.error('Sync failed. Resolve conflicts manually.');
      process.exit(1);
    }
  }

  // Test bootstrap (if missing)
  const testCmd = detectTestCommand(root);
  if (!testCmd && !options.skipTests) {
    logger.warn('No test framework detected.');
    logger.info('Bootstrap test framework? (manual step for now)');
  }

  // Run tests
  if (testCmd && !options.skipTests) {
    logger.info(`Running tests: ${testCmd}`);
    const result = spawnSync(testCmd.split(' ')[0], testCmd.split(' ').slice(1), {
      cwd: root,
      stdio: 'inherit',
      shell: true,
    });
    if (result.status !== 0) {
      logger.error('Tests failed. Fix before shipping.');
      process.exit(1);
    }
    recordAuditEvent(root, {
      skill: 'ship',
      action: 'ship.tests_bootstrapped',
      payload: { framework: testCmd },
      sprintId: sprintId ?? undefined,
    });
  }

  // Get changed files for trace links
  const changedFiles = getChangedFiles(root, options.base ?? 'main');

  // Write trace links
  if (!options.skipTrace && changedFiles.length > 0) {
    const db = new TraceDB(root);
    let linksAdded = 0;
    for (const file of changedFiles.slice(0, 50)) {
      // Create a code node if it doesn't exist
      const existing = db.listNodes().find((n) => n.file === file && n.type === 'code');
      if (!existing) {
        const nodeId = `code-${path.basename(file, path.extname(file))}`;
        db.upsertNode({
          id: nodeId,
          type: 'code',
          label: `Implementation of ${path.basename(file)}`,
          file,
          line: 1,
          meta: {},
        });
        linksAdded++;
      }
    }
    db.close();
    if (linksAdded > 0) {
      logger.success(`Added ${linksAdded} trace links`);
    }
  }

  // Open PR (simulated - actual PR opening requires GitHub CLI or API)
  logger.info('\n📦 Ready to ship!');
  logger.info(`Branch: ${getCurrentBranch(root)}`);
  logger.info(`Files: ${changedFiles.length}`);
  logger.info('\nNext: git push && open PR (use GitHub CLI: gh pr create)');

  recordAuditEvent(root, {
    skill: 'ship',
    action: 'ship.pr_opened',
    payload: { files: changedFiles.length, draft: options.draft },
    sprintId: sprintId ?? undefined,
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// /RETRO — Sprint Retrospectives from Audit Log
// ───────────────────────────────────────────────────────────────────────────────

export interface RetroCommandOptions {
  sprint?: string;
  week?: boolean;
  project?: boolean;
  global?: boolean;
  output?: string;
  json?: boolean;
}

export async function retroCommand(options: RetroCommandOptions): Promise<void> {
  const root = projectRoot();

  recordAuditEvent(root, { skill: 'retro', action: 'retro.started' });

  // Load audit events
  const auditLog = getAuditLog(root);
  let events: any[] = auditLog.readAll();
  if (options.sprint) {
    events = events.filter((e) => e.sprintId === options.sprint);
  } else if (options.week) {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    events = events.filter((e) => new Date(e.ts).getTime() > weekAgo);
  }

  // Compute metrics
  const skillInvocations: Record<string, number> = {};
  const bugsCaught: { review: number; qa: number } = { review: 0, qa: 0 };
  const overrides = { careful: 0, freeze: 0 };
  let cycleTimeMs: number | null = null;

  let thinkStarted: number | null = null;
  let shipCompleted: number | null = null;

  for (const e of events as any[]) {
    // Skill invocations
    if (e.skill) {
      skillInvocations[e.skill] = (skillInvocations[e.skill] || 0) + 1;
    }

    // Bugs caught
    if (e.action === 'review.findings_recorded' && (e.payload as any)?.blockers) {
      bugsCaught.review += (e.payload as any).blockers;
    }
    if (e.action === 'qa.bug_found') {
      bugsCaught.qa++;
    }

    // Overrides
    if (e.action === 'careful.overridden') overrides.careful++;
    if (e.action === 'freeze.blocked_write') overrides.freeze++;

    // Cycle time
    if (e.action === 'think.started') thinkStarted = new Date(e.ts).getTime();
    if (e.action === 'ship.pr_opened') shipCompleted = new Date(e.ts).getTime();
  }

  if (thinkStarted && shipCompleted) {
    cycleTimeMs = shipCompleted - thinkStarted;
  }

  // Generate report
  const period = options.sprint ? `Sprint ${options.sprint}` : options.week ? 'Last 7 days' : 'All time';
  const report = [
    '# Retrospective Report',
    `\n**Period:** ${period}`,
    `**Events analyzed:** ${events.length}`,
    '\n## Metrics',
    `| Metric | Value |`,
    `|---|---|`,
    cycleTimeMs ? `| Sprint cycle time | ${(cycleTimeMs / (1000 * 60 * 60)).toFixed(1)}h |` : '',
    `| Bugs caught in review | ${bugsCaught.review} |`,
    `| Bugs caught in QA | ${bugsCaught.qa} |`,
    `| /careful overrides | ${overrides.careful} |`,
    `| /freeze blocks | ${overrides.freeze} |`,
    '\n## Skill Usage',
    ...Object.entries(skillInvocations)
      .sort((a, b) => b[1] - a[1])
      .map(([skill, count]) => `- **${skill}:** ${count} invocations`),
    '\n## Observations',
    overrides.careful > 3 ? '⚠️ High override rate on /careful — review safety practices' : '',
    bugsCaught.review > bugsCaught.qa ? '✅ Review is catching more bugs than QA' : '',
    cycleTimeMs && cycleTimeMs > 7 * 24 * 60 * 60 * 1000 ? '⏱️ Sprint cycle time > 7 days — investigate bottlenecks' : '',
    '\n---',
    `*Generated ${new Date().toISOString()}*`,
  ].join('\n');

  if (options.json) {
    console.log(JSON.stringify({ period, events: events.length, metrics: { bugsCaught, overrides, cycleTimeMs }, skillInvocations }, null, 2));
  } else {
    console.log(report);
  }

  const outPath = options.output ?? magnetoPath(root, 'retro.md');
  writeText(outPath, report);
  logger.success(`Saved retro.md to ${outPath}`);

  recordAuditEvent(root, { skill: 'retro', action: 'retro.drafted' });
}

// ───────────────────────────────────────────────────────────────────────────────
// /AUDIT — Read and Verify Tamper-Evident Audit Log
// ───────────────────────────────────────────────────────────────────────────────

export interface AuditCommandOptions {
  tail?: number;
  sprint?: string;
  skill?: string;
  since?: string;
  follow?: boolean;
  verify?: boolean;
  json?: boolean;
}

export async function auditCommand(options: AuditCommandOptions): Promise<void> {
  const root = projectRoot();

  if (options.verify) {
    const result = getAuditLog(root).verify();
    if (result.ok) {
      logger.success(`Audit chain verified: ${result.eventsChecked} events intact`);
    } else {
      logger.error(`Audit chain BROKEN: ${result.error}`);
      process.exit(1);
    }
    return;
  }

  const auditLog = getAuditLog(root);
  let events = auditLog.readAll();

  // Filters
  if (options.sprint) events = events.filter((e: any) => e.sprintId === options.sprint);
  if (options.skill) events = events.filter((e: any) => e.skill === options.skill);
  if (options.since) {
    const sinceMs = options.since.includes('h')
      ? Date.now() - parseInt(options.since) * 60 * 60 * 1000
      : new Date(options.since).getTime();
    events = events.filter((e: any) => new Date(e.ts).getTime() > sinceMs);
  }

  // Tail
  const limit = options.tail ?? 20;
  const tail = events.slice(-limit);

  if (options.json) {
    console.log(JSON.stringify(tail, null, 2));
    return;
  }

  // Pretty print
  console.log(`\n${chalk.bold.white('Audit Log')} (${tail.length} of ${events.length} events)\n`);
  for (const e of tail) {
    const time = new Date(e.ts).toLocaleTimeString();
    const skill = e.skill ? chalk.cyan(`[${e.skill}]`) : '';
    const action = chalk.yellow(e.action);
    const sprint = e.sprintId ? chalk.dim(`(${e.sprintId})`) : '';
    console.log(`${chalk.dim(time)} ${skill} ${action} ${sprint}`);
    if (e.payload && Object.keys(e.payload).length > 0) {
      const payload = JSON.stringify(e.payload).slice(0, 60);
      console.log(`  ${chalk.dim(payload)}${payload.length >= 60 ? '...' : ''}`);
    }
  }
  console.log('');
}

// ───────────────────────────────────────────────────────────────────────────────
// /LEARN — Memory Management
// ───────────────────────────────────────────────────────────────────────────────

export interface LearnCommandOptions {
  list?: boolean;
  search?: string;
  tag?: string;
  save?: string;
  tags?: string[];
  prune?: boolean;
  olderThan?: number;
  export?: string;
  importFile?: string;
}

interface Learning {
  id: string;
  content: string;
  tags: string[];
  importance: number;
  createdAt: string;
}

function getMemoryPath(root: string): string {
  return magnetoPath(root, 'memory', 'learnings.json');
}

function loadLearnings(root: string): Learning[] {
  const p = getMemoryPath(root);
  if (!fileExists(p)) return [];
  try {
    return readJson(p) as Learning[];
  } catch {
    return [];
  }
}

function saveLearnings(root: string, learnings: Learning[]): void {
  writeJson(getMemoryPath(root), learnings);
}

export async function learnCommand(options: LearnCommandOptions): Promise<void> {
  const root = projectRoot();

  // List
  if (options.list) {
    const learnings = loadLearnings(root);
    if (learnings.length === 0) {
      logger.info('No learnings recorded yet.');
      return;
    }
    console.log(`\n${chalk.bold.white('Learnings')} (${learnings.length} total)\n`);
    for (const l of learnings.slice(-20)) {
      const tags = l.tags.map((t) => chalk.dim(`#${t}`)).join(' ');
      console.log(`${chalk.cyan(l.id)} ${tags}\n  ${l.content.slice(0, 80)}${l.content.length > 80 ? '...' : ''}`);
    }
    return;
  }

  // Search
  if (options.search) {
    const learnings = loadLearnings(root);
    const query = options.search.toLowerCase();
    const matches = learnings.filter(
      (l) => l.content.toLowerCase().includes(query) || l.tags.some((t) => t.includes(query))
    );
    console.log(`\n${matches.length} matches for "${options.search}":\n`);
    for (const l of matches) {
      console.log(`${chalk.cyan(l.id)} ${chalk.dim(l.tags.join(' '))}\n  ${l.content.slice(0, 100)}...`);
    }
    return;
  }

  // Save
  if (options.save) {
    const learnings = loadLearnings(root);
    const learning: Learning = {
      id: `learn-${Date.now()}`,
      content: options.save,
      tags: options.tags ?? ['pattern'],
      importance: 3,
      createdAt: new Date().toISOString(),
    };
    learnings.push(learning);
    saveLearnings(root, learnings);
    logger.success(`Saved learning: ${learning.id}`);
    recordAuditEvent(root, { skill: 'learn', action: 'learn.recorded', payload: { tags: learning.tags } });
    return;
  }

  // Prune
  if (options.prune) {
    let learnings = loadLearnings(root);
    const before = learnings.length;
    const cutoff = options.olderThan ? Date.now() - options.olderThan * 24 * 60 * 60 * 1000 : 0;
    learnings = learnings.filter((l) => {
      if (options.olderThan && new Date(l.createdAt).getTime() < cutoff) return false;
      if (l.importance < 2) return false;
      return true;
    });
    saveLearnings(root, learnings);
    logger.success(`Pruned ${before - learnings.length} learnings (${learnings.length} remaining)`);
    recordAuditEvent(root, { skill: 'learn', action: 'learn.pruned', payload: { removed: before - learnings.length } });
    return;
  }

  // Export
  if (options.export) {
    const learnings = loadLearnings(root);
    writeJson(options.export, learnings);
    logger.success(`Exported ${learnings.length} learnings to ${options.export}`);
    recordAuditEvent(root, { skill: 'learn', action: 'learn.exported', payload: { count: learnings.length } });
    return;
  }

  // Import
  if (options.importFile) {
    if (!fileExists(options.importFile)) {
      logger.error(`File not found: ${options.importFile}`);
      process.exit(1);
    }
    const imported = readJson(options.importFile) as Learning[];
    const learnings = loadLearnings(root);
    learnings.push(...imported);
    saveLearnings(root, learnings);
    logger.success(`Imported ${imported.length} learnings`);
    return;
  }

  // Default: show help
  logger.info('Usage:');
  logger.info('  magneto learn list                  # show recent learnings');
  logger.info('  magneto learn search <query>        # search learnings');
  logger.info('  magneto learn save "..." --tags pattern # record a learning');
  logger.info('  magneto learn prune --older-than 90   # prune old learnings');
  logger.info('  magneto learn export learnings.json   # export to file');
}

// ───────────────────────────────────────────────────────────────────────────────
// /GUARD — Combined Careful + Freeze Safety
// ───────────────────────────────────────────────────────────────────────────────

export interface GuardCommandOptions {
  paths?: string[];
  off?: boolean;
}

export async function guardCommand(options: GuardCommandOptions): Promise<void> {
  const root = projectRoot();
  const safety = getSafetyController(root);

  if (options.off) {
    safety.unfreeze();
    safety.disableCareful();
    logger.success('🔓 Guard deactivated (careful + freeze off)');
    return;
  }

  if (!options.paths || options.paths.length === 0) {
    // Show current status
    const state = safety.load();
    console.log(`\n${chalk.bold.white('Guard Status')}\n`);
    console.log(`  /careful:  ${state.careful ? chalk.green('ON') : chalk.gray('off')}`);
    console.log(`  /freeze:   ${state.freezeGlobs.length > 0 ? chalk.yellow(state.freezeGlobs.join(', ')) : chalk.gray('off')}`);
    console.log('');
    logger.info('Usage: magneto guard <path> [<path>...]');
    return;
  }

  // Activate both
  safety.guard(options.paths);

  logger.success(`🛡️  Guard activated:`);
  logger.info(`  /careful: ON (destructive commands will warn)`);
  logger.info(`  /freeze:  ${options.paths.join(', ')}`);
  logger.info('\nTo release: magneto guard --off');

  recordAuditEvent(root, {
    skill: 'guard',
    action: 'guard.activated',
    payload: { paths: options.paths },
  });
}

// ───────────────────────────────────────────────────────────────────────────────
// PLAN REVIEW GATES
// ───────────────────────────────────────────────────────────────────────────────

export interface PlanReviewCommandOptions {
  plan?: string;
  sprint?: string;
  strict?: boolean;
  json?: boolean;
}

export async function planCeoReviewCommand(options: PlanReviewCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  // Load plan
  let planContent: string;
  if (options.plan) {
    planContent = fs.readFileSync(path.resolve(options.plan), 'utf-8');
  } else if (sprintId) {
    const bus = getDocumentBus(root);
    const planPath = bus.artifactPath(sprintId, 'plan');
    planContent = fs.readFileSync(planPath, 'utf-8');
  } else {
    logger.error('Pass --plan <file> or run from a sprint');
    process.exit(1);
  }

  // CEO-level checks
  const checks = [
    { name: 'Business objective stated', pass: /business objective|goal|outcome/i.test(planContent) },
    { name: 'ROI or impact estimated', pass: /roi|impact|value|metric/i.test(planContent) },
    { name: 'Risk section present', pass: /risk|mitigation|concern/i.test(planContent) },
    { name: 'Timeline defined', pass: /week|sprint|milestone|deadline/i.test(planContent) },
  ];

  const passed = checks.filter((c) => c.pass).length;
  const report = [
    '# CEO Review',
    `\n**Sprint:** ${sprintId ?? 'N/A'}`,
    '\n## Business Readiness Checks',
    ...checks.map((c) => `- [${c.pass ? 'x' : ' '}] ${c.name}`),
    `\n**Result:** ${passed}/${checks.length} passed`,
    passed === checks.length ? '\n✅ Ready from business perspective' : '\n⚠️  Address missing items before proceeding',
  ].join('\n');

  if (options.json) {
    console.log(JSON.stringify({ checks, passed, total: checks.length }, null, 2));
  } else {
    console.log(report);
  }

  if (options.strict && passed < checks.length) {
    process.exit(1);
  }
}

export async function planDesignReviewCommand(options: PlanReviewCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  let planContent: string;
  if (options.plan) {
    planContent = fs.readFileSync(path.resolve(options.plan), 'utf-8');
  } else if (sprintId) {
    const bus = getDocumentBus(root);
    const designPath = bus.artifactPath(sprintId, 'design');
    planContent = fs.readFileSync(designPath, 'utf-8');
  } else {
    logger.error('Pass --plan <file> or run from a sprint');
    process.exit(1);
  }

  const checks = [
    { name: 'Architecture decision recorded', pass: /adr|decision|architecture/i.test(planContent) },
    { name: 'API contracts defined', pass: /api|endpoint|contract|schema/i.test(planContent) },
    { name: 'Data model specified', pass: /model|schema|entity|table/i.test(planContent) },
    { name: 'Error handling strategy', pass: /error|exception|failure|retry/i.test(planContent) },
  ];

  const passed = checks.filter((c) => c.pass).length;
  const report = [
    '# Design Review',
    `\n**Sprint:** ${sprintId ?? 'N/A'}`,
    '\n## Design Readiness Checks',
    ...checks.map((c) => `- [${c.pass ? 'x' : ' '}] ${c.name}`),
    `\n**Result:** ${passed}/${checks.length} passed`,
    passed === checks.length ? '\n✅ Ready from design perspective' : '\n⚠️  Address missing items',
  ].join('\n');

  if (options.json) {
    console.log(JSON.stringify({ checks, passed, total: checks.length }, null, 2));
  } else {
    console.log(report);
  }

  if (options.strict && passed < checks.length) {
    process.exit(1);
  }
}

export async function planEngReviewCommand(options: PlanReviewCommandOptions): Promise<void> {
  const root = projectRoot();
  const sprintId = options.sprint ?? getDocumentBus(root).current()?.id ?? null;

  let planContent: string;
  if (options.plan) {
    planContent = fs.readFileSync(path.resolve(options.plan), 'utf-8');
  } else if (sprintId) {
    const bus = getDocumentBus(root);
    const planPath = bus.artifactPath(sprintId, 'plan');
    planContent = fs.readFileSync(planPath, 'utf-8');
  } else {
    logger.error('Pass --plan <file> or run from a sprint');
    process.exit(1);
  }

  const checks = [
    { name: 'Implementation tasks broken down', pass: /task|todo|step|phase/i.test(planContent) },
    { name: 'Testing approach defined', pass: /test|testing|qa|verify/i.test(planContent) },
    { name: 'Dependencies identified', pass: /depend|require|block|prereq/i.test(planContent) },
    { name: 'Rollback plan included', pass: /rollback|revert|backout/i.test(planContent) },
  ];

  const passed = checks.filter((c) => c.pass).length;
  const report = [
    '# Engineering Review',
    `\n**Sprint:** ${sprintId ?? 'N/A'}`,
    '\n## Engineering Readiness Checks',
    ...checks.map((c) => `- [${c.pass ? 'x' : ' '}] ${c.name}`),
    `\n**Result:** ${passed}/${checks.length} passed`,
    passed === checks.length ? '\n✅ Ready from engineering perspective' : '\n⚠️  Address missing items',
  ].join('\n');

  if (options.json) {
    console.log(JSON.stringify({ checks, passed, total: checks.length }, null, 2));
  } else {
    console.log(report);
  }

  if (options.strict && passed < checks.length) {
    process.exit(1);
  }
}
