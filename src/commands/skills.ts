/**
 * commands/skills.ts — CLI for Magneto Power Skills.
 *
 * Subcommands:
 *   magneto skills list                  → show all 23 skills grouped by category
 *   magneto skills install --host <h>    → install to claude/cursor/windsurf/copilot/codex/openclaw
 *   magneto skills install --all         → install to every detected host
 *   magneto skills uninstall --host <h>  → remove skills from one host
 *   magneto skills doctor                → check skill files + host detection
 *   magneto skills show <name>           → print a specific skill's manifest + SKILL.md
 *   magneto skills verify                → ensure all manifests have SKILL.md files
 */

import * as path from 'path';
import chalk from 'chalk';
import {
  HOST_ADAPTERS,
  HostAdapter,
  HostContext,
  HostName,
  detectAvailableHosts,
  getHostAdapter,
  verifySkillsAvailable,
} from '../core/skill-hosts';
import {
  SkillCategory,
  SkillManifest,
  findMissingSkillFiles,
  getSkill,
  hasSkill,
  listSkills,
  readSkillFile,
  resolveSkillLocation,
  skillsByCategory,
} from '../core/skill-registry';
import { getSafetyController } from '../core/safety-primitives';
import { isGstackInstalled } from '../core/skill-hosts';
import { logger } from '../utils/logger';
import { fileExists } from '../utils/fs';
import { resolveProjectRoot } from '../utils/paths';
import { recordAuditEvent } from '../core/audit-log';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCtx(): HostContext {
  return { projectRoot: resolveProjectRoot() };
}

function categoryLabel(cat: SkillCategory): string {
  switch (cat) {
    case 'sprint-core':
      return 'Sprint Core';
    case 'review-family':
      return 'Review Family';
    case 'karpathy':
      return 'Safety (Karpathy)';
    case 'ops':
      return 'Ops & Shipping';
    case 'magneto-unique':
      return 'Magneto Unique';
  }
}

function categoryColor(cat: SkillCategory): (s: string) => string {
  switch (cat) {
    case 'sprint-core':
      return chalk.cyan;
    case 'review-family':
      return chalk.magenta;
    case 'karpathy':
      return chalk.yellow;
    case 'ops':
      return chalk.green;
    case 'magneto-unique':
      return chalk.red.bold;
  }
}

// ─── magneto skills list ──────────────────────────────────────────────────────

export async function skillsListCommand(options: { json?: boolean } = {}): Promise<void> {
  if (options.json) {
    console.log(JSON.stringify(listSkills(), null, 2));
    return;
  }

  const categories: SkillCategory[] = [
    'sprint-core',
    'review-family',
    'karpathy',
    'ops',
    'magneto-unique',
  ];

  console.log('');
  console.log(chalk.bold.white('Magneto Power Skills — 23 production skills across 5 categories'));
  console.log('');

  for (const cat of categories) {
    const skills = skillsByCategory(cat);
    const color = categoryColor(cat);
    console.log(color(`${categoryLabel(cat)} (${skills.length})`));
    for (const s of skills) {
      const badges = [
        s.usesGraph ? chalk.blue('graph') : '',
        s.usesMemory ? chalk.magenta('memory') : '',
        s.usesLLM ? chalk.yellow('llm') : '',
      ]
        .filter(Boolean)
        .join(' ');
      const next = s.nextSkill ? chalk.dim(`→ /${s.nextSkill}`) : '';
      console.log(
        `  ${chalk.bold('/' + s.name.padEnd(20))} ${s.description}`
      );
      console.log(`    ${chalk.dim(s.role)}  ${badges}  ${next}`);
    }
    console.log('');
  }

  console.log(chalk.dim('Use `magneto skills show <name>` for details on a skill.'));
  console.log(chalk.dim('Use `magneto skills install --host claude` to install.'));
}

// ─── magneto skills show <name> ──────────────────────────────────────────────

