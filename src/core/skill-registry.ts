/**
 * skill-registry.ts — Magneto Power Skills registry.
 *
 * The registry is the canonical source of truth for:
 *   - Skill metadata (name, role, inputs, outputs, next-skill, category)
 *   - Skill location (path to SKILL.md + supporting files)
 *   - Host-specific installation targets
 *
 * Skills live at src/templates/magneto-skills/skills/<name>/SKILL.md.
 * Each skill directory may also contain: checklist.md, questions.md, specialists/.
 */

import * as fs from 'fs';
import * as path from 'path';
import { getTemplatesDir } from '../utils/paths';
import { fileExists, readText } from '../utils/fs';

// ─── Types ────────────────────────────────────────────────────────────────────

export type SkillCategory =
  | 'sprint-core'      // /think, /plan, /review, /investigate, /ship, /retro, /learn
  | 'review-family'    // /plan-*-review, /autoplan
  | 'karpathy'         // /careful, /freeze, /guard, /unfreeze
  | 'ops'              // /qa, /land-and-deploy, /canary, /benchmark
  | 'magneto-unique';  // /trace, /drift, /audit, /codex

export interface SkillManifest {
  /** Slash command name without the slash, e.g. "think". */
  name: string;
  /** Short one-line description for help output. */
  description: string;
  /** Category for grouping in CLI output. */
  category: SkillCategory;
  /** Persona/role this skill plays. */
  role: string;
  /** Sprint artifacts consumed by this skill. */
  inputs: string[];
  /** Sprint artifacts produced by this skill. */
  outputs: string[];
  /** Next skill suggested after this one completes. */
  nextSkill?: string;
  /** Audit event actions emitted by this skill. */
  auditActions: string[];
  /** Trigger phrases (for voice-friendly activation). */
  triggerPhrases: string[];
  /** Whether this skill reads the knowledge graph. */
  usesGraph: boolean;
  /** Whether this skill reads persistent memory. */
  usesMemory: boolean;
  /** Whether this skill calls external LLMs. */
  usesLLM: boolean;
  /** Required magneto version. */
  minVersion?: string;
}

export interface SkillLocation {
  /** Skill slug (same as manifest.name) */
  name: string;
  /** Absolute path to skill directory */
  dir: string;
  /** Absolute path to SKILL.md */
  skillFile: string;
  /** Absolute path to manifest.json */
  manifestFile: string;
}

// ─── Hardcoded v1 skill manifests ─────────────────────────────────────────────
//
// We ship manifests in code (not JSON files) so TypeScript checks them at
// compile time and skills can't be silently typoed. The SKILL.md content
// (prompts) still lives in markdown files for easy editing.

