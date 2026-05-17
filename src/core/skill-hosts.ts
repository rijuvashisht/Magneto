/**
 * skill-hosts.ts — Per-agent installers for Magneto Power Skills.
 *
 * Each host has a different way of loading skills:
 *   - Claude Code: ~/.claude/skills/magneto-<name>/SKILL.md
 *   - Cursor:      .cursor/rules/magneto-<name>.mdc (repo-local) or
 *                  ~/.cursor/rules/magneto-<name>.mdc (global)
 *   - Windsurf:    .windsurf/workflows/magneto-<name>.md (repo-local)
 *   - Copilot:     .github/prompts/magneto-<name>.prompt.md (repo-local)
 *   - Codex CLI:   ~/.codex/skills/magneto-<name>/SKILL.md
 *   - OpenClaw:    ~/.openclaw/skills/magneto-<name>/SKILL.md
 *
 * The source of truth for skill content is src/templates/magneto-skills/skills/.
 * Installers copy or transform that content into each host's expected format.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  listSkills,
  resolveSkillLocation,
  SkillManifest,
  findMissingSkillFiles,
} from './skill-registry';
import { ensureDir, writeText, readText, fileExists, deleteDir } from '../utils/fs';
import { logger } from '../utils/logger';

// ─── Types ────────────────────────────────────────────────────────────────────

export type HostName =
  | 'claude'
  | 'cursor'
  | 'windsurf'
  | 'copilot'
  | 'codex'
  | 'openclaw';

export interface HostContext {
  /** Absolute project root (used for repo-local hosts like Windsurf/Copilot). */
  projectRoot: string;
  /** Optional HOME override (for testing). */
  homeDir?: string;
}

export interface InstallResult {
  host: HostName;
  installed: string[];
  skipped: string[];
  errors: Array<{ skill: string; error: string }>;
  targetDir: string;
}

export interface UninstallResult {
  host: HostName;
  removed: string[];
  notFound: string[];
  targetDir: string;
}

export interface HostAdapter {
  /** Host identifier. */
  name: HostName;
  /** Human-readable description. */
  description: string;
  /** Resolve the target directory for this host, creating it if needed. */
  resolveTargetDir(ctx: HostContext): string;
  /** Detect whether this host is likely installed on the system. */
  isAvailable(ctx: HostContext): boolean;
  /** Install all skills for this host. */
  install(ctx: HostContext): InstallResult;
  /** Uninstall all Magneto skills for this host. */
  uninstall(ctx: HostContext): UninstallResult;
  /** Return the path at which a given skill would be installed. */
  skillInstallPath(ctx: HostContext, skill: SkillManifest): string;
}

// ─── Common helpers ───────────────────────────────────────────────────────────

const MAGNETO_PREFIX = 'magneto-';

function homeDir(ctx: HostContext): string {
  return ctx.homeDir || os.homedir();
}

function readSkillMd(skill: SkillManifest): string {
  const loc = resolveSkillLocation(skill.name);
  return readText(loc.skillFile);
}

/** Render a Windsurf workflow frontmatter + body. */
function renderWindsurfWorkflow(skill: SkillManifest, body: string): string {
  const fm = [
    '---',
    `description: ${skill.description}`,
    `magneto-skill: ${skill.name}`,
    `magneto-category: ${skill.category}`,
    '---',
    '',
  ].join('\n');
  return fm + body;
}

/** Render a Copilot prompt file (just YAML frontmatter + markdown). */
function renderCopilotPrompt(skill: SkillManifest, body: string): string {
  const fm = [
    '---',
    `mode: agent`,
    `description: ${skill.description}`,
    `magneto-skill: ${skill.name}`,
    '---',
    '',
  ].join('\n');
  return fm + body;
}

/** Render a Cursor `.mdc` rule file. */
function renderCursorRule(skill: SkillManifest, body: string): string {
  const fm = [
    '---',
    `description: ${skill.description}`,
    `globs: **/*`,
    `alwaysApply: false`,
    `magneto-skill: ${skill.name}`,
    '---',
    '',
  ].join('\n');
  return fm + body;
}

/** Build an install result by running a per-skill writer. */
function runInstall(
  host: HostName,
  targetDir: string,
  skills: readonly SkillManifest[],
  writeOne: (skill: SkillManifest) => void
): InstallResult {
  const result: InstallResult = {
    host,
    installed: [],
    skipped: [],
    errors: [],
    targetDir,
  };
  for (const skill of skills) {
    try {
      writeOne(skill);
      result.installed.push(skill.name);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push({ skill: skill.name, error: msg });
      logger.warn(`[${host}] Failed to install ${skill.name}: ${msg}`);
    }
  }
  return result;
}

