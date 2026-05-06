/**
 * Advanced Agent Features
 * Phase 5: Worktree isolation, caching, checkpoints, and optimization
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import { logger } from '../utils/logger';
import { ensureDir, writeJson, readJson } from '../utils/fs';
import { AgentProcess, AgentTeam, AgentConfig } from './agent-types';
import { magnetoPath } from '../utils/paths';

// ============================================================================
// Worktree Isolation
// ============================================================================

export interface WorktreeConfig {
  enabled: boolean;
  baseBranch: string;
  autoCleanup: boolean;
}

export class WorktreeManager {
  private projectRoot: string;
  private worktrees: Map<string, string> = new Map();
  
  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
  }
  
  /**
   * Create an isolated git worktree for an agent
   */
  async createWorktree(agentId: string, teamId: string): Promise<string> {
    const worktreePath = magnetoPath(this.projectRoot, 'teams', teamId, 'worktrees', agentId);
    
    try {
      // Check if git repo
      execSync('git rev-parse --git-dir', { cwd: this.projectRoot, stdio: 'pipe' });
      
      // Create worktree
      const branchName = `agent-${agentId}`;
      
      try {
        execSync(`git worktree add -b ${branchName} ${worktreePath} HEAD`, {
          cwd: this.projectRoot,
          stdio: 'pipe',
        });
      } catch {
        // Branch might exist, try without -b
        execSync(`git worktree add ${worktreePath} ${branchName}`, {
          cwd: this.projectRoot,
          stdio: 'pipe',
        });
      }
      
      this.worktrees.set(agentId, worktreePath);
      logger.info(`Created worktree for agent ${agentId}: ${worktreePath}`);
      
      return worktreePath;
    } catch (err) {
      logger.warn(`Failed to create git worktree, using directory isolation: ${err}`);
      
      // Fallback: just create an isolated directory
      ensureDir(worktreePath);
      
      // Copy project files (shallow copy)
      this.shallowCopyProject(worktreePath);
      
      this.worktrees.set(agentId, worktreePath);
      return worktreePath;
    }
  }
  
  /**
   * Remove a worktree
   */
  async removeWorktree(agentId: string): Promise<void> {
    const worktreePath = this.worktrees.get(agentId);
    if (!worktreePath) return;
    
    try {
      // Try git worktree remove first
      execSync(`git worktree remove ${worktreePath} --force`, {
        cwd: this.projectRoot,
        stdio: 'pipe',
      });
    } catch {
      // Fallback: manual cleanup
      try {
        fs.rmSync(worktreePath, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
    }
    
    this.worktrees.delete(agentId);
    logger.info(`Removed worktree for agent ${agentId}`);
  }
  
  /**
   * Get worktree path for an agent
   */
  getWorktree(agentId: string): string | undefined {
    return this.worktrees.get(agentId);
  }
  
  /**
   * Shallow copy of project for directory-based isolation
   */
  private shallowCopyProject(targetDir: string): void {
    // Copy only source files, not node_modules, .git, etc.
    const ignore = ['node_modules', '.git', '.magneto', 'dist', 'build'];
    
    const copyRecursive = (src: string, dest: string) => {
      ensureDir(dest);
      
      const entries = fs.readdirSync(src, { withFileTypes: true });
      
      for (const entry of entries) {
        if (ignore.includes(entry.name)) continue;
        
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);
        
        if (entry.isDirectory()) {
          copyRecursive(srcPath, destPath);
        } else {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    };
    
    copyRecursive(this.projectRoot, targetDir);
  }
}

// ============================================================================
// Research Result Caching
// ============================================================================

export interface CacheEntry {
  key: string;
  data: unknown;
  timestamp: string;
  ttl: number;  // Time to live in milliseconds
  cost: number;  // Original cost in USD
  tags: string[];
}

export class ResearchCache {
  private cacheDir: string;
  private memory: Map<string, CacheEntry> = new Map();
  
  constructor(projectRoot: string) {
    this.cacheDir = magnetoPath(projectRoot, 'cache', 'research');
    ensureDir(this.cacheDir);
    this.loadFromDisk();
  }
  
  /**
   * Generate cache key from query
   */
  generateKey(query: string, context?: string): string {
    const normalized = `${query}:${context || ''}`.toLowerCase().trim();
    return `research-${Buffer.from(normalized).toString('base64').slice(0, 16)}`;
  }
  
  /**
   * Get cached result
   */
  get(key: string): CacheEntry | undefined {
    const entry = this.memory.get(key);
    
    if (!entry) return undefined;
    
    // Check TTL
    const age = Date.now() - new Date(entry.timestamp).getTime();
    if (age > entry.ttl) {
      this.memory.delete(key);
      return undefined;
    }
    
    logger.debug(`Cache hit: ${key} (saved $${entry.cost.toFixed(4)})`);
    return entry;
  }
  
  /**
   * Store result in cache
   */
  set(key: string, data: unknown, cost: number, options: {
    ttl?: number;
    tags?: string[];
  } = {}): void {
    const entry: CacheEntry = {
      key,
      data,
      timestamp: new Date().toISOString(),
      ttl: options.ttl || 7 * 24 * 60 * 60 * 1000,  // 7 days default
      cost,
      tags: options.tags || [],
    };
    
    this.memory.set(key, entry);
    this.saveToDisk();
    
    logger.debug(`Cached: ${key} (cost: $${cost.toFixed(4)})`);
  }
  
  /**
   * Get cache statistics
   */
  getStats(): {
    totalEntries: number;
    totalSaved: number;
    byTag: Record<string, number>;
  } {
    const byTag: Record<string, number> = {};
    let totalSaved = 0;
    
    for (const entry of this.memory.values()) {
      totalSaved += entry.cost;
      for (const tag of entry.tags) {
        byTag[tag] = (byTag[tag] || 0) + 1;
      }
    }
    
    return {
      totalEntries: this.memory.size,
      totalSaved,
      byTag,
    };
  }
  
  /**
   * Clear expired entries
   */
  cleanup(): void {
    const now = Date.now();
    let removed = 0;
    
    for (const [key, entry] of this.memory) {
      const age = now - new Date(entry.timestamp).getTime();
      if (age > entry.ttl) {
        this.memory.delete(key);
        removed++;
      }
    }
    
    if (removed > 0) {
      logger.debug(`Cache cleanup: removed ${removed} expired entries`);
      this.saveToDisk();
    }
  }
  
  private loadFromDisk(): void {
    try {
      const cacheFile = path.join(this.cacheDir, 'cache.json');
      if (fs.existsSync(cacheFile)) {
        const data = readJson<CacheEntry[]>(cacheFile);
        if (Array.isArray(data)) {
          for (const entry of data) {
            this.memory.set(entry.key, entry);
          }
        }
      }
    } catch {
      // Ignore load errors
    }
  }
  
  private saveToDisk(): void {
    try {
      const cacheFile = path.join(this.cacheDir, 'cache.json');
      writeJson(cacheFile, Array.from(this.memory.values()));
    } catch {
      // Ignore save errors
    }
  }
}

// ============================================================================
// Checkpoint System
// ============================================================================

export interface Checkpoint {
  id: string;
  agentId: string;
  teamId: string;
  timestamp: string;
  state: {
    status: string;
    context: Record<string, unknown>;
    artifacts: string[];
  };
  cost: number;
  parentCheckpoint?: string;
}

export class CheckpointManager {
  private checkpointsDir: string;
  private checkpoints: Map<string, Checkpoint> = new Map();
  
  constructor(projectRoot: string) {
    this.checkpointsDir = magnetoPath(projectRoot, 'checkpoints');
    ensureDir(this.checkpointsDir);
  }
  
  /**
   * Create a checkpoint for an agent
   */
  async createCheckpoint(
    agent: AgentProcess,
    context: Record<string, unknown> = {}
  ): Promise<Checkpoint> {
    const checkpointId = `chk-${Date.now().toString(36)}`;
    
    const checkpoint: Checkpoint = {
      id: checkpointId,
      agentId: agent.id,
      teamId: agent.teamId,
      timestamp: new Date().toISOString(),
      state: {
        status: agent.status,
        context,
        artifacts: agent.artifacts,
      },
      cost: agent.cost.costUsd,
    };
    
    this.checkpoints.set(checkpointId, checkpoint);
    
    // Save to disk
    const checkpointPath = path.join(this.checkpointsDir, `${checkpointId}.json`);
    writeJson(checkpointPath, checkpoint);
    
    logger.debug(`Created checkpoint ${checkpointId} for agent ${agent.id}`);
    
    return checkpoint;
  }
  
  /**
   * Restore from checkpoint
   */
  async restoreCheckpoint(checkpointId: string): Promise<Checkpoint | undefined> {
    const checkpoint = this.checkpoints.get(checkpointId);
    if (!checkpoint) {
      // Try to load from disk
      const checkpointPath = path.join(this.checkpointsDir, `${checkpointId}.json`);
      if (fs.existsSync(checkpointPath)) {
        return readJson<Checkpoint>(checkpointPath);
      }
      return undefined;
    }
    return checkpoint;
  }
  
  /**
   * Get checkpoints for an agent
   */
  getAgentCheckpoints(agentId: string): Checkpoint[] {
    return Array.from(this.checkpoints.values())
      .filter(c => c.agentId === agentId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }
  
  /**
   * Resume agent from checkpoint (in practice, this would respawn with context)
   */
  async resumeFromCheckpoint(checkpointId: string): Promise<boolean> {
    const checkpoint = await this.restoreCheckpoint(checkpointId);
    if (!checkpoint) return false;
    
    logger.info(`Resuming from checkpoint ${checkpointId}`);
    logger.info(`  Agent: ${checkpoint.agentId}`);
    logger.info(`  State: ${checkpoint.state.status}`);
    logger.info(`  Cost at checkpoint: $${checkpoint.cost.toFixed(4)}`);
    
    // In practice, this would respawn the agent with the saved context
    return true;
  }
}

// ============================================================================
// Cost Optimization
// ============================================================================

export interface CostOptimization {
  strategy: 'cache-first' | 'tiered-models' | 'parallel-batch';
  savingsEstimate: number;
}

export class CostOptimizer {
  private cache: ResearchCache;
  
  constructor(projectRoot: string) {
    this.cache = new ResearchCache(projectRoot);
  }
  
  /**
   * Check if research can be satisfied from cache
   */
  checkCache(query: string, context?: string): {
    hit: boolean;
    saved: number;
    data?: unknown;
  } {
    const key = this.cache.generateKey(query, context);
    const entry = this.cache.get(key);
    
    if (entry) {
      return {
        hit: true,
        saved: entry.cost,
        data: entry.data,
      };
    }
    
    return { hit: false, saved: 0 };
  }
  
  /**
   * Store research result in cache
   */
  cacheResult(query: string, data: unknown, cost: number, context?: string): void {
    const key = this.cache.generateKey(query, context);
    this.cache.set(key, data, cost, { tags: ['research'] });
  }
  
  /**
   * Recommend model based on task complexity
   */
  recommendModel(
    task: string,
    estimatedComplexity: 'low' | 'medium' | 'high'
  ): { model: string; reason: string } {
    const cacheCheck = this.checkCache(task);
    
    if (cacheCheck.hit) {
      return {
        model: 'cache-hit',
        reason: `Result cached, saving $${cacheCheck.saved.toFixed(4)}`,
      };
    }
    
    switch (estimatedComplexity) {
      case 'low':
        return {
          model: 'claude-haiku',
          reason: 'Low complexity task, using cheapest model',
        };
      case 'medium':
        return {
          model: 'claude-sonnet-4',
          reason: 'Medium complexity, balanced cost/quality',
        };
      case 'high':
        return {
          model: 'claude-opus-4',
          reason: 'High complexity, needs best model',
        };
    }
  }
  
  /**
   * Get cache statistics
   */
  getCacheStats(): ReturnType<ResearchCache['getStats']> {
    return this.cache.getStats();
  }
}

// ============================================================================
// Agent Hooks
// ============================================================================

export interface HookContext {
  agent: AgentProcess;
  teamId: string;
  checkpoint?: Checkpoint;
}

export type HookType = 'onStart' | 'onComplete' | 'onError';

export class HookManager {
  private hooks: Map<HookType, ((context: HookContext) => Promise<void>)[]> = new Map();
  
  registerHook(type: HookType, handler: (context: HookContext) => Promise<void>): void {
    if (!this.hooks.has(type)) {
      this.hooks.set(type, []);
    }
    this.hooks.get(type)!.push(handler);
  }
  
  async executeHooks(type: HookType, context: HookContext): Promise<void> {
    const handlers = this.hooks.get(type) || [];
    
    for (const handler of handlers) {
      try {
        await handler(context);
      } catch (err) {
        logger.error(`Hook ${type} failed: ${err}`);
      }
    }
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createWorktreeManager(projectRoot: string): WorktreeManager {
  return new WorktreeManager(projectRoot);
}

export function createResearchCache(projectRoot: string): ResearchCache {
  return new ResearchCache(projectRoot);
}

export function createCheckpointManager(projectRoot: string): CheckpointManager {
  return new CheckpointManager(projectRoot);
}

export function createCostOptimizer(projectRoot: string): CostOptimizer {
  return new CostOptimizer(projectRoot);
}

export function createHookManager(): HookManager {
  return new HookManager();
}
