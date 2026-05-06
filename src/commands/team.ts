/**
 * Team CLI Commands
 * Multi-agent orchestration commands for Magneto.
 */

import * as path from 'path';
import { logger } from '../utils/logger';
import { resolveProjectRoot, isMagnetoProject } from '../utils/paths';
import {
  createTeamManager,
  createAgentRuntime,
  smartModelSelection,
  checkBudgetWarnings,
} from '../core/agent-runtime';
import {
  AgentConfig,
  AgentType,
  CostTier,
  ExecutionMode,
  getSkill,
  BUILT_IN_SKILLS,
  AgentSkill,
} from '../core/agent-types';
import { detectLLMEnvironment, formatEnvironment } from '../core/llm-environment';
import { createTemplateManager } from '../core/agent-templates';

// ============================================================================
// Types
// ============================================================================

interface TeamInitOptions {
  workflow?: 'parallel' | 'sync' | 'hybrid';
  preset?: 'cost-optimized' | 'quality-optimized' | 'balanced';
  budget?: string;
  warnAt?: string;
}

interface TeamSpawnOptions {
  type?: AgentType;
  skill?: string;
  template?: string;
  name?: string;
  model?: string;
  costTier?: CostTier;
  mode?: ExecutionMode;
  parent?: string;
  target?: string;
  parallel?: boolean;
  background?: boolean;
}

// ============================================================================
// Command: team init
// ============================================================================

export async function teamInitCommand(
  taskDescription: string,
  options: TeamInitOptions
): Promise<void> {
  const projectRoot = resolveProjectRoot();

  if (!isMagnetoProject(projectRoot)) {
    logger.error('Not a Magneto AI project. Run "magneto init" first.');
    process.exit(1);
  }

  // Detect LLM environment
  const env = detectLLMEnvironment(projectRoot);
  logger.info(formatEnvironment(env));

  if (!env.supportsAgents) {
    logger.warn('Current LLM environment has limited agent support.');
    logger.info('Some features may be unavailable.');
  }

  // Determine workflow mode
  const workflow = options.workflow || 'hybrid';
  
  // Parse budget options
  const budget = options.budget ? parseFloat(options.budget) : undefined;
  const warnAt = options.warnAt ? parseFloat(options.warnAt) : 0.8;

  // Create team manager
  const manager = createTeamManager(projectRoot);

  // Create team
  const team = await manager.createTeam(
    taskDescription.slice(0, 50),
    taskDescription,
    workflow,
    {
      preset: options.preset,
      budget,
      warnAt,
    }
  );

  logger.success(`\nTeam initialized: ${team.id}`);
  logger.info(`  Workflow: ${workflow}`);
  if (budget) {
    logger.info(`  Budget: $${budget.toFixed(2)} (warn at ${(warnAt * 100).toFixed(0)}%)`);
  }
  logger.info(`  Output: .magneto/teams/${team.id}/`);
  logger.info(`\nNext steps:`);
  logger.info(`  magneto team spawn --team ${team.id} --type research --name "research-task"`);
  logger.info(`  magneto team spawn --team ${team.id} --skill security-audit --target "src/"`);
}

// ============================================================================
// Command: team spawn
// ============================================================================

