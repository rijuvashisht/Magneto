/**
 * LLM Platform Adapters
 * Adapts Magneto agents to different LLM platforms (Copilot, Claude, Windsurf, etc.)
 */

import { AgentConfig, AgentProcess } from './agent-types';
import { LLMEnvironment, LLMPlatform } from './llm-environment';

export interface AgentAdapter {
  platform: LLMPlatform;
  
  // Check if adapter is available
  isAvailable(): Promise<boolean>;
  
  // Spawn an agent on this platform
  spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess>;
  
  // Send a message to an agent
  sendMessage(agentId: string, message: string): Promise<void>;
  
  // Get agent status
  getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'>;
  
  // Kill an agent
  killAgent(agentId: string): Promise<void>;
}

// ============================================================================
// GitHub Copilot Adapter (MCP Protocol)
// ============================================================================

export class CopilotAdapter implements AgentAdapter {
  platform: LLMPlatform = 'vscode-copilot';
  private mcpEndpoint?: string;
  
  async isAvailable(): Promise<boolean> {
    return !!process.env.GITHUB_COPILOT_TOKEN || 
           !!process.env.GITHUB_TOKEN;
  }
  
  async spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess> {
    // Copilot uses MCP protocol for agent spawning
    // In practice, this would call the MCP agent spawn endpoint
    
    const agentId = `copilot-agent-${Date.now()}`;
    
    return {
      id: agentId,
      teamId,
      config,
      status: 'running',
      workDir: process.cwd(),
      env: { platform: this.platform } as LLMEnvironment,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        model: config.model || 'gpt-4',
      },
      artifacts: [],
    };
  }
  
  async sendMessage(agentId: string, message: string): Promise<void> {
    // Send message via MCP protocol
    console.log(`[Copilot:${agentId}] ${message}`);
  }
  
  async getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'> {
    return 'running';
  }
  
  async killAgent(agentId: string): Promise<void> {
    console.log(`[Copilot] Killed agent ${agentId}`);
  }
}

// ============================================================================
// Claude Code Adapter (Native Sub-agents)
// ============================================================================

export class ClaudeCodeAdapter implements AgentAdapter {
  platform: LLMPlatform = 'claude-code';
  
  async isAvailable(): Promise<boolean> {
    return !!process.env.ANTHROPIC_API_KEY ||
           !!process.env.CLAUDE_CODE;
  }
  
  async spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess> {
    // Claude Code uses native sub-agent support
    // Spawn via Claude CLI or API
    
    const agentId = `claude-agent-${Date.now()}`;
    
    return {
      id: agentId,
      teamId,
      config,
      status: 'running',
      workDir: process.cwd(),
      env: { platform: this.platform } as LLMEnvironment,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        model: config.model || 'claude-sonnet-4',
      },
      artifacts: [],
    };
  }
  
  async sendMessage(agentId: string, message: string): Promise<void> {
    // Send via Claude Code message protocol
    console.log(`[Claude:${agentId}] ${message}`);
  }
  
  async getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'> {
    return 'running';
  }
  
  async killAgent(agentId: string): Promise<void> {
    console.log(`[Claude] Killed agent ${agentId}`);
  }
}

// ============================================================================
// Windsurf Adapter (AGENTS.md)
// ============================================================================

export class WindsurfAdapter implements AgentAdapter {
  platform: LLMPlatform = 'windsurf';
  
  async isAvailable(): Promise<boolean> {
    return !!process.env.WINDSURF_API_KEY ||
           !!process.env.CODEIUM_API_KEY;
  }
  
  async spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess> {
    // Windsurf uses AGENTS.md configuration
    // Write agent config to .windsurf/agents.md
    
    const agentId = `windsurf-agent-${Date.now()}`;
    
    // In practice, would write to .windsurf/agents.md
    // and trigger Windsurf to spawn the agent
    
    return {
      id: agentId,
      teamId,
      config,
      status: 'running',
      workDir: process.cwd(),
      env: { platform: this.platform } as LLMEnvironment,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        model: config.model || 'claude-sonnet-4',
      },
      artifacts: [],
    };
  }
  
  async sendMessage(agentId: string, message: string): Promise<void> {
    console.log(`[Windsurf:${agentId}] ${message}`);
  }
  
  async getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'> {
    return 'running';
  }
  
  async killAgent(agentId: string): Promise<void> {
    console.log(`[Windsurf] Killed agent ${agentId}`);
  }
}

// ============================================================================
// Generic OpenAI Adapter
// ============================================================================