export async function skillsShowCommand(name: string): Promise<void> {
  if (!hasSkill(name)) {
    logger.error(`Unknown skill: ${name}`);
    logger.info(`Run "magneto skills list" to see available skills.`);
    process.exit(1);
  }

  const skill = getSkill(name);
  const loc = resolveSkillLocation(name);

  console.log('');
  console.log(chalk.bold.white(`/${skill.name}`));
  console.log(chalk.dim(skill.description));
  console.log('');
  console.log(`${chalk.bold('Role:')}      ${skill.role}`);
  console.log(`${chalk.bold('Category:')}  ${categoryLabel(skill.category)}`);
  console.log(`${chalk.bold('Inputs:')}    ${skill.inputs.length ? skill.inputs.join(', ') : '(none)'}`);
  console.log(`${chalk.bold('Outputs:')}   ${skill.outputs.length ? skill.outputs.join(', ') : '(none)'}`);
  if (skill.nextSkill) {
    console.log(`${chalk.bold('Next:')}      /${skill.nextSkill}`);
  }
  console.log(`${chalk.bold('Uses:')}      ${[
    skill.usesGraph ? 'graph' : '',
    skill.usesMemory ? 'memory' : '',
    skill.usesLLM ? 'llm' : '',
  ]
    .filter(Boolean)
    .join(', ') || '(no external systems)'}`);
  console.log(`${chalk.bold('Triggers:')}  ${skill.triggerPhrases.join(', ')}`);
  console.log(`${chalk.bold('Audit:')}     ${skill.auditActions.join(', ')}`);
  console.log('');

  if (fileExists(loc.skillFile)) {
    console.log(chalk.bold.white('SKILL.md:'));
    console.log(chalk.dim('─'.repeat(60)));
    console.log(readSkillFile(name));
  } else {
    console.log(chalk.yellow(`SKILL.md not yet authored at ${loc.skillFile}`));
  }
}

// ─── magneto skills install ───────────────────────────────────────────────────

export interface InstallOptions {
  host?: string;
  all?: boolean;
  dryRun?: boolean;
  skills?: string[];
}

export async function skillsInstallCommand(options: InstallOptions): Promise<void> {
  const ctx = buildCtx();

  const availability = verifySkillsAvailable();
  if (!availability.ok) {
    logger.warn(`${availability.missing.length} skills have no SKILL.md yet:`);
    for (const name of availability.missing) {
      console.log(`  - ${name}`);
    }
    logger.warn('These will be skipped during install.');
    console.log('');
  }

  let adapters: HostAdapter[];
  if (options.all) {
    adapters = detectAvailableHosts(ctx);
    if (adapters.length === 0) {
      logger.error(
        'No known hosts detected. Specify --host explicitly or install a supported agent.'
      );
      process.exit(1);
    }
    logger.info(`Detected hosts: ${adapters.map((a) => a.name).join(', ')}`);
  } else if (options.host) {
    try {
      adapters = [getHostAdapter(options.host as HostName)];
    } catch (err) {
      logger.error((err as Error).message);
      logger.info(`Valid hosts: ${HOST_ADAPTERS.map((h) => h.name).join(', ')}`);
      process.exit(1);
    }
  } else {
    logger.error('Specify either --host <name> or --all');
    logger.info(`Available hosts: ${HOST_ADAPTERS.map((h) => h.name).join(', ')}`);
    process.exit(1);
  }

  for (const adapter of adapters) {
    if (options.dryRun) {
      logger.info(`[${adapter.name}] Would install to ${adapter.resolveTargetDir(ctx)}`);
      continue;
    }

    const result = adapter.install(ctx);

    recordAuditEvent(ctx.projectRoot, {
      skill: 'skills',
      action: 'skills.installed',
      payload: {
        host: result.host,
        targetDir: result.targetDir,
        installed: result.installed,
        errorCount: result.errors.length,
      },
    });

    logger.success(
      `[${adapter.name}] Installed ${result.installed.length} skills to ${path.relative(
        ctx.projectRoot,
        result.targetDir
      )}`
    );
    if (result.errors.length > 0) {
      logger.warn(`[${adapter.name}] ${result.errors.length} skills failed:`);
      for (const e of result.errors) {
        console.log(`  - ${e.skill}: ${e.error}`);
      }
    }
  }

  console.log('');
  logger.info('Next: open your agent and try /think on any task.');
}

// ─── magneto skills uninstall ─────────────────────────────────────────────────