export async function teamSpawnCommand(
  teamId: string,
  options: TeamSpawnOptions
): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const manager = createTeamManager(projectRoot);
  const runtime = createAgentRuntime(projectRoot);
  const env = detectLLMEnvironment(projectRoot);

  const team = manager.getTeam(teamId);
  if (!team) {
    logger.error(`Team ${teamId} not found`);
    process.exit(1);
  }

  // Determine agent configuration
  let config: AgentConfig;

  if (options.template) {
    // Spawn with template
    const templateManager = createTemplateManager(projectRoot);
    const template = templateManager.getTemplate(options.template);
    
    if (!template) {
      logger.error(`Template "${options.template}" not found`);
      logger.info(`Available templates: ${templateManager.getAllTemplates().map(t => t.templateId).join(', ')}`);
      process.exit(1);
    }
    
    config = templateManager.templateToConfig(template, {
      name: options.name,
      model: options.model,
      costTier: options.costTier,
      executionMode: options.mode,
      background: options.background,
    });
    
    logger.info(`Using template: ${options.template}`);
  } else if (options.skill) {
    // Spawn with skill
    config = createConfigFromSkill(options.skill, options);
  } else if (options.type) {
    // Spawn with type
    config = createConfigFromType(options.type, options);
  } else {
    logger.error('Must specify either --template, --type, or --skill');
    process.exit(1);
  }

  // Apply smart model selection if model not explicitly set
  if (!options.model && config.type) {
    const selection = smartModelSelection(
      config.type,
      config.description,
      options.costTier || 'medium',
      env
    );
    
    if (!config.model) {
      config.model = selection.model;
    }
    
    if (!options.mode && !options.parallel) {
      config.executionMode = selection.executionMode;
    }
    
    logger.info(selection.reasoning);
  }

  // Override with CLI options
  if (options.model) config.model = options.model;
  if (options.mode) config.executionMode = options.mode;
  if (options.background !== undefined) config.background = options.background;

  // Spawn agent
  const agent = await manager.spawnAgent(teamId, config, options.parent);

  logger.success(`\nSpawned agent: ${agent.id}`);
  logger.info(`  Name: ${config.name}`);
  logger.info(`  Type: ${config.type}`);
  logger.info(`  Model: ${agent.cost.model}`);
  logger.info(`  Mode: ${config.executionMode || 'sync'}`);
  if (options.parent) {
    logger.info(`  Parent: ${options.parent}`);
  }
  if (options.target) {
    logger.info(`  Target: ${options.target}`);
  }
  logger.info(`  WorkDir: ${agent.workDir}`);

  // Update runtime status
  runtime.updateAgentStatus(agent.id, 'running');

  // If parallel mode requested, note that actual parallel execution
  // requires the parent/lead to coordinate
  if (options.parallel || config.executionMode === 'parallel') {
    logger.info(`  Note: Agent configured for parallel execution`);
    logger.info(`  Parent agent should coordinate parallel tasks`);
  }
}

// ============================================================================
// Command: team status
// ============================================================================

export async function teamStatusCommand(teamId?: string): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const manager = createTeamManager(projectRoot);
  const runtime = createAgentRuntime(projectRoot);

  if (teamId) {
    // Show specific team status
    const team = manager.getTeam(teamId);
    if (!team) {
      logger.error(`Team ${teamId} not found`);
      process.exit(1);
    }

    const agents = runtime.getAgentsByTeam(teamId);
    const costReport = runtime.getCostReport(teamId);
    const warnings = checkBudgetWarnings(team, costReport);

    console.log(`\nTeam: ${team.name} (${team.id})`);
    console.log(`Status: ${team.status}`);
    console.log(`Workflow: ${team.workflow}`);
    console.log(`Created: ${new Date(team.createdAt).toLocaleString()}`);
    
    console.log(`\nAgents (${agents.length}):`);
    for (const agent of agents) {
      const status = agent.status === 'running' ? '●' : 
                    agent.status === 'completed' ? '✓' : 
                    agent.status === 'failed' ? '✗' : '○';
      console.log(`  ${status} ${agent.id} - ${agent.config.type} (${agent.status})`);
      if (agent.statusMessage) {
        console.log(`      ${agent.statusMessage}`);
      }
    }

    console.log(`\nTasks (${team.tasks.length}):`);
    for (const task of team.tasks) {
      const status = task.status === 'completed' ? '✓' : 
                    task.status === 'in-progress' ? '●' : '○';
      console.log(`  ${status} ${task.id} - ${task.type} (${task.status})`);
      console.log(`      ${task.description.slice(0, 50)}...`);
    }

    console.log(`\nCost Report:`);
    console.log(`  Total: $${costReport.totalCostUsd.toFixed(4)}`);
    console.log(`  Tokens: ${costReport.tokensIn.toLocaleString()} in / ${costReport.tokensOut.toLocaleString()} out`);
    
    if (warnings.length > 0) {
      console.log(`\n⚠️  Warnings:`);
      for (const warning of warnings) {
        console.log(`  ${warning}`);
      }
    }
  } else {
    // List all teams
    const teams = manager.getAllTeams();
    
    console.log(`\nTeams (${teams.length}):`);
    for (const team of teams) {
      const costReport = runtime.getCostReport(team.id);
      console.log(`  ${team.id}: ${team.name}`);
      console.log(`     Status: ${team.status} | Agents: ${team.agents.length} | Cost: $${costReport.totalCostUsd.toFixed(4)}`);
    }
  }
}

