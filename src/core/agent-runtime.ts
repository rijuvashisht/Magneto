/**
 * Agent Runtime System
 * Manages agent processes, cost tracking, and execution lifecycle.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { logger } from '../utils/logger';
import { ensureDir, writeJson, readJson } from '../utils/fs';
import { magnetoPath } from '../utils/paths';
import {
  AgentConfig,
  AgentProcess,
  AgentStatus,
  AgentTeam,
  Task,
  AgentMessage,
  CostTracker,
  AgentType,
  ExecutionMode,
  CostTier,
  getDefaultModel,
  getDefaultExecutionMode,
  getModelConfig,
  calculateCost,
} from './agent-types';
import { LLMEnvironment, detectLLMEnvironment } from './llm-environment';

// ============================================================================
// Agent Runtime
// ============================================================================

export interface AgentRuntime {
  // Process management
  spawnAgent(config: AgentConfig, teamId: string, parentId?: string): Promise<AgentProcess>;
  killAgent(agentId: string): Promise<void>;
  pauseAgent(agentId: string): Promise<void>;
  resumeAgent(agentId: string): Promise<void>;
  
  // Status
  getAgent(agentId: string): AgentProcess | undefined;
  getAgentsByTeam(teamId: string): AgentProcess[];
  updateAgentStatus(agentId: string, status: AgentStatus, message?: string): void;
  
  // Cost tracking
  trackCost(agentId: string, tokensIn: number, tokensOut: number): void;
  getCostReport(teamId: string): CostTracker;
  
  // Messaging
  sendMessage(from: string, to: string, content: string, type?: string): Promise<void>;
  broadcast(from: string, content: string): Promise<void>;
  getMessages(teamId: string, agentId?: string): AgentMessage[];
}

// ============================================================================
// File-Based Agent Runtime Implementation
// ============================================================================

class FileBasedAgentRuntime implements AgentRuntime {
  private projectRoot: string;
  private agents: Map<string, AgentProcess> = new Map();
  private env: LLMEnvironment;
  
  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.env = detectLLMEnvironment(projectRoot);
    this.loadAgents();
  }
  
  private loadAgents(): void {
    const workDir = magnetoPath(this.projectRoot, 'teams');
    try {
      const teamDirs = fs.readdirSync(workDir, { withFileTypes: true });
      
      for (const teamDir of teamDirs) {
        if (!teamDir.isDirectory()) continue;
        
        const agentWorkDir = path.join(workDir, teamDir.name, 'work');
        if (!fs.existsSync(agentWorkDir)) continue;
        
        try {
          const agentDirs = fs.readdirSync(agentWorkDir, { withFileTypes: true });
          
          for (const agentDir of agentDirs) {
            if (!agentDir.isDirectory()) continue;
            
            const agentFile = path.join(agentWorkDir, agentDir.name, 'agent.json');
            if (fs.existsSync(agentFile)) {
              try {
                const agent = JSON.parse(fs.readFileSync(agentFile, 'utf-8'));
                this.agents.set(agent.id, agent);
              } catch {
                // Skip corrupted agent files
              }
            }
          }
        } catch {
          // Skip if can't read agent work dir
        }
      }
    } catch {
      // Teams directory doesn't exist yet
    }
  }
  
  // -------------------------------------------------------------------------
  // Process Management
  // -------------------------------------------------------------------------
  
  async spawnAgent(
    config: AgentConfig,
    teamId: string,
    parentId?: string
  ): Promise<AgentProcess> {
    const agentId = `agent-${generateId()}`;
    const workDir = this.getAgentWorkDir(teamId, agentId);
    
    // Resolve model
    const model = config.model || getDefaultModel(config.type, config.costTier || 'medium');
    
    // Create agent process record
    const agent: AgentProcess = {
      id: agentId,
      parentId,
      teamId,
      config,
      status: 'pending',
      workDir,
      env: this.env,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        model,
      },
      artifacts: [],
    };
    
    // Ensure work directory exists
    ensureDir(workDir);
    
    // Save agent state
    await this.saveAgentState(agent);
    
    // Store in memory
    this.agents.set(agentId, agent);
    
    logger.info(`Spawned agent ${agentId} (${config.type}): ${config.name}`);
    logger.debug(`  Model: ${model}`);
    logger.debug(`  WorkDir: ${workDir}`);
    logger.debug(`  Parent: ${parentId || 'none'}`);
    
    return agent;
  }
  
  async killAgent(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      logger.warn(`Agent ${agentId} not found`);
      return;
    }
    
    agent.status = 'cancelled';
    agent.endTime = new Date();
    
    await this.saveAgentState(agent);
    logger.info(`Killed agent ${agentId}`);
  }
  
  async pauseAgent(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      logger.warn(`Agent ${agentId} not found`);
      return;
    }
    
    if (agent.status === 'running') {
      agent.status = 'paused';
      await this.saveAgentState(agent);
      logger.info(`Paused agent ${agentId}`);
    }
  }
  
  async resumeAgent(agentId: string): Promise<void> {
    const agent = this.agents.get(agentId);
    if (!agent) {
      logger.warn(`Agent ${agentId} not found`);
      return;
    }
    
    if (agent.status === 'paused') {
      agent.status = 'running';
      await this.saveAgentState(agent);
      logger.info(`Resumed agent ${agentId}`);
    }
  }
  
  // -------------------------------------------------------------------------
  // Status & Retrieval
  // -------------------------------------------------------------------------
  
  getAgent(agentId: string): AgentProcess | undefined {
    return this.agents.get(agentId);
  }
  
  getAgentsByTeam(teamId: string): AgentProcess[] {
    return Array.from(this.agents.values()).filter(a => a.teamId === teamId);
  }
  
  updateAgentStatus(agentId: string, status: AgentStatus, message?: string): void {
    const agent = this.agents.get(agentId);
    if (!agent) {
      logger.warn(`Agent ${agentId} not found`);
      return;
    }
    
    agent.status = status;
    if (message) {
      agent.statusMessage = message;
    }
    
    if (status === 'running' && !agent.startTime) {
      agent.startTime = new Date();
    }
    
    if (status === 'completed' || status === 'failed' || status === 'cancelled') {
      agent.endTime = new Date();
    }
    
    this.saveAgentState(agent).catch(err => {
      logger.error(`Failed to save agent state: ${err}`);
    });
    
    logger.debug(`Agent ${agentId} status: ${status}${message ? ` - ${message}` : ''}`);
  }
  
  // -------------------------------------------------------------------------
  // Cost Tracking
  // -------------------------------------------------------------------------
  
  trackCost(agentId: string, tokensIn: number, tokensOut: number): void {
    const agent = this.agents.get(agentId);
    if (!agent) return;
    
    const additionalCost = calculateCost(agent.cost.model, tokensIn, tokensOut);
    
    agent.cost.tokensIn += tokensIn;
    agent.cost.tokensOut += tokensOut;
    agent.cost.costUsd += additionalCost;
    
    logger.debug(`Agent ${agentId} cost: +${formatCost(additionalCost)} (total: ${formatCost(agent.cost.costUsd)})`);
  }
  
  getCostReport(teamId: string): CostTracker {
    const agents = this.getAgentsByTeam(teamId);
    
    const report: CostTracker = {
      teamId,
      totalCostUsd: 0,
      tokensIn: 0,
      tokensOut: 0,
      byAgent: {},
      byModel: {},
      warnings: [],
    };
    
    for (const agent of agents) {
      report.totalCostUsd += agent.cost.costUsd;
      report.tokensIn += agent.cost.tokensIn;
      report.tokensOut += agent.cost.tokensOut;
      
      report.byAgent[agent.id] = {
        costUsd: agent.cost.costUsd,
        tokensIn: agent.cost.tokensIn,
        tokensOut: agent.cost.tokensOut,
        model: agent.cost.model,
      };
      
      if (!report.byModel[agent.cost.model]) {
        report.byModel[agent.cost.model] = {
          costUsd: 0,
          tokensIn: 0,
          tokensOut: 0,
        };
      }
      
      report.byModel[agent.cost.model].costUsd += agent.cost.costUsd;
      report.byModel[agent.cost.model].tokensIn += agent.cost.tokensIn;
      report.byModel[agent.cost.model].tokensOut += agent.cost.tokensOut;
    }
    
    return report;
  }
  
  // -------------------------------------------------------------------------
  // Messaging
  // -------------------------------------------------------------------------
  
  async sendMessage(
    from: string,
    to: string,
    content: string,
    type: string = 'directive'
  ): Promise<void> {
    const agent = this.agents.get(from);
    if (!agent) {
      throw new Error(`Agent ${from} not found`);
    }
    
    const message: AgentMessage = {
      id: `msg-${generateId()}`,
      teamId: agent.teamId,
      from,
      to,
      type: type as any,
      content,
      timestamp: new Date().toISOString(),
      priority: 'medium',
    };
    
    await this.saveMessage(message);
    logger.debug(`Message ${message.id}: ${from} -> ${to}`);
  }
  
  async broadcast(from: string, content: string): Promise<void> {
    const agent = this.agents.get(from);
    if (!agent) {
      throw new Error(`Agent ${from} not found`);
    }
    
    const message: AgentMessage = {
      id: `msg-${generateId()}`,
      teamId: agent.teamId,
      from,
      to: 'broadcast',
      type: 'broadcast',
      content,
      timestamp: new Date().toISOString(),
      priority: 'medium',
    };
    
    await this.saveMessage(message);
    logger.debug(`Broadcast ${message.id}: ${from} -> all`);
  }
  
  getMessages(teamId: string, agentId?: string): AgentMessage[] {
    const messagesDir = this.getMessagesDir(teamId);
    if (!fs.existsSync(messagesDir)) return [];
    
    const files = fs.readdirSync(messagesDir).filter(f => f.endsWith('.json'));
    
    return files
      .map(f => {
        try {
          return readJson<AgentMessage>(path.join(messagesDir, f));
        } catch {
          return null;
        }
      })
      .filter((m): m is AgentMessage => m !== null)
      .filter(m => !agentId || m.from === agentId || m.to === agentId || m.to === 'broadcast')
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }
  
  // -------------------------------------------------------------------------
  // Persistence
  // -------------------------------------------------------------------------
  
  private async saveAgentState(agent: AgentProcess): Promise<void> {
    const filePath = path.join(
      this.getAgentWorkDir(agent.teamId, agent.id),
      'agent.json'
    );
    ensureDir(path.dirname(filePath));
    try {
      fs.writeFileSync(filePath, JSON.stringify(agent, null, 2));
    } catch (err) {
      logger.error(`Failed to save agent state: ${err}`);
    }
  }
  
  private async saveMessage(message: AgentMessage): Promise<void> {
    const filePath = path.join(
      this.getMessagesDir(message.teamId),
      `${message.id}.json`
    );
    ensureDir(path.dirname(filePath));
    await writeJson(filePath, message);
  }
  
  // -------------------------------------------------------------------------
  // Paths
  // -------------------------------------------------------------------------
  
  private getAgentsDir(teamId: string): string {
    return magnetoPath(this.projectRoot, 'teams', teamId, 'work');
  }
  
  private getMessagesDir(teamId: string): string {
    return magnetoPath(this.projectRoot, 'teams', teamId, 'messages');
  }
  
  private getAgentWorkDir(teamId: string, agentId: string): string {
    return magnetoPath(this.projectRoot, 'teams', teamId, 'work', agentId);
  }
}

// ============================================================================
// Team Management
// ============================================================================

export class TeamManager {
  private projectRoot: string;
  private runtime: AgentRuntime;
  private teams: Map<string, AgentTeam> = new Map();
  
  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.runtime = createAgentRuntime(projectRoot);
    this.loadTeams();
  }
  
  private loadTeams(): void {
    const teamsDir = magnetoPath(this.projectRoot, 'teams');
    try {
      const entries = fs.readdirSync(teamsDir, { withFileTypes: true });
      
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        
        const teamFile = path.join(teamsDir, entry.name, 'team.json');
        if (fs.existsSync(teamFile)) {
          try {
            const team = JSON.parse(fs.readFileSync(teamFile, 'utf-8'));
            this.teams.set(team.id, team);
          } catch {
            // Skip corrupted team files
          }
        }
      }
    } catch {
      // Teams directory doesn't exist yet
    }
  }
  
  async createTeam(
    name: string,
    description: string,
    workflow: ExecutionMode | 'hybrid' = 'hybrid',
    options: {
      preset?: 'cost-optimized' | 'quality-optimized' | 'balanced';
      budget?: number;
      warnAt?: number;
    } = {}
  ): Promise<AgentTeam> {
    const teamId = `team-${generateId()}`;
    
    const team: AgentTeam = {
      id: teamId,
      name,
      description,
      status: 'initializing',
      workflow: workflow as any,
      preset: options.preset,
      budget: options.budget ? {
        maxUsd: options.budget,
        warnAt: options.warnAt || 0.8,
        currentUsd: 0,
      } : undefined,
      leadAgentId: '',  // Will be set when lead is spawned
      agents: [],
      tasks: [],
      createdAt: new Date().toISOString(),
      outputDir: magnetoPath(this.projectRoot, 'teams', teamId, 'outputs'),
      artifacts: [],
    };
    
    ensureDir(team.outputDir);
    await this.saveTeam(team);
    
    this.teams.set(teamId, team);
    
    logger.success(`Created team ${teamId}: ${name}`);
    
    return team;
  }
  
  async spawnAgent(
    teamId: string,
    config: AgentConfig,
    parentId?: string
  ): Promise<AgentProcess> {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team ${teamId} not found`);
    }
    
    const agent = await this.runtime.spawnAgent(config, teamId, parentId);
    
    team.agents.push(agent.id);
    if (!team.leadAgentId && config.type === 'research') {
      team.leadAgentId = agent.id;
    }
    
    await this.saveTeam(team);
    
    return agent;
  }
  
  async createTask(
    teamId: string,
    type: AgentType,
    description: string,
    options: {
      target?: string;
      priority?: 'low' | 'medium' | 'high' | 'critical';
      parentId?: string;
      acceptanceCriteria?: string[];
    } = {}
  ): Promise<Task> {
    const team = this.teams.get(teamId);
    if (!team) {
      throw new Error(`Team ${teamId} not found`);
    }
    
    const task: Task = {
      id: `task-${generateId()}`,
      teamId,
      parentId: options.parentId,
      type,
      description,
      acceptanceCriteria: options.acceptanceCriteria || [],
      status: 'pending',
      createdAt: new Date().toISOString(),
      priority: options.priority || 'medium',
      target: options.target,
      artifacts: [],
    };
    
    team.tasks.push(task);
    await this.saveTeam(team);
    
    logger.info(`Created task ${task.id}: ${description.slice(0, 50)}...`);
    
    return task;
  }
  
  getTeam(teamId: string): AgentTeam | undefined {
    return this.teams.get(teamId);
  }
  
  getAllTeams(): AgentTeam[] {
    return Array.from(this.teams.values());
  }
  
  getCostReport(teamId: string): CostTracker {
    return this.runtime.getCostReport(teamId);
  }
  
  private async saveTeam(team: AgentTeam): Promise<void> {
    const filePath = path.join(
      magnetoPath(this.projectRoot, 'teams'),
      team.id,
      'team.json'
    );
    ensureDir(path.dirname(filePath));
    await writeJson(filePath, team);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createAgentRuntime(projectRoot: string): AgentRuntime {
  return new FileBasedAgentRuntime(projectRoot);
}

export function createTeamManager(projectRoot: string): TeamManager {
  return new TeamManager(projectRoot);
}

// ============================================================================
// Smart Model Selection
// ============================================================================

export interface SmartModelSelection {
  model: string;
  executionMode: ExecutionMode;
  estimatedCost: number;
  reasoning: string;
}

export function smartModelSelection(
  agentType: AgentType,
  task: string,
  costBudget: CostTier = 'medium',
  env: LLMEnvironment
): SmartModelSelection {
  const model = getDefaultModel(agentType, costBudget);
  const executionMode = getDefaultExecutionMode(agentType);
  const modelConfig = getModelConfig(model);
  
  // Estimate cost (rough: assume 4k input, 2k output for typical task)
  const estimatedTokensIn = 4000;
  const estimatedTokensOut = 2000;
  const estimatedCost = modelConfig 
    ? calculateCost(model, estimatedTokensIn, estimatedTokensOut)
    : 0.50;
  
  const reasoning = `Selected ${model} for ${agentType} task based on cost tier ${costBudget}. ` +
    `Execution mode: ${executionMode} (optimal for ${agentType}). ` +
    `Estimated cost: ${formatCost(estimatedCost)}.`;
  
  return {
    model,
    executionMode,
    estimatedCost,
    reasoning,
  };
}

// ============================================================================
// Budget Warnings
// ============================================================================

export function checkBudgetWarnings(team: AgentTeam, costReport: CostTracker): string[] {
  const warnings: string[] = [];
  
  if (!team.budget) return warnings;
  
  const ratio = costReport.totalCostUsd / team.budget.maxUsd;
  
  if (ratio >= 1.0) {
    warnings.push(`BUDGET EXCEEDED: $${costReport.totalCostUsd.toFixed(2)} / $${team.budget.maxUsd.toFixed(2)}`);
  } else if (ratio >= team.budget.warnAt) {
    warnings.push(`BUDGET WARNING: ${(ratio * 100).toFixed(0)}% of budget used ($${costReport.totalCostUsd.toFixed(2)} / $${team.budget.maxUsd.toFixed(2)})`);
  }
  
  // High-cost model warnings
  const expensiveModels = Object.entries(costReport.byModel)
    .filter(([model, cost]) => {
      const config = getModelConfig(model);
      return config && config.costPer1MInput > 10 && cost.costUsd > 5;
    });
  
  for (const [model, cost] of expensiveModels) {
    warnings.push(`High cost from ${model}: ${formatCost(cost.costUsd)}`);
  }
  
  return warnings;
}

// ============================================================================
// Helper Functions
// ============================================================================

function generateId(): string {
  return crypto.randomBytes(4).toString('hex');
}

function formatCost(costUsd: number): string {
  return `$${costUsd.toFixed(4)}`;
}
