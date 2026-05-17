/**
 * LLM Environment Detection System
 * Detects which LLM platform is being used (VS Code/Copilot, Cursor, Windsurf, Claude Code, etc.)
 * and adapts agent behavior accordingly.
 */

import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger';

export type LLMPlatform = 
  | 'vscode-copilot'
  | 'cursor'
  | 'windsurf'
  | 'claude-code'
  | 'token-optimizer'
  | 'manus'
  | 'generic-openai'
  | 'unknown';

export interface LLMEnvironment {
  platform: LLMPlatform;
  detectedAt: string;
  apiEndpoint?: string;
  apiKey?: string;
  supportsTools: string[];
  supportsAgents: boolean;
  supportsMCP: boolean;
  maxConcurrentAgents: number;
  defaultModel: string;
  availableModels: string[];
  agentConfigPath?: string;
  version?: string;
}

// Tool support by platform
const PLATFORM_TOOLS: Record<LLMPlatform, string[]> = {
  'vscode-copilot': ['Read', 'Edit', 'Bash', 'Glob', 'Grep', 'MCP'],
  'cursor': ['Read', 'Edit', 'Bash', 'Glob', 'Grep', 'MCP', 'Composer'],
  'windsurf': ['Read', 'Edit', 'Bash', 'Glob', 'Grep', 'Cascade'],
  'claude-code': ['Read', 'Edit', 'Bash', 'Glob', 'Grep', 'MCP', 'Subagent'],
  'token-optimizer': ['Optimize', 'Compress', 'Analyze', 'Dashboard'],
  'manus': ['Read', 'Edit', 'Bash', 'API'],
  'generic-openai': ['Read', 'Edit', 'Bash'],
  'unknown': ['Read', 'Edit'],
};

// Default models by platform
const PLATFORM_DEFAULT_MODELS: Record<LLMPlatform, string> = {
  'vscode-copilot': 'gpt-4',
  'cursor': 'claude-sonnet-4',
  'windsurf': 'claude-sonnet-4',
  'claude-code': 'claude-sonnet-4',
  'token-optimizer': 'token-optimizer-v5',
  'manus': 'claude-opus-4',
  'generic-openai': 'gpt-4',
  'unknown': 'gpt-3.5-turbo',
};

// Agent support by platform
const PLATFORM_AGENT_SUPPORT: Record<LLMPlatform, boolean> = {
  'vscode-copilot': true,
  'cursor': true,
  'windsurf': true,
  'claude-code': true,
  'token-optimizer': true,
  'manus': false,
  'generic-openai': false,
  'unknown': false,
};

// MCP support by platform
const PLATFORM_MCP_SUPPORT: Record<LLMPlatform, boolean> = {
  'vscode-copilot': true,
  'cursor': true,
  'windsurf': false,
  'claude-code': true,
  'token-optimizer': false,
  'manus': false,
  'generic-openai': false,
  'unknown': false,
};

// Max concurrent agents by platform
const PLATFORM_MAX_AGENTS: Record<LLMPlatform, number> = {
  'vscode-copilot': 10,
  'cursor': 5,
  'windsurf': 3,
  'claude-code': 20,
  'token-optimizer': 1,
  'manus': 1,
  'generic-openai': 5,
  'unknown': 1,
};

// Agent config paths by platform
const PLATFORM_CONFIG_PATHS: Record<LLMPlatform, string | undefined> = {
  'vscode-copilot': '.github/copilot/agents',
  'cursor': '.cursor/agents',
  'windsurf': '.windsurf/agents.md',
  'claude-code': '.claude/agents',
  'token-optimizer': undefined,
  'manus': undefined,
  'generic-openai': undefined,
  'unknown': undefined,
};

/**
 * Detect the LLM environment based on various signals
 */