// ============================================================================
// Command: team templates
// ============================================================================

export async function teamTemplatesCommand(): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const templateManager = createTemplateManager(projectRoot);
  
  const templates = templateManager.getTemplateMetadata();
  
  if (templates.length === 0) {
    logger.info('No agent templates found.');
    logger.info('Create templates in .magneto/agent-templates/');
    return;
  }
  
  logger.info(`\n📋 Agent Templates (${templates.length}):`);
  logger.info(''.padEnd(80, '-'));
  
  for (const template of templates) {
    logger.info(`○ ${template.id}`);
    logger.info(`  Name: ${template.name}`);
    logger.info(`  Type: ${template.type}`);
    logger.info(`  Description: ${template.description}`);
    logger.info(`  File: ${template.filePath}`);
    logger.info(`  Modified: ${template.lastModified.toISOString()}`);
    logger.info('');
  }
  
  logger.info('\nUsage:');
  logger.info('  magneto team spawn --team <team-id> --template <template-id>');
}

// ============================================================================
// Command: team cost-report
// ============================================================================

export async function teamCostReportCommand(teamId: string): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const runtime = createAgentRuntime(projectRoot);
  const manager = createTeamManager(projectRoot);

  const team = manager.getTeam(teamId);
  if (!team) {
    logger.error(`Team ${teamId} not found`);
    process.exit(1);
  }

  const report = runtime.getCostReport(teamId);
  const warnings = checkBudgetWarnings(team, report);

  console.log(`\n💰 Cost Report for Team: ${team.name} (${teamId})`);
  console.log('=' .repeat(60));
  
  console.log(`\nSummary:`);
  console.log(`  Total Cost: $${report.totalCostUsd.toFixed(4)}`);
  if (team.budget) {
    const percent = (report.totalCostUsd / team.budget.maxUsd * 100).toFixed(1);
    console.log(`  Budget: $${report.totalCostUsd.toFixed(4)} / $${team.budget.maxUsd.toFixed(2)} (${percent}%)`);
  }
  console.log(`  Tokens: ${report.tokensIn.toLocaleString()} input / ${report.tokensOut.toLocaleString()} output`);
  
  console.log(`\nBy Agent:`);
  for (const [agentId, cost] of Object.entries(report.byAgent)) {
    console.log(`  ${agentId}:`);
    console.log(`    Model: ${cost.model}`);
    console.log(`    Cost: $${cost.costUsd.toFixed(4)}`);
    console.log(`    Tokens: ${cost.tokensIn.toLocaleString()} in / ${cost.tokensOut.toLocaleString()} out`);
  }
  
  console.log(`\nBy Model:`);
  for (const [model, cost] of Object.entries(report.byModel)) {
    console.log(`  ${model}: $${cost.costUsd.toFixed(4)} (${cost.tokensIn + cost.tokensOut} tokens)`);
  }
  
  if (warnings.length > 0) {
    console.log(`\n⚠️  Budget Warnings:`);
    for (const warning of warnings) {
      console.log(`  ${warning}`);
    }
  }
  
  // Cost optimization suggestions
  console.log(`\n💡 Cost Optimization Tips:`);
  
  const expensiveAgents = Object.entries(report.byAgent)
    .filter(([_, cost]) => cost.costUsd > 5)
    .sort((a, b) => b[1].costUsd - a[1].costUsd);
  
  if (expensiveAgents.length > 0) {
    console.log(`  High-cost agents detected. Consider:`);
    console.log(`    - Using cheaper models for research/review tasks`);
    console.log(`    - Caching research results for reuse`);
  }
  
  const modelCounts = Object.keys(report.byModel).length;
  if (modelCounts === 1 && 'claude-opus-4' in report.byModel) {
    console.log(`  Using only expensive model (claude-opus-4). Consider:`);
    console.log(`    - Using claude-haiku for research tasks`);
    console.log(`    - Using claude-sonnet for planning tasks`);
    console.log(`    - Reserving claude-opus for architecture decisions only`);
  }
  
  console.log('');
}