// ─── Claude Code ──────────────────────────────────────────────────────────────

const claudeAdapter: HostAdapter = {
  name: 'claude',
  description: 'Claude Code — per-skill directories under ~/.claude/skills/',
  resolveTargetDir(ctx) {
    return path.join(homeDir(ctx), '.claude', 'skills');
  },
  isAvailable(ctx) {
    // Claude Code creates ~/.claude on first run
    return fileExists(path.join(homeDir(ctx), '.claude'));
  },
  skillInstallPath(ctx, skill) {
    return path.join(this.resolveTargetDir(ctx), MAGNETO_PREFIX + skill.name);
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('claude', targetDir, listSkills(), (skill) => {
      const skillDir = this.skillInstallPath(ctx, skill);
      ensureDir(skillDir);
      writeText(path.join(skillDir, 'SKILL.md'), readSkillMd(skill));
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'claude',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        deleteDir(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── Cursor ───────────────────────────────────────────────────────────────────
//
// Cursor 0.50+ uses `.cursor/rules/*.mdc`. Repo-local by default for team sharing.

const cursorAdapter: HostAdapter = {
  name: 'cursor',
  description: 'Cursor — .mdc rules under .cursor/rules/',
  resolveTargetDir(ctx) {
    return path.join(ctx.projectRoot, '.cursor', 'rules');
  },
  isAvailable(ctx) {
    return (
      fileExists(path.join(homeDir(ctx), '.cursor')) ||
      fileExists(path.join(ctx.projectRoot, '.cursor'))
    );
  },
  skillInstallPath(ctx, skill) {
    return path.join(this.resolveTargetDir(ctx), MAGNETO_PREFIX + skill.name + '.mdc');
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('cursor', targetDir, listSkills(), (skill) => {
      writeText(this.skillInstallPath(ctx, skill), renderCursorRule(skill, readSkillMd(skill)));
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'cursor',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        fs.unlinkSync(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── Windsurf ─────────────────────────────────────────────────────────────────

const windsurfAdapter: HostAdapter = {
  name: 'windsurf',
  description: 'Windsurf — workflow files under .windsurf/workflows/',
  resolveTargetDir(ctx) {
    return path.join(ctx.projectRoot, '.windsurf', 'workflows');
  },
  isAvailable(ctx) {
    return fileExists(path.join(ctx.projectRoot, '.windsurf'));
  },
  skillInstallPath(ctx, skill) {
    return path.join(this.resolveTargetDir(ctx), MAGNETO_PREFIX + skill.name + '.md');
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('windsurf', targetDir, listSkills(), (skill) => {
      writeText(
        this.skillInstallPath(ctx, skill),
        renderWindsurfWorkflow(skill, readSkillMd(skill))
      );
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'windsurf',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        fs.unlinkSync(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── GitHub Copilot ───────────────────────────────────────────────────────────

const copilotAdapter: HostAdapter = {
  name: 'copilot',
  description: 'GitHub Copilot — prompt files under .github/prompts/',
  resolveTargetDir(ctx) {
    return path.join(ctx.projectRoot, '.github', 'prompts');
  },
  isAvailable(ctx) {
    return fileExists(path.join(ctx.projectRoot, '.github'));
  },
  skillInstallPath(ctx, skill) {
    return path.join(
      this.resolveTargetDir(ctx),
      MAGNETO_PREFIX + skill.name + '.prompt.md'
    );
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('copilot', targetDir, listSkills(), (skill) => {
      writeText(
        this.skillInstallPath(ctx, skill),
        renderCopilotPrompt(skill, readSkillMd(skill))
      );
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'copilot',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        fs.unlinkSync(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── Codex CLI ────────────────────────────────────────────────────────────────

const codexAdapter: HostAdapter = {
  name: 'codex',
  description: 'OpenAI Codex CLI — per-skill directories under ~/.codex/skills/',
  resolveTargetDir(ctx) {
    return path.join(homeDir(ctx), '.codex', 'skills');
  },
  isAvailable(ctx) {
    return fileExists(path.join(homeDir(ctx), '.codex'));
  },
  skillInstallPath(ctx, skill) {
    return path.join(this.resolveTargetDir(ctx), MAGNETO_PREFIX + skill.name);
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('codex', targetDir, listSkills(), (skill) => {
      const skillDir = this.skillInstallPath(ctx, skill);
      ensureDir(skillDir);
      writeText(path.join(skillDir, 'SKILL.md'), readSkillMd(skill));
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'codex',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        deleteDir(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── OpenClaw ─────────────────────────────────────────────────────────────────

const openclawAdapter: HostAdapter = {
  name: 'openclaw',
  description: 'OpenClaw — per-skill directories under ~/.openclaw/skills/',
  resolveTargetDir(ctx) {
    return path.join(homeDir(ctx), '.openclaw', 'skills');
  },
  isAvailable(ctx) {
    return fileExists(path.join(homeDir(ctx), '.openclaw'));
  },
  skillInstallPath(ctx, skill) {
    return path.join(this.resolveTargetDir(ctx), MAGNETO_PREFIX + skill.name);
  },
  install(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    ensureDir(targetDir);
    return runInstall('openclaw', targetDir, listSkills(), (skill) => {
      const skillDir = this.skillInstallPath(ctx, skill);
      ensureDir(skillDir);
      writeText(path.join(skillDir, 'SKILL.md'), readSkillMd(skill));
    });
  },
  uninstall(ctx) {
    const targetDir = this.resolveTargetDir(ctx);
    const result: UninstallResult = {
      host: 'openclaw',
      removed: [],
      notFound: [],
      targetDir,
    };
    for (const skill of listSkills()) {
      const p = this.skillInstallPath(ctx, skill);
      if (fileExists(p)) {
        deleteDir(p);
        result.removed.push(skill.name);
      } else {
        result.notFound.push(skill.name);
      }
    }
    return result;
  },
};

// ─── Registry ─────────────────────────────────────────────────────────────────

export const HOST_ADAPTERS: readonly HostAdapter[] = [
  claudeAdapter,
  cursorAdapter,
  windsurfAdapter,
  copilotAdapter,
  codexAdapter,
  openclawAdapter,
];

/** Get an adapter by name. Throws if unknown. */
export function getHostAdapter(name: HostName): HostAdapter {
  const adapter = HOST_ADAPTERS.find((h) => h.name === name);
  if (!adapter) throw new Error(`Unknown host: ${name}`);
  return adapter;
}

/** List hosts that appear to be installed on this system. */
export function detectAvailableHosts(ctx: HostContext): HostAdapter[] {
  return HOST_ADAPTERS.filter((h) => h.isAvailable(ctx));
}

/** Verify that all referenced SKILL.md files exist. */
export function verifySkillsAvailable(): { ok: boolean; missing: string[] } {
  const missing = findMissingSkillFiles();
  return { ok: missing.length === 0, missing };
}

// ─── GStack Integration ───────────────────────────────────────────────────────

/** Detect if gstack is installed (looks for ~/.gstack or CLAUDE.md with gstack markers) */
export function isGstackInstalled(ctx: HostContext): boolean {
  // Check for gstack directory
  if (fileExists(path.join(homeDir(ctx), '.gstack'))) {
    return true;
  }
  // Check for gstack CLAUDE.md marker
  const claudeMdPath = path.join(ctx.projectRoot, 'CLAUDE.md');
  if (fileExists(claudeMdPath)) {
    const content = readText(claudeMdPath);
    // gstack adds specific markers to CLAUDE.md
    if (content.includes('gstack') || content.includes('/office-hours') || content.includes('/plan-ceo-review')) {
      return true;
    }
  }
  // Check for gstack in parent directories (worktree pattern)
  let checkDir = ctx.projectRoot;
  for (let i = 0; i < 3; i++) {
    const parentClaudeMd = path.join(checkDir, 'CLAUDE.md');
    if (fileExists(parentClaudeMd)) {
      const content = readText(parentClaudeMd);
      if (content.includes('gstack') || content.includes('/office-hours')) {
        return true;
      }
    }
    const parentDir = path.dirname(checkDir);
    if (parentDir === checkDir) break;
    checkDir = parentDir;
  }
  return false;
}

/** Get gstack installation suggestion based on detected hosts */
export function getGstackSuggestion(ctx: HostContext): { shouldSuggest: boolean; message: string } {
  const claudeAvailable = claudeAdapter.isAvailable(ctx);
  const gstackInstalled = isGstackInstalled(ctx);

  if (!claudeAvailable) {
    return { shouldSuggest: false, message: '' };
  }

  if (gstackInstalled) {
    return { shouldSuggest: false, message: '' };
  }

  return {
    shouldSuggest: true,
    message: `Claude Code detected without gstack. Consider installing gstack for enhanced sprint workflows:
  git clone https://github.com/garrytan/gstack.git ~/.gstack
  ~/.gstack/install.sh

GStack adds structured skills like /office-hours, /plan-ceo-review, /review, /qa, /ship
that complement Magneto's security and orchestration layer.`,
  };
}
