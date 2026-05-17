/**
 * commands/safety.ts — CLI for safety primitives (/careful, /freeze, /guard, /unfreeze).
 *
 * These commands modify .magneto/safety.json and emit audit events.
 * Host agents (Claude, Cursor, etc.) read that state via their SKILL.md
 * prompt contract and refuse to run destructive commands or edit outside
 * the frozen scope.
 */

import chalk from 'chalk';
import { getSafetyController, DESTRUCTIVE_PATTERNS } from '../core/safety-primitives';
import { logger } from '../utils/logger';
import { resolveProjectRoot } from '../utils/paths';

export async function safetyCarefulCommand(options: { off?: boolean } = {}): Promise<void> {
  const ctrl = getSafetyController(resolveProjectRoot());
  if (options.off) {
    const state = ctrl.disableCareful();
    logger.success('/careful disabled. Magneto will no longer warn before destructive commands.');
    console.log(chalk.dim(`State: ${JSON.stringify({ careful: state.careful }, null, 2)}`));
    return;
  }
  const state = ctrl.enableCareful();
  logger.success('/careful enabled.');
  console.log('');
  console.log(chalk.bold('Now protected against:'));
  for (const p of DESTRUCTIVE_PATTERNS) {
    const icon = p.severity === 'critical' ? chalk.red('●') : chalk.yellow('●');
    console.log(`  ${icon} ${p.description}`);
  }
  console.log('');
  console.log(chalk.dim(`Freeze: ${state.freezeGlobs.length > 0 ? state.freezeGlobs.join(', ') : 'off'}`));
  console.log(chalk.dim(`Run "magneto careful --off" to disable.`));
}

export async function safetyFreezeCommand(globs: string[]): Promise<void> {
  if (globs.length === 0) {
    logger.error('freeze requires at least one path. Example: magneto freeze src/auth');
    process.exit(1);
  }
  const ctrl = getSafetyController(resolveProjectRoot());
  const state = ctrl.freeze(globs);
  logger.success(`/freeze activated. Edits restricted to:`);
  for (const g of state.freezeGlobs) {
    console.log(`  ${chalk.yellow('◆')} ${g}`);
  }
  console.log('');
  console.log(chalk.dim('Run "magneto unfreeze" to release.'));
}

export async function safetyUnfreezeCommand(): Promise<void> {
  const ctrl = getSafetyController(resolveProjectRoot());
  const before = ctrl.load();
  if (before.freezeGlobs.length === 0) {
    logger.info('No freeze currently active.');
    return;
  }
  ctrl.unfreeze();
  logger.success(`/unfreeze — edit lock released (${before.freezeGlobs.length} globs removed).`);
}

export async function safetyGuardCommand(globs: string[]): Promise<void> {
  if (globs.length === 0) {
    logger.error('guard requires at least one path. Example: magneto guard src/auth');
    logger.info('Tip: for command-warnings-only, use "magneto careful".');
    process.exit(1);
  }
  const ctrl = getSafetyController(resolveProjectRoot());
  const state = ctrl.guard(globs);
  logger.success('/guard activated — /careful + /freeze combined.');
  console.log('');
  console.log(chalk.bold('/careful:') + ' ' + (state.careful ? chalk.green('ON') : chalk.gray('off')));
  console.log(chalk.bold('/freeze:') + ' ' + state.freezeGlobs.join(', '));
  console.log('');
  console.log(chalk.dim('Run "magneto unfreeze" to release freeze.'));
  console.log(chalk.dim('Run "magneto careful --off" to disable careful.'));
}

export async function safetyStatusCommand(): Promise<void> {
  const ctrl = getSafetyController(resolveProjectRoot());
  const state = ctrl.load();
  console.log('');
  console.log(chalk.bold.white('Magneto Safety State'));
  console.log('');
  console.log(`  /careful:  ${state.careful ? chalk.green('ON') : chalk.gray('off')}`);
  console.log(
    `  /freeze:   ${state.freezeGlobs.length > 0 ? chalk.yellow('ACTIVE') : chalk.gray('off')}`
  );
  if (state.freezeGlobs.length > 0) {
    for (const g of state.freezeGlobs) {
      console.log(`             ${chalk.dim('◆ ' + g)}`);
    }
  }
  console.log('');
  console.log(chalk.dim(`Last updated: ${state.updatedAt} by ${state.actor}`));
  console.log(chalk.dim(`State file:   ${ctrl.path()}`));
}

export async function safetyCheckCommand(command: string): Promise<void> {
  const ctrl = getSafetyController(resolveProjectRoot());
  const matches = ctrl.scanCommand(command);
  if (matches.length === 0) {
    const state = ctrl.load();
    if (!state.careful) {
      logger.info(`/careful is off — no scanning performed.`);
    } else {
      logger.success(`No destructive patterns detected in command.`);
    }
    return;
  }
  logger.warn(`Command matches ${matches.length} destructive pattern(s):`);
  for (const m of matches) {
    const icon = m.severity === 'critical' ? chalk.red('●') : chalk.yellow('●');
    console.log(`  ${icon} ${m.description} (/${m.pattern}/)`);
  }
  process.exit(2);
}