export async function skillsUninstallCommand(options: InstallOptions): Promise<void> {
  const ctx = buildCtx();

  let adapters: HostAdapter[];
  if (options.all) {
    adapters = Array.from(HOST_ADAPTERS);
  } else if (options.host) {
    try {
      adapters = [getHostAdapter(options.host as HostName)];
    } catch (err) {
      logger.error((err as Error).message);
      process.exit(1);
    }
  } else {
    logger.error('Specify either --host <name> or --all');
    process.exit(1);
  }

  for (const adapter of adapters) {
    if (options.dryRun) {
      logger.info(`[${adapter.name}] Would uninstall from ${adapter.resolveTargetDir(ctx)}`);
      continue;
    }

    const result = adapter.uninstall(ctx);

    recordAuditEvent(ctx.projectRoot, {
      skill: 'skills',
      action: 'skills.uninstalled',
      payload: {
        host: result.host,
        removed: result.removed,
      },
    });

    if (result.removed.length > 0) {
      logger.success(
        `[${adapter.name}] Removed ${result.removed.length} skills from ${path.relative(
          ctx.projectRoot,
          result.targetDir
        )}`
      );
    } else {
      logger.info(`[${adapter.name}] No Magneto skills found to remove.`);
    }
  }
}

// ─── magneto skills doctor ────────────────────────────────────────────────────

export async function skillsDoctorCommand(): Promise<void> {
  const ctx = buildCtx();

  console.log('');
  console.log(chalk.bold.white('Magneto Skills Doctor'));
  console.log('');

  // Section 1: SKILL.md files
  const verify = verifySkillsAvailable();
  if (verify.ok) {
    logger.success(`All ${listSkills().length} skill manifests have SKILL.md files.`);
  } else {
    logger.warn(
      `${verify.missing.length} of ${listSkills().length} skills are missing SKILL.md:`
    );
    for (const name of verify.missing) {
      const loc = resolveSkillLocation(name);
      console.log(`  - ${name} (expected at ${path.relative(ctx.projectRoot, loc.skillFile)})`);
    }
  }
  console.log('');

  // Section 2: Host detection
  console.log(chalk.bold.white('Host detection:'));
  for (const adapter of HOST_ADAPTERS) {
    const available = adapter.isAvailable(ctx);
    const targetDir = adapter.resolveTargetDir(ctx);
    const marker = available ? chalk.green('✓') : chalk.gray('·');
    const status = available ? chalk.green('detected') : chalk.gray('not detected');
    console.log(`  ${marker} ${adapter.name.padEnd(10)} ${status}  ${chalk.dim(targetDir)}`);
  }
  console.log('');

  // Section 3: Safety state
  const safety = getSafetyController(ctx.projectRoot).load();
  console.log(chalk.bold.white('Safety state:'));
  console.log(`  /careful:  ${safety.careful ? chalk.green('ON') : chalk.gray('off')}`);
  console.log(
    `  /freeze:   ${safety.freezeGlobs.length > 0 ? chalk.yellow('ACTIVE — ' + safety.freezeGlobs.join(', ')) : chalk.gray('off')}`
  );
  console.log('');

  // Section 4: GStack integration
  const gstackInstalled = isGstackInstalled(ctx);
  console.log(chalk.bold.white('GStack integration:'));
  if (gstackInstalled) {
    console.log(`  ${chalk.green('●')} gstack detected — Claude Code workflow enhanced`);
  } else if (HOST_ADAPTERS.find(h => h.name === 'claude')?.isAvailable(ctx)) {
    console.log(`  ${chalk.yellow('○')} gstack not installed — run:`);
    console.log(chalk.dim('    git clone https://github.com/garrytan/gstack.git ~/.gstack'));
    console.log(chalk.dim('    ~/.gstack/install.sh'));
  } else {
    console.log(`  ${chalk.gray('·')} Claude Code not detected — gstack requires Claude`);
  }
  console.log('');
}

// ─── magneto skills verify ────────────────────────────────────────────────────

export async function skillsVerifyCommand(): Promise<void> {
  const missing = findMissingSkillFiles();
  if (missing.length === 0) {
    logger.success(`All ${listSkills().length} skills have SKILL.md files.`);
    return;
  }
  logger.error(`${missing.length} skills missing SKILL.md:`);
  for (const name of missing) {
    console.log(`  - ${name}`);
  }
  process.exit(1);
}