// ============================================================================
// Command: team list
// ============================================================================

export async function teamListCommand(): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const manager = createTeamManager(projectRoot);
  const runtime = createAgentRuntime(projectRoot);

  const teams = manager.getAllTeams();

  if (teams.length === 0) {
    logger.info('No teams found. Create one with: magneto team init "<task>"');
    return;
  }

  console.log(`\n📋 Teams (${teams.length}):`);
  console.log('-'.repeat(80));
  
  for (const team of teams) {
    const costReport = runtime.getCostReport(team.id);
    const status = team.status === 'running' ? '●' : 
                  team.status === 'completed' ? '✓' : '○';
    
    console.log(`${status} ${team.id}`);
    console.log(`  Name: ${team.name}`);
    console.log(`  Status: ${team.status} | Workflow: ${team.workflow}`);
    console.log(`  Agents: ${team.agents.length} | Tasks: ${team.tasks.length}`);
    console.log(`  Cost: $${costReport.totalCostUsd.toFixed(4)}${team.budget ? ` / $${team.budget.maxUsd.toFixed(2)}` : ''}`);
    console.log(`  Created: ${new Date(team.createdAt).toLocaleDateString()}`);
    console.log('');
  }
}

// ============================================================================
// Command: team skill list
// ============================================================================

export async function teamSkillListCommand(): Promise<void> {
  console.log(`\n🔧 Built-in Agent Skills (${BUILT_IN_SKILLS.length}):`);
  console.log('-'.repeat(80));
  
  for (const skill of BUILT_IN_SKILLS) {
    const costEmoji = skill.costTier === 'low' ? '💚' : 
                     skill.costTier === 'medium' ? '💛' : '❤️';
    const modeEmoji = skill.executionMode === 'parallel' ? '⚡' : '🔒';
    
    console.log(`${costEmoji} ${modeEmoji} ${skill.name}`);
    console.log(`   ${skill.description}`);
    console.log(`   Type: ${skill.category} | Cost: ${skill.costTier} | Mode: ${skill.executionMode}`);
    console.log(`   Focus: ${skill.focusAreas.slice(0, 3).join(', ')}${skill.focusAreas.length > 3 ? '...' : ''}`);
    console.log('');
  }
  
  console.log(`\nUsage:`);
  console.log(`  magneto team spawn --team <id> --skill <skill-name> --target <path>`);
  console.log('');
}

// ============================================================================
// Command: team messages
// ============================================================================

export async function teamMessagesCommand(
  teamId: string,
  options: { agent?: string }
): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const runtime = createAgentRuntime(projectRoot);

  const messages = runtime.getMessages(teamId, options.agent);

  if (messages.length === 0) {
    logger.info('No messages found');
    return;
  }

  console.log(`\n💬 Messages (${messages.length}):`);
  console.log('-'.repeat(80));
  
  for (const msg of messages) {
    const time = new Date(msg.timestamp).toLocaleTimeString();
    const icon = msg.type === 'broadcast' ? '📢' : 
                 msg.type === 'directive' ? '📋' :
                 msg.type === 'result' ? '✅' : '💬';
    
    console.log(`${icon} [${time}] ${msg.from} → ${msg.to}`);
    console.log(`   ${msg.content.slice(0, 100)}${msg.content.length > 100 ? '...' : ''}`);
    
    if (msg.result) {
      console.log(`   Result: ${msg.result.success ? 'Success' : 'Failed'}`);
      if (msg.result.artifacts?.length) {
        console.log(`   Artifacts: ${msg.result.artifacts.join(', ')}`);
      }
    }
    console.log('');
  }
}

// ============================================================================
// Command: team pause/resume
// ============================================================================

export async function teamPauseCommand(
  teamId: string,
  options: { agent?: string }
): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const runtime = createAgentRuntime(projectRoot);

  if (options.agent) {
    await runtime.pauseAgent(options.agent);
    logger.success(`Paused agent ${options.agent}`);
  } else {
    // Pause all agents in team
    const agents = runtime.getAgentsByTeam(teamId);
    for (const agent of agents) {
      if (agent.status === 'running') {
        await runtime.pauseAgent(agent.id);
      }
    }
    logger.success(`Paused all agents in team ${teamId}`);
  }
}