export function detectLLMEnvironment(projectRoot: string = process.cwd()): LLMEnvironment {
  const checks = [
    { check: () => detectVSCodeCopilot(projectRoot), name: 'VS Code Copilot' },
    { check: () => detectCursor(projectRoot), name: 'Cursor' },
    { check: () => detectWindsurf(projectRoot), name: 'Windsurf' },
    { check: () => detectClaudeCode(projectRoot), name: 'Claude Code' },
    { check: () => detectTokenOptimizer(), name: 'Token-Optimizer' },
    { check: () => detectManus(), name: 'Manus' },
    { check: () => detectGenericOpenAI(), name: 'Generic OpenAI' },
  ];

  for (const { check, name } of checks) {
    const result = check();
    if (result) {
      logger.debug(`Detected LLM environment: ${name}`);
      return result;
    }
  }

  logger.warn('Could not detect LLM environment, falling back to generic');
  return createEnvironment('unknown');
}

/**
 * Detect VS Code with GitHub Copilot
 */
function detectVSCodeCopilot(projectRoot: string): LLMEnvironment | null {
  // Check for VS Code settings
  const vscodeDir = path.join(projectRoot, '.vscode');
  const hasVSCode = fs.existsSync(vscodeDir);
  
  // Check for Copilot-specific files
  const copilotAgentsDir = path.join(projectRoot, '.github', 'copilot', 'agents');
  const hasCopilotAgents = fs.existsSync(copilotAgentsDir);
  
  // Check environment variables
  const hasCopilotToken = process.env.GITHUB_COPILOT_TOKEN || 
                          process.env.GITHUB_TOKEN;
  
  // Check for MCP config (indicates Copilot agent support)
  const mcpConfigPath = path.join(projectRoot, '.vscode', 'mcp.json');
  const hasMCP = fs.existsSync(mcpConfigPath);

  if (hasCopilotAgents || hasCopilotToken || (hasVSCode && hasMCP)) {
    return createEnvironment('vscode-copilot', {
      apiKey: process.env.GITHUB_COPILOT_TOKEN || process.env.GITHUB_TOKEN,
      agentConfigPath: copilotAgentsDir,
    });
  }

  return null;
}

/**
 * Detect Cursor IDE
 */
function detectCursor(projectRoot: string): LLMEnvironment | null {
  // Check for Cursor-specific files
  const cursorDir = path.join(projectRoot, '.cursor');
  const cursorMCP = path.join(cursorDir, 'mcp.json');
  const cursorRules = path.join(cursorDir, 'rules');
  
  // Check environment
  const isCursor = process.env.CURSOR === 'true' || 
                   process.env.CURSOR_VERSION !== undefined;

  if (fs.existsSync(cursorDir) || isCursor) {
    return createEnvironment('cursor', {
      agentConfigPath: path.join(cursorDir, 'agents'),
      version: process.env.CURSOR_VERSION,
    });
  }

  return null;
}

/**
 * Detect Windsurf (Codeium)
 */
function detectWindsurf(projectRoot: string): LLMEnvironment | null {
  // Check for Windsurf-specific files
  const windsurfDir = path.join(projectRoot, '.windsurf');
  const agentsMd = path.join(windsurfDir, 'agents.md');
  
  // Check environment
  const isWindsurf = process.env.WINDSURF === 'true' || 
                     process.env.CODEIUM_API_KEY !== undefined;

  if (fs.existsSync(agentsMd) || fs.existsSync(windsurfDir) || isWindsurf) {
    return createEnvironment('windsurf', {
      apiKey: process.env.CODEIUM_API_KEY,
      agentConfigPath: agentsMd,
    });
  }

  return null;
}

/**
 * Detect Claude Code CLI
 */
function detectClaudeCode(projectRoot: string): LLMEnvironment | null {
  // Check for Claude Code-specific files
  const claudeDir = path.join(projectRoot, '.claude');
  const agentsDir = path.join(claudeDir, 'agents');
  const claudeMD = path.join(projectRoot, 'CLAUDE.md');
  
  // Check environment
  const isClaudeCode = process.env.CLAUDE_CODE === 'true' ||
                       process.env.ANTHROPIC_API_KEY !== undefined;

  if (fs.existsSync(agentsDir) || fs.existsSync(claudeMD) || isClaudeCode) {
    return createEnvironment('claude-code', {
      apiKey: process.env.ANTHROPIC_API_KEY,
      agentConfigPath: agentsDir,
    });
  }

  return null;
}

/**
 * Detect Manus AI
 */