export const SKILL_MANIFESTS: readonly SkillManifest[] = [
  // ── Sprint Core ──────────────────────────────────────────────────────────
  {
    name: 'think',
    description:
      'Graph-grounded forcing questions — reframes your task using your actual codebase topology.',
    category: 'sprint-core',
    role: 'YC Office Hours × Your-Actual-Repo',
    inputs: [],
    outputs: ['design.md'],
    nextSkill: 'plan',
    auditActions: ['think.started', 'think.questions_asked', 'think.design_drafted'],
    triggerPhrases: ['let me think', 'office hours', 'reframe this', 'think about'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'plan',
    description:
      'Community-scoped planning. Picks cheapest adequate LLM per plan section.',
    category: 'sprint-core',
    role: 'Eng Manager + CEO',
    inputs: ['design.md'],
    outputs: ['plan.md'],
    nextSkill: 'review',
    auditActions: ['plan.started', 'plan.scoped', 'plan.drafted'],
    triggerPhrases: ['plan this', 'make a plan', 'break this down'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'review',
    description:
      'Graph-aware code review. Grounded in your codebase patterns, not generic rules.',
    category: 'sprint-core',
    role: 'Staff Engineer',
    inputs: [],
    outputs: ['review-report.md'],
    nextSkill: 'ship',
    auditActions: ['review.started', 'review.findings_recorded', 'review.completed'],
    triggerPhrases: ['review this', 'code review', 'check my diff'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'investigate',
    description:
      'Systematic root-cause debugging with auto-freeze to affected module.',
    category: 'sprint-core',
    role: 'Debugger',
    inputs: [],
    outputs: ['review-report.md'],
    auditActions: ['investigate.started', 'investigate.hypothesis_tested', 'investigate.resolved'],
    triggerPhrases: ['investigate', 'debug', 'root cause'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'ship',
    description:
      'Sync main, run tests, bootstrap test framework if missing, open PR. Emits trace links.',
    category: 'sprint-core',
    role: 'Release Engineer',
    inputs: ['plan.md', 'review-report.md'],
    outputs: [],
    nextSkill: 'retro',
    auditActions: ['ship.started', 'ship.tests_bootstrapped', 'ship.pr_opened'],
    triggerPhrases: ['ship it', 'open pr', 'push this', 'deploy'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: true,
  },
  {
    name: 'retro',
    description:
      'Sprint retrospective pulled from audit log — real events, not guesses.',
    category: 'sprint-core',
    role: 'Eng Manager',
    inputs: [],
    outputs: ['retro.md'],
    auditActions: ['retro.started', 'retro.drafted'],
    triggerPhrases: ['retro', 'retrospective', 'how did we do'],
    usesGraph: false,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'learn',
    description:
      'Manage Magneto persistent memory. Review, search, prune per-project patterns.',
    category: 'sprint-core',
    role: 'Memory Manager',
    inputs: [],
    outputs: [],
    auditActions: ['learn.recorded', 'learn.pruned', 'learn.exported'],
    triggerPhrases: ['remember this', 'save this learning', 'what do you know'],
    usesGraph: false,
    usesMemory: true,
    usesLLM: false,
  },

  // ── Karpathy Primitives ─────────────────────────────────────────────────
  {
    name: 'careful',
    description:
      'Warn before destructive commands (rm -rf, DROP TABLE, force-push, reset --hard).',
    category: 'karpathy',
    role: 'Safety Guardrail',
    inputs: [],
    outputs: [],
    auditActions: ['careful.activated', 'careful.warned', 'careful.overridden'],
    triggerPhrases: ['be careful', 'safe mode', 'careful mode'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'freeze',
    description:
      'Restrict file edits to one directory. Prevents accidental drive-by changes.',
    category: 'karpathy',
    role: 'Edit Lock',
    inputs: [],
    outputs: [],
    auditActions: ['freeze.activated', 'freeze.blocked_write'],
    triggerPhrases: ['freeze', 'lock edits', 'scope to'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'guard',
    description: '/careful + /freeze combined. Maximum safety for production work.',
    category: 'karpathy',
    role: 'Full Safety',
    inputs: [],
    outputs: [],
    auditActions: ['guard.activated'],
    triggerPhrases: ['guard mode', 'max safety', 'production mode'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'unfreeze',
    description: 'Release the /freeze edit lock.',
    category: 'karpathy',
    role: 'Unlock',
    inputs: [],
    outputs: [],
    auditActions: ['unfreeze.activated'],
    triggerPhrases: ['unfreeze', 'unlock edits'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },

  // ── Review Family ───────────────────────────────────────────────────────
  {
    name: 'plan-ceo-review',
    description: 'Rethink the problem. 4 scope modes: Expansion, Selective, Hold, Reduction.',
    category: 'review-family',
    role: 'CEO / Founder',
    inputs: ['plan.md'],
    outputs: ['plan-reviews.md'],
    auditActions: ['plan-ceo-review.scored', 'plan-ceo-review.recommended'],
    triggerPhrases: ['ceo review', 'founder review'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'plan-eng-review',
    description:
      'Architecture + data flow + test matrix. Uses graph-derived call graphs.',
    category: 'review-family',
    role: 'Eng Manager',
    inputs: ['plan.md'],
    outputs: ['plan-reviews.md', 'test-plan.md'],
    auditActions: ['plan-eng-review.scored', 'plan-eng-review.test_matrix_drafted'],
    triggerPhrases: ['eng review', 'engineering review', 'architecture review'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'plan-design-review',
    description:
      'Rate design 0-10 per dimension, identify what a 10 looks like, fix the plan.',
    category: 'review-family',
    role: 'Senior Designer',
    inputs: ['plan.md'],
    outputs: ['plan-reviews.md'],
    auditActions: ['plan-design-review.scored', 'plan-design-review.polished'],
    triggerPhrases: ['design review', 'ux review'],
    usesGraph: false,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'autoplan',
    description: 'Run CEO→Eng→Design review automatically. Surfaces only taste decisions.',
    category: 'review-family',
    role: 'Review Pipeline',
    inputs: ['plan.md'],
    outputs: ['plan-reviews.md', 'test-plan.md'],
    auditActions: ['autoplan.started', 'autoplan.completed'],
    triggerPhrases: ['autoplan', 'full review', 'review everything'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },

  // ── Ops & Shipping ──────────────────────────────────────────────────────
  {
    name: 'qa',
    description:
      'Real browser automation: walks happy path, finds bugs, writes regression tests.',
    category: 'ops',
    role: 'QA Lead',
    inputs: ['test-plan.md'],
    outputs: ['qa-report.md'],
    auditActions: ['qa.started', 'qa.bug_found', 'qa.bug_fixed', 'qa.tests_generated'],
    triggerPhrases: ['qa', 'test the app', 'run qa'],
    usesGraph: false,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'qa-only',
    description: '/qa methodology, report-only. Pure bug report without code changes.',
    category: 'ops',
    role: 'QA Reporter',
    inputs: ['test-plan.md'],
    outputs: ['qa-report.md'],
    auditActions: ['qa-only.started', 'qa-only.bug_found'],
    triggerPhrases: ['qa only', 'bug report', 'test without fixing'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: true,
  },
  {
    name: 'land-and-deploy',
    description:
      'Merge PR, wait for CI + deploy, verify production health. One command "approved → verified".',
    category: 'ops',
    role: 'Release Engineer',
    inputs: [],
    outputs: [],
    auditActions: ['land-and-deploy.merged', 'land-and-deploy.deployed', 'land-and-deploy.verified'],
    triggerPhrases: ['land and deploy', 'merge and deploy', 'ship to prod'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'canary',
    description:
      'Post-deploy monitoring loop. Watches console errors, perf regressions, page failures.',
    category: 'ops',
    role: 'SRE',
    inputs: [],
    outputs: [],
    auditActions: ['canary.started', 'canary.anomaly_detected', 'canary.cleared'],
    triggerPhrases: ['canary', 'monitor', 'watch prod'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'benchmark',
    description:
      'Baseline page load, Core Web Vitals, resource sizes. Compare before/after.',
    category: 'ops',
    role: 'Performance Engineer',
    inputs: [],
    outputs: [],
    auditActions: ['benchmark.baseline', 'benchmark.compared'],
    triggerPhrases: ['benchmark', 'measure performance', 'web vitals'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },

  // ── Magneto Unique ──────────────────────────────────────────────────────
  {
    name: 'trace',
    description:
      'Requirement ↔ design ↔ code ↔ test link graph. Impact analysis + coverage.',
    category: 'magneto-unique',
    role: 'Traceability Engineer',
    inputs: [],
    outputs: ['trace.json'],
    auditActions: ['trace.link_added', 'trace.impact_queried', 'trace.coverage_reported'],
    triggerPhrases: ['trace', 'impact of', 'what does this affect'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: false,
  },
  {
    name: 'drift',
    description:
      'Detect spec-vs-code drift. Flags sections without implementation and vice versa.',
    category: 'magneto-unique',
    role: 'Drift Detector',
    inputs: [],
    outputs: [],
    auditActions: ['drift.scanned', 'drift.reported', 'drift.reconciled'],
    triggerPhrases: ['drift', 'check drift', 'spec vs code'],
    usesGraph: true,
    usesMemory: true,
    usesLLM: true,
  },
  {
    name: 'audit',
    description:
      'Read the append-only audit log. Show events, verify hash chain, replay sprint.',
    category: 'magneto-unique',
    role: 'Audit Log Reader',
    inputs: [],
    outputs: [],
    auditActions: ['audit.read', 'audit.verified'],
    triggerPhrases: ['audit log', 'show audit', 'verify audit'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: false,
  },
  {
    name: 'codex',
    description:
      'Cross-model second opinion. Run same diff through OpenAI + Anthropic + Ollama with convergence scoring.',
    category: 'magneto-unique',
    role: 'Cross-Model Reviewer',
    inputs: [],
    outputs: ['review-report.md'],
    auditActions: ['codex.started', 'codex.convergence_scored', 'codex.completed'],
    triggerPhrases: ['codex', 'second opinion', 'cross review'],
    usesGraph: false,
    usesMemory: false,
    usesLLM: true,
  },
] as const;

// ─── Registry API ─────────────────────────────────────────────────────────────

/** Get all skill manifests. */
export function listSkills(): readonly SkillManifest[] {
  return SKILL_MANIFESTS;
}

/** Get skill by name. Throws if not found. */
export function getSkill(name: string): SkillManifest {
  const skill = SKILL_MANIFESTS.find((s) => s.name === name);
  if (!skill) throw new Error(`Unknown skill: ${name}`);
  return skill;
}

/** Filter skills by category. */
export function skillsByCategory(category: SkillCategory): SkillManifest[] {
  return SKILL_MANIFESTS.filter((s) => s.category === category);
}

/** Check whether a skill exists. */
export function hasSkill(name: string): boolean {
  return SKILL_MANIFESTS.some((s) => s.name === name);
}

/** Resolve the on-disk location of a skill. */
export function resolveSkillLocation(name: string): SkillLocation {
  const skill = getSkill(name);
  const templatesDir = getTemplatesDir();
  const dir = path.join(templatesDir, 'magneto-skills', 'skills', skill.name);
  return {
    name: skill.name,
    dir,
    skillFile: path.join(dir, 'SKILL.md'),
    manifestFile: path.join(dir, 'manifest.json'),
  };
}

/** Read the SKILL.md content for a skill. Throws if missing. */
export function readSkillFile(name: string): string {
  const loc = resolveSkillLocation(name);
  if (!fileExists(loc.skillFile)) {
    throw new Error(
      `SKILL.md not found for "${name}" at ${loc.skillFile}. ` +
        `Run "npm run build" if you just added this skill.`
    );
  }
  return readText(loc.skillFile);
}

/** Check whether all skills have on-disk SKILL.md files. */
export function findMissingSkillFiles(): string[] {
  return SKILL_MANIFESTS.map((s) => s.name).filter((name) => {
    try {
      const loc = resolveSkillLocation(name);
      return !fileExists(loc.skillFile);
    } catch {
      return true;
    }
  });
}

/** Check whether supporting files exist in a skill dir. */
export function listSkillSupportingFiles(name: string): string[] {
  const loc = resolveSkillLocation(name);
  if (!fileExists(loc.dir)) return [];
  return fs
    .readdirSync(loc.dir)
    .filter((f) => f !== 'SKILL.md' && !f.startsWith('.'));
}