export async function teamResumeCommand(
  teamId: string,
  options: { agent?: string }
): Promise<void> {
  const projectRoot = resolveProjectRoot();
  const runtime = createAgentRuntime(projectRoot);

  if (options.agent) {
    await runtime.resumeAgent(options.agent);
    logger.success(`Resumed agent ${options.agent}`);
  } else {
    // Resume all agents in team
    const agents = runtime.getAgentsByTeam(teamId);
    for (const agent of agents) {
      if (agent.status === 'paused') {
        await runtime.resumeAgent(agent.id);
      }
    }
    logger.success(`Resumed all agents in team ${teamId}`);
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function createConfigFromSkill(skillName: string, options: TeamSpawnOptions): AgentConfig {
  const skill = getSkill(skillName);
  if (!skill) {
    logger.error(`Skill "${skillName}" not found. Run "magneto team skill list" to see available skills.`);
    process.exit(1);
  }

  return {
    name: options.name || `${skill.name}-agent`,
    description: skill.description,
    type: skill.category,
    model: options.model,
    costTier: options.costTier || skill.costTier,
    executionMode: options.mode || skill.executionMode,
    tools: skill.tools,
    skills: [skill.name],
    permissions: {
      acceptEdits: 'ask',
      canWriteFiles: skill.category !== 'reviewer',
      canExecuteCommands: skill.category === 'research' || skill.category === 'architect',
    },
    isolation: 'worktree',
    memory: 'project',
    background: options.background || skill.executionMode === 'parallel',
    maxTurns: 50,
    effort: 'medium',
    systemPrompt: skill.systemPrompt,
  };
}

function createConfigFromType(type: AgentType, options: TeamSpawnOptions): AgentConfig {
  const typeDescriptions: Record<AgentType, string> = {
    research: 'Explores codebase, APIs, and patterns to gather information',
    planner: 'Creates implementation plans and specifications',
    architect: 'Performs deep thinking on system design decisions',
    implementer: 'Implements code based on specifications',
    reviewer: 'Reviews code for quality, security, and performance',
    verifier: 'Verifies implementation meets requirements',
  };

  return {
    name: options.name || `${type}-agent`,
    description: typeDescriptions[type],
    type,
    model: options.model,
    costTier: options.costTier || 'medium',
    executionMode: options.mode,
    tools: ['Read', 'Glob', 'Grep', 'Bash'],
    permissions: {
      acceptEdits: type === 'implementer' ? 'auto' : 'ask',
      canWriteFiles: type === 'implementer',
      canExecuteCommands: true,
    },
    isolation: 'worktree',
    memory: 'project',
    background: options.background || false,
    maxTurns: 50,
    effort: type === 'architect' ? 'high' : 'medium',
    systemPrompt: getDefaultSystemPrompt(type),
  };
}

function getDefaultSystemPrompt(type: AgentType): string {
  const prompts: Record<AgentType, string> = {
    research: `You are a research agent. Your job is to explore the codebase and gather information.
Focus on finding patterns, understanding dependencies, and identifying relevant code sections.
Be thorough but concise in your findings.`,

    planner: `You are a planning agent. Your job is to create clear, actionable implementation plans.
Break down complex tasks into manageable steps. Consider edge cases and dependencies.
Provide specific file paths and code structure recommendations.`,

    architect: `You are an architecture agent. Your job is to make high-level system design decisions.
Think deeply about trade-offs, scalability, and maintainability.
Consider the broader context and future implications of design choices.`,

    implementer: `You are an implementation agent. Your job is to write clean, working code.
Follow existing patterns in the codebase. Write tests where appropriate.
Ensure code is well-documented and handles edge cases.`,

    reviewer: `You are a review agent. Your job is to critically examine code for issues.
Look for bugs, security vulnerabilities, performance problems, and maintainability issues.
Be thorough but constructive in your feedback.`,

    verifier: `You are a verification agent. Your job is to confirm implementations meet requirements.
Run tests, check acceptance criteria, and validate behavior.
Provide clear pass/fail assessments with evidence.`,
  };

  return prompts[type];
}