export class GenericOpenAIAdapter implements AgentAdapter {
  platform: LLMPlatform = 'generic-openai';
  private apiKey?: string;
  
  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY;
  }
  
  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }
  
  async spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess> {
    // Generic adapter spawns a process that calls OpenAI API directly
    // No native agent support, so we simulate with direct API calls
    
    const agentId = `openai-agent-${Date.now()}`;
    
    return {
      id: agentId,
      teamId,
      config,
      status: 'running',
      workDir: process.cwd(),
      env: { platform: this.platform } as LLMEnvironment,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        model: config.model || 'gpt-4',
      },
      artifacts: [],
    };
  }
  
  async sendMessage(agentId: string, message: string): Promise<void> {
    console.log(`[OpenAI:${agentId}] ${message}`);
  }
  
  async getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'> {
    return 'running';
  }
  
  async killAgent(agentId: string): Promise<void> {
    console.log(`[OpenAI] Killed agent ${agentId}`);
  }
}

// ============================================================================
// Token-Optimizer Adapter (External Process)
// ============================================================================

export class TokenOptimizerAdapter implements AgentAdapter {
  platform: LLMPlatform = 'token-optimizer';
  private tokenOptimizerPath?: string;
  
  constructor() {
    // Detect Token-Optimizer installation
    this.tokenOptimizerPath = this.detectTokenOptimizer();
  }
  
  async isAvailable(): Promise<boolean> {
    return !!this.tokenOptimizerPath;
  }
  
  async spawnAgent(config: AgentConfig, teamId: string): Promise<AgentProcess> {
    if (!this.tokenOptimizerPath) {
      throw new Error('Token-Optimizer not found. Install from https://github.com/alexgreensh/token-optimizer');
    }
    
    const agentId = `token-optimizer-${Date.now()}`;
    
    // Token-Optimizer runs as external process - no context tokens consumed
    return {
      id: agentId,
      teamId,
      config,
      status: 'running',
      workDir: process.cwd(),
      env: { platform: this.platform } as LLMEnvironment,
      spawnTime: new Date(),
      cost: {
        tokensIn: 0,  // Zero context consumption
        tokensOut: 0,
        costUsd: 0,
        model: 'token-optimizer-v5',
      },
      artifacts: [],
    };
  }
  
  async sendMessage(agentId: string, message: string): Promise<void> {
    if (!this.tokenOptimizerPath) return;
    
    // Execute Token-Optimizer command externally
    const { exec } = require('child_process');
    const command = `${this.tokenOptimizerPath} ${message}`;
    
    exec(command, (error: any, stdout: string, stderr: string) => {
      if (error) {
        console.error(`[Token-Optimizer:${agentId}] Error: ${error.message}`);
        return;
      }
      if (stderr) {
        console.error(`[Token-Optimizer:${agentId}] Stderr: ${stderr}`);
        return;
      }
      console.log(`[Token-Optimizer:${agentId}] ${stdout}`);
    });
  }
  
  async getStatus(agentId: string): Promise<'running' | 'completed' | 'failed' | 'unknown'> {
    // Token-Optimizer commands are typically short-lived
    return 'completed';
  }
  
  async killAgent(agentId: string): Promise<void> {
    console.log(`[Token-Optimizer] Killed agent ${agentId}`);
  }
  
  private detectTokenOptimizer(): string | undefined {
    const { execSync } = require('child_process');
    try {
      // Check if token-optimizer is in PATH
      execSync('which token-optimizer', { stdio: 'ignore' });
      return 'token-optimizer';
    } catch {
      try {
        // Check for Python script
        execSync('which measure.py', { stdio: 'ignore' });
        return 'python measure.py';
      } catch {
        return undefined;
      }
    }
  }
}

// ============================================================================
// Adapter Factory
// ============================================================================

export async function getAdapterForEnvironment(
  env: LLMEnvironment
): Promise<AgentAdapter | null> {
  switch (env.platform) {
    case 'vscode-copilot':
      const copilot = new CopilotAdapter();
      if (await copilot.isAvailable()) return copilot;
      break;
      
    case 'claude-code':
      const claude = new ClaudeCodeAdapter();
      if (await claude.isAvailable()) return claude;
      break;
      
    case 'windsurf':
      const windsurf = new WindsurfAdapter();
      if (await windsurf.isAvailable()) return windsurf;
      break;
      
    case 'token-optimizer':
      const tokenOptimizer = new TokenOptimizerAdapter();
      if (await tokenOptimizer.isAvailable()) return tokenOptimizer;
      break;
      
    case 'generic-openai':
    default:
      const openai = new GenericOpenAIAdapter();
      if (await openai.isAvailable()) return openai;
      break;
  }
  
  return null;
}

// ============================================================================
// Adapter Registry
// ============================================================================

export const ADAPTERS: Record<LLMPlatform, new () => AgentAdapter> = {
  'vscode-copilot': CopilotAdapter,
  'claude-code': ClaudeCodeAdapter,
  'windsurf': WindsurfAdapter,
  'token-optimizer': TokenOptimizerAdapter,
  'manus': GenericOpenAIAdapter,  // Manus uses OpenAI-compatible API
  'generic-openai': GenericOpenAIAdapter,
  'unknown': GenericOpenAIAdapter,
  'cursor': ClaudeCodeAdapter,  // Cursor uses Claude
};
