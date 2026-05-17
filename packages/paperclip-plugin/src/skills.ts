// @ts-nocheck
/**
 * Magneto skills registry for Paperclip integration.
 * Defines all 24 power skills with their CLI mappings.
 */

import { MagnetoSkill } from './types.js';

export const MAGNETO_SKILLS: MagnetoSkill[] = [
  // Phase 1: Core reasoning
  {
    id: 'magneto.think',
    name: 'Structured Thinking',
    description: 'Break down complex problems into structured reasoning steps',
    command: 'think',
    args: [
      { name: 'prompt', type: 'string', description: 'The problem or question to think through', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID for artifact storage' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.plan',
    name: 'Strategic Planning',
    description: 'Create implementation plans with dependencies and milestones',
    command: 'plan',
    args: [
      { name: 'prompt', type: 'string', description: 'What to plan', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
      { name: 'estimate', type: 'boolean', description: 'Include effort estimates', default: false },
    ],
    needsSprint: true,
    producesReport: true,
  },

  // Phase 2: Core primitives
  {
    id: 'magneto.trace',
    name: 'Trace Coverage',
    description: 'Analyze requirement-to-code trace coverage',
    command: 'trace',
    args: [
      { name: 'coverage', type: 'boolean', description: 'Show coverage report', default: true },
      { name: 'add', type: 'string', description: 'Add trace link (req-id:file:line)' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.drift',
    name: 'Drift Detection',
    description: 'Detect spec-to-code drift in design documents',
    command: 'drift',
    args: [
      { name: 'spec', type: 'string', description: 'Path to design.md spec file', required: true },
      { name: 'code', type: 'string', description: 'Path to code directory', default: 'src/' },
      { name: 'output', type: 'string', description: 'Output report path' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.qa',
    name: 'QA Browser Runner',
    description: 'Run Playwright-based QA tests and capture results',
    command: 'qa',
    args: [
      { name: 'url', type: 'string', description: 'URL to test', required: true },
      { name: 'spec', type: 'string', description: 'Path to test spec (JS/TS)' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },

  // Phase 3: Cross-model
  {
    id: 'magneto.codex.review',
    name: 'Cross-Model Code Review',
    description: 'Multi-LLM code review with convergence scoring',
    command: 'codex',
    subcommand: 'review',
    args: [
      { name: 'diff', type: 'string', description: 'Git diff file to review' },
      { name: 'code', type: 'string', description: 'Code file to review' },
      { name: 'prompt', type: 'string', description: 'Review question' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.codex.challenge',
    name: 'Cross-Model Challenge',
    description: 'Challenge implementation with multi-model adversarial review',
    command: 'codex',
    subcommand: 'challenge',
    args: [
      { name: 'diff', type: 'string', description: 'Git diff to challenge' },
      { name: 'code', type: 'string', description: 'Code to challenge' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.codex.consult',
    name: 'Cross-Model Consult',
    description: 'Consult multiple models for architectural decisions',
    command: 'codex',
    subcommand: 'consult',
    args: [
      { name: 'prompt', type: 'string', description: 'Question to consult on', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },

  // Phase 4: Safety
  {
    id: 'magneto.careful',
    name: 'Careful Mode',
    description: 'Warn before destructive commands',
    command: 'careful',
    args: [
      { name: 'off', type: 'boolean', description: 'Disable careful mode', default: false },
    ],
  },
  {
    id: 'magneto.freeze',
    name: 'Freeze Scope',
    description: 'Lock edits to specific paths only',
    command: 'freeze',
    args: [
      { name: 'paths', type: 'string', description: 'Paths to freeze (space-separated)', required: true },
    ],
  },
  {
    id: 'magneto.unfreeze',
    name: 'Unfreeze',
    description: 'Release the freeze scope lock',
    command: 'unfreeze',
    args: [],
  },

  // Phase 5: Advanced skills
  {
    id: 'magneto.review',
    name: 'Graph-Aware Review',
    description: 'Code review grounded in trace graph and patterns',
    command: 'review',
    args: [
      { name: 'diff', type: 'string', description: 'Git diff file to review' },
      { name: 'base', type: 'string', description: 'Base ref for diff', default: 'HEAD' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
      { name: 'noCodex', type: 'boolean', description: 'Skip cross-model review', default: false },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.investigate',
    name: 'Root-Cause Debug',
    description: 'Debug with auto-freeze and hypothesis tracking',
    command: 'investigate',
    args: [
      { name: 'error', type: 'string', description: 'Error message or stack trace' },
      { name: 'file', type: 'string', description: 'Primary file to investigate' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
      { name: 'noFreeze', type: 'boolean', description: 'Skip auto-freeze', default: false },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.ship',
    name: 'Release Engineer',
    description: 'Sync, test, and prepare release with trace links',
    command: 'ship',
    args: [
      { name: 'draft', type: 'boolean', description: 'Create draft PR', default: false },
      { name: 'skipTests', type: 'boolean', description: 'Skip running tests', default: false },
      { name: 'skipSync', type: 'boolean', description: 'Skip syncing with main', default: false },
      { name: 'skipTrace', type: 'boolean', description: 'Skip writing trace links', default: false },
      { name: 'base', type: 'string', description: 'Base branch', default: 'main' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
  },
  {
    id: 'magneto.retro',
    name: 'Sprint Retrospective',
    description: 'Generate retrospective from audit log data',
    command: 'retro',
    args: [
      { name: 'sprint', type: 'string', description: 'Analyze specific sprint' },
      { name: 'week', type: 'boolean', description: 'Analyze last 7 days', default: false },
      { name: 'project', type: 'boolean', description: 'Analyze entire project', default: false },
      { name: 'output', type: 'string', description: 'Output file path' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.audit',
    name: 'Audit Log',
    description: 'Read and verify tamper-evident audit log',
    command: 'audit',
    args: [
      { name: 'tail', type: 'number', description: 'Show last N events', default: 20 },
      { name: 'sprint', type: 'string', description: 'Filter by sprint' },
      { name: 'skill', type: 'string', description: 'Filter by skill' },
      { name: 'since', type: 'string', description: 'Time filter (e.g., 1h)' },
      { name: 'verify', type: 'boolean', description: 'Verify hash chain', default: false },
    ],
  },
  {
    id: 'magneto.learn',
    name: 'Memory Management',
    description: 'Manage persistent patterns, decisions, and bugs',
    command: 'learn',
    args: [
      { name: 'list', type: 'boolean', description: 'List learnings', default: false },
      { name: 'search', type: 'string', description: 'Search query' },
      { name: 'save', type: 'string', description: 'Save a learning' },
      { name: 'tags', type: 'string', description: 'Tags for saved learning (comma-separated)', default: 'pattern' },
      { name: 'prune', type: 'boolean', description: 'Prune old learnings', default: false },
      { name: 'olderThan', type: 'number', description: 'Prune older than N days' },
      { name: 'export', type: 'string', description: 'Export to JSON file' },
      { name: 'import', type: 'string', description: 'Import from JSON file' },
    ],
  },
  {
    id: 'magneto.guard',
    name: 'Full Safety Guard',
    description: 'Activate both careful mode and freeze scope',
    command: 'guard',
    args: [
      { name: 'paths', type: 'string', description: 'Paths to guard (space-separated)', required: true },
      { name: 'off', type: 'boolean', description: 'Deactivate guard', default: false },
    ],
  },

  // Plan review gates
  {
    id: 'magneto.plan-ceo-review',
    name: 'CEO Review Gate',
    description: 'Business readiness review for plans',
    command: 'plan-ceo-review',
    args: [
      { name: 'plan', type: 'string', description: 'Path to plan markdown' },
      { name: 'sprint', type: 'string', description: 'Sprint ID (reads plan.md)' },
      { name: 'strict', type: 'boolean', description: 'Exit 1 if checks fail', default: false },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.plan-design-review',
    name: 'Design Review Gate',
    description: 'Architecture readiness review for designs',
    command: 'plan-design-review',
    args: [
      { name: 'plan', type: 'string', description: 'Path to design markdown' },
      { name: 'sprint', type: 'string', description: 'Sprint ID (reads design.md)' },
      { name: 'strict', type: 'boolean', description: 'Exit 1 if checks fail', default: false },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.plan-eng-review',
    name: 'Engineering Review Gate',
    description: 'Implementation readiness review',
    command: 'plan-eng-review',
    args: [
      { name: 'plan', type: 'string', description: 'Path to plan markdown' },
      { name: 'sprint', type: 'string', description: 'Sprint ID (reads plan.md)' },
      { name: 'strict', type: 'boolean', description: 'Exit 1 if checks fail', default: false },
    ],
    producesReport: true,
  },

  // Additional skills
  {
    id: 'magneto.autoplan',
    name: 'Auto-Plan',
    description: 'Generate plan from task description automatically',
    command: 'autoplan',
    args: [
      { name: 'task', type: 'string', description: 'Task description', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.benchmark',
    name: 'Benchmark',
    description: 'Run performance benchmarks and track results',
    command: 'benchmark',
    args: [
      { name: 'command', type: 'string', description: 'Benchmark command to run', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
    producesReport: true,
  },
  {
    id: 'magneto.canary',
    name: 'Canary Deploy',
    description: 'Manage canary deployments and traffic splitting',
    command: 'canary',
    args: [
      { name: 'action', type: 'enum', enum: ['start', 'promote', 'rollback'], description: 'Canary action', required: true },
      { name: 'percent', type: 'number', description: 'Traffic percentage for start' },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
  },
  {
    id: 'magneto.land-and-deploy',
    name: 'Land & Deploy',
    description: 'Complete landing and deployment automation',
    command: 'land-and-deploy',
    args: [
      { name: 'pr', type: 'number', description: 'PR number to land', required: true },
      { name: 'sprint', type: 'string', description: 'Sprint ID' },
    ],
  },
] as (MagnetoSkill & { subcommand?: string })[];

export function getSkillById(id: string): MagnetoSkill | undefined {
  return MAGNETO_SKILLS.find((s) => s.id === id);
}

export function getSkillsByCategory(): Record<string, MagnetoSkill[]> {
  return {
    'Core Reasoning': MAGNETO_SKILLS.filter((s) => ['magneto.think', 'magneto.plan'].includes(s.id)),
    'Traceability': MAGNETO_SKILLS.filter((s) => ['magneto.trace', 'magneto.drift', 'magneto.qa'].includes(s.id)),
    'Cross-Model': MAGNETO_SKILLS.filter((s) => s.id.startsWith('magneto.codex.')),
    'Safety': MAGNETO_SKILLS.filter((s) => ['magneto.careful', 'magneto.freeze', 'magneto.unfreeze', 'magneto.guard'].includes(s.id)),
    'Advanced': MAGNETO_SKILLS.filter((s) => ['magneto.review', 'magneto.investigate', 'magneto.ship', 'magneto.retro', 'magneto.audit', 'magneto.learn'].includes(s.id)),
    'Review Gates': MAGNETO_SKILLS.filter((s) => s.id.startsWith('magneto.plan-')),
    'Operations': MAGNETO_SKILLS.filter((s) => ['magneto.autoplan', 'magneto.benchmark', 'magneto.canary', 'magneto.land-and-deploy'].includes(s.id)),
  };
}