function detectManus(): LLMEnvironment | null {
  // Check for Manus-specific environment
  const isManus = process.env.MANUS_API_KEY !== undefined ||
                  process.env.MANUS === 'true';

  if (isManus) {
    return createEnvironment('manus', {
      apiKey: process.env.MANUS_API_KEY,
    });
  }

  return null;
}

/**
 * Detect Token-Optimizer
 */
function detectTokenOptimizer(): LLMEnvironment | null {
  const { execSync } = require('child_process');
  
  try {
    // Check if token-optimizer is installed
    execSync('which token-optimizer', { stdio: 'ignore' });
    return createEnvironment('token-optimizer');
  } catch {
    try {
      // Check for Python script
      execSync('which measure.py', { stdio: 'ignore' });
      return createEnvironment('token-optimizer');
    } catch {
      return null;
    }
  }
}

/**
 * Detect generic OpenAI setup
 */
function detectGenericOpenAI(): LLMEnvironment | null {
  const hasOpenAI = process.env.OPENAI_API_KEY !== undefined;

  if (hasOpenAI) {
    return createEnvironment('generic-openai', {
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  return null;
}

/**
 * Create environment configuration for a platform
 */
function createEnvironment(
  platform: LLMPlatform,
  overrides: Partial<LLMEnvironment> = {}
): LLMEnvironment {
  return {
    platform,
    detectedAt: new Date().toISOString(),
    supportsTools: PLATFORM_TOOLS[platform],
    supportsAgents: PLATFORM_AGENT_SUPPORT[platform],
    supportsMCP: PLATFORM_MCP_SUPPORT[platform],
    maxConcurrentAgents: PLATFORM_MAX_AGENTS[platform],
    defaultModel: PLATFORM_DEFAULT_MODELS[platform],
    availableModels: getAvailableModels(platform),
    agentConfigPath: PLATFORM_CONFIG_PATHS[platform],
    ...overrides,
  };
}

/**
 * Get available models for a platform
 */
function getAvailableModels(platform: LLMPlatform): string[] {
  const models: Record<LLMPlatform, string[]> = {
    'vscode-copilot': ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    'cursor': ['claude-opus-4', 'claude-sonnet-4', 'claude-haiku', 'gpt-4', 'gpt-3.5-turbo'],
    'windsurf': ['claude-opus-4', 'claude-sonnet-4', 'claude-haiku'],
    'claude-code': ['claude-opus-4', 'claude-sonnet-4', 'claude-haiku', 'claude-opus-4-7'],
    'token-optimizer': ['token-optimizer-v5'],
    'manus': ['claude-opus-4', 'claude-sonnet-4'],
    'generic-openai': ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo', 'gpt-4o'],
    'unknown': ['gpt-3.5-turbo'],
  };

  return models[platform];
}

/**
 * Check if current environment supports a specific tool
 */
export function supportsTool(env: LLMEnvironment, tool: string): boolean {
  return env.supportsTools.includes(tool);
}

/**
 * Check if current environment supports agent spawning
 */
export function supportsAgents(env: LLMEnvironment): boolean {
  return env.supportsAgents;
}

/**
 * Get recommended max agents for current environment
 */
export function getRecommendedMaxAgents(env: LLMEnvironment): number {
  return env.maxConcurrentAgents;
}

/**
 * Get agent config directory for current environment
 */
export function getAgentConfigPath(env: LLMEnvironment, projectRoot: string): string | undefined {
  if (env.agentConfigPath) {
    return path.join(projectRoot, env.agentConfigPath);
  }
  return undefined;
}

/**
 * Format environment info for display
 */
export function formatEnvironment(env: LLMEnvironment): string {
  return `
LLM Environment Detected:
  Platform: ${env.platform}
  Default Model: ${env.defaultModel}
  Supports Agents: ${env.supportsAgents ? '✓' : '✗'}
  Supports MCP: ${env.supportsMCP ? '✓' : '✗'}
  Max Concurrent Agents: ${env.maxConcurrentAgents}
  Available Tools: ${env.supportsTools.join(', ')}
  ${env.agentConfigPath ? `Agent Config: ${env.agentConfigPath}` : ''}
  `.trim();
}
