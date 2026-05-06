/**
 * Agent Types and Configuration System
 * Defines core types for agents, skills, tasks, and execution modes.
 */

import { LLMEnvironment } from './llm-environment';

// ============================================================================
// Agent Types
// ============================================================================

export type AgentType = 
  | 'research'      // Explores codebase, APIs, patterns
  | 'planner'       // Creates implementation plans
  | 'architect'     // Deep thinking on system design
  | 'implementer'   // Writes code (future)
  | 'reviewer'      // Reviews code (security, perf, etc.)
  | 'verifier';     // Verifies implementation meets requirements

export type ExecutionMode = 'parallel' | 'sync';

export type CostTier = 'low' | 'medium' | 'high';

export type AgentStatus = 
  | 'pending' 
  | 'running' 
  | 'paused' 
  | 'completed' 
  | 'failed'
  | 'cancelled';

// ============================================================================
// Model Configuration
// ============================================================================

export interface ModelConfig {
  name: string;
  provider: 'anthropic' | 'openai' | 'copilot' | 'generic';
  costPer1MInput: number;  // USD
  costPer1MOutput: number; // USD
  contextWindow: number;
  speed: 'fast' | 'medium' | 'slow';
  quality: 'basic' | 'good' | 'excellent';
}

// Default model configurations
export const DEFAULT_MODELS: Record<string, ModelConfig> = {
  'claude-haiku': {
    name: 'claude-haiku',
    provider: 'anthropic',
    costPer1MInput: 0.25,
    costPer1MOutput: 1.25,
    contextWindow: 200000,
    speed: 'fast',
    quality: 'basic',
  },
  'claude-sonnet-4': {
    name: 'claude-sonnet-4',
    provider: 'anthropic',
    costPer1MInput: 3.00,
    costPer1MOutput: 15.00,
    contextWindow: 200000,
    speed: 'medium',
    quality: 'good',
  },
  'claude-opus-4': {
    name: 'claude-opus-4',
    provider: 'anthropic',
    costPer1MInput: 15.00,
    costPer1MOutput: 75.00,
    contextWindow: 200000,
    speed: 'slow',
    quality: 'excellent',
  },
  'gpt-3.5-turbo': {
    name: 'gpt-3.5-turbo',
    provider: 'openai',
    costPer1MInput: 0.50,
    costPer1MOutput: 1.50,
    contextWindow: 16000,
    speed: 'fast',
    quality: 'basic',
  },
  'gpt-4': {
    name: 'gpt-4',
    provider: 'openai',
    costPer1MInput: 30.00,
    costPer1MOutput: 60.00,
    contextWindow: 8000,
    speed: 'medium',
    quality: 'good',
  },
  'gpt-4-turbo': {
    name: 'gpt-4-turbo',
    provider: 'openai',
    costPer1MInput: 10.00,
    costPer1MOutput: 30.00,
    contextWindow: 128000,
    speed: 'medium',
    quality: 'excellent',
  },
};

// Default model selection by agent type and cost tier
export const DEFAULT_MODEL_SELECTION: Record<AgentType, Record<CostTier, string>> = {
  research: {
    low: 'claude-haiku',
    medium: 'claude-sonnet-4',
    high: 'claude-opus-4',
  },
  planner: {
    low: 'claude-haiku',
    medium: 'claude-sonnet-4',
    high: 'claude-opus-4',
  },
  architect: {
    low: 'claude-sonnet-4',
    medium: 'claude-opus-4',
    high: 'claude-opus-4',
  },
  implementer: {
    low: 'claude-sonnet-4',
    medium: 'claude-sonnet-4',
    high: 'claude-opus-4',
  },
  reviewer: {
    low: 'claude-haiku',
    medium: 'claude-sonnet-4',
    high: 'claude-opus-4',
  },
  verifier: {
    low: 'claude-haiku',
    medium: 'claude-sonnet-4',
    high: 'claude-opus-4',
  },
};

// Default execution mode by agent type
export const DEFAULT_EXECUTION_MODE: Record<AgentType, ExecutionMode> = {
  research: 'parallel',
  planner: 'sync',
  architect: 'sync',
  implementer: 'parallel',
  reviewer: 'parallel',
  verifier: 'parallel',
};

// ============================================================================
// Agent Configuration
// ============================================================================

export interface AgentConfig {
  name: string;
  description: string;
  type: AgentType;
  model?: string;  // Override default model
  costTier?: CostTier;
  executionMode?: ExecutionMode;  // Override default mode
  
  // Capabilities
  tools: string[];
  disallowedTools?: string[];
  skills?: string[];  // References to skill definitions
  
  // Permissions
  permissions: {
    acceptEdits: 'auto' | 'ask' | 'deny';
    filePatterns?: string[];
    canWriteFiles: boolean;
    canExecuteCommands: boolean;
  };
  
  // Execution settings
  isolation: 'none' | 'worktree' | 'container';
  memory: 'user' | 'project' | 'local' | 'session';
  background: boolean;
  maxTurns: number;
  effort: 'low' | 'medium' | 'high' | 'xhigh';
  timeout?: number;  // Minutes
  
  // System prompt
  systemPrompt: string;
  
  // Hooks
  hooks?: {
    onStart?: string;
    onComplete?: string;
    onError?: string;
  };
}

// ============================================================================
// Agent Process
// ============================================================================

export interface AgentProcess {
  id: string;
  parentId?: string;
  teamId: string;
  
  // Configuration
  config: AgentConfig;
  
  // Status
  status: AgentStatus;
  statusMessage?: string;
  
  // Execution
  pid?: number;
  workDir: string;
  env: LLMEnvironment;
  
  // Timing
  spawnTime: Date;
  startTime?: Date;
  endTime?: Date;
  
  // Cost tracking
  cost: {
    tokensIn: number;
    tokensOut: number;
    costUsd: number;
    model: string;
  };
  
  // Results
  output?: string;
  artifacts: string[];
  exitCode?: number;
}

// ============================================================================
// Skills
// ============================================================================

export interface AgentSkill {
  name: string;
  description: string;
  category: AgentType;
  costTier: CostTier;
  executionMode: ExecutionMode;
  
  // Focus areas this skill covers
  focusAreas: string[];
  
  // Search patterns for this skill
  patterns?: {
    name: string;
    description: string;
    grep: string;
    filePattern?: string;
  }[];
  
  // Output template
  outputTemplate?: string;
  
  // System prompt addition when this skill is applied
  systemPrompt: string;
  
  // Required tools
  tools: string[];
}

// Built-in skills registry
export const BUILT_IN_SKILLS: AgentSkill[] = [
  {
    name: 'security-audit',
    description: 'Reviews code for security vulnerabilities',
    category: 'reviewer',
    costTier: 'low',
    executionMode: 'parallel',
    focusAreas: [
      'injection-vulnerabilities',
      'authentication-flaws',
      'data-exposure',
      'dependency-vulnerabilities',
      'secrets-detection',
    ],
    patterns: [
      {
        name: 'sql-injection',
        description: 'Look for unsanitized SQL queries',
        grep: 'SELECT.*\\$.*FROM|INSERT.*\\$.*INTO|query\\s*\\(\\s*[`\'"]',
      },
      {
        name: 'xss-vulnerabilities',
        description: 'Look for unsafe HTML rendering',
        grep: 'innerHTML.*=|dangerouslySetInnerHTML|document\\.write',
      },
      {
        name: 'hardcoded-secrets',
        description: 'Look for hardcoded API keys or passwords',
        grep: 'api[_-]?key.*=.*["\'][^"\']{10,}|password.*=.*["\'][^"\']{8,}|secret.*=.*["\'][^"\']{10,}',
      },
    ],
    systemPrompt: `You are a security reviewer. Analyze code for:
- Injection vulnerabilities (SQL, XSS, command injection)
- Authentication and authorization flaws
- Sensitive data exposure
- Insecure dependencies
- Hardcoded secrets or credentials

Report findings with severity: CRITICAL | HIGH | MEDIUM | LOW
For each issue, provide:
1. The file and line number
2. A description of the vulnerability
3. The potential impact
4. Specific recommendations for remediation`,
    tools: ['Read', 'Glob', 'Grep'],
  },
  {
    name: 'performance-analysis',
    description: 'Analyzes code for performance bottlenecks',
    category: 'reviewer',
    costTier: 'low',
    executionMode: 'parallel',
    focusAreas: [
      'n-plus-one-queries',
      'inefficient-loops',
      'memory-leaks',
      'unnecessary-renders',
      'bundle-size',
      'async-bottlenecks',
    ],
    patterns: [
      {
        name: 'n-plus-one',
        description: 'N+1 query patterns',
        grep: 'for.*\\(.*await.*query|map.*async|Promise\\.all.*map',
      },
      {
        name: 'nested-loops',
        description: 'Potentially inefficient nested loops',
        grep: 'for.*\\(.*for.*\\(|while.*\\(.*for',
      },
    ],
    systemPrompt: `You are a performance analyst. Identify:
- N+1 query patterns in database access
- Inefficient nested loops or algorithms
- Memory leaks or excessive memory usage
- Unnecessary re-renders in UI code
- Bundle size issues
- Async/await bottlenecks

Rate issues: CRITICAL | HIGH | MEDIUM | LOW
Provide specific optimization recommendations with code examples.`,
    tools: ['Read', 'Glob', 'Grep'],
  },
  {
    name: 'api-designer',
    description: 'Designs REST/GraphQL API specifications',
    category: 'planner',
    costTier: 'medium',
    executionMode: 'sync',
    focusAreas: [
      'endpoint-design',
      'request-response-schemas',
      'error-handling',
      'versioning-strategy',
      'documentation',
      'authentication',
    ],
    systemPrompt: `You are an API designer. Create comprehensive API specifications including:
- RESTful or GraphQL endpoint design
- Request/response schemas with validation rules
- Error handling patterns and status codes
- Versioning strategy
- Authentication and authorization requirements
- API documentation structure

Follow industry best practices (OpenAPI, JSON Schema, etc.)`,
    tools: ['Read', 'Glob', 'Grep'],
  },
  {
    name: 'test-coverage',
    description: 'Analyzes test coverage and suggests improvements',
    category: 'reviewer',
    costTier: 'low',
    executionMode: 'parallel',
    focusAreas: [
      'unit-tests',
      'integration-tests',
      'e2e-tests',
      'edge-cases',
      'missing-coverage',
    ],
    patterns: [
      {
        name: 'test-files',
        description: 'Find test files',
        grep: '\\.(test|spec)\\.(ts|js|tsx|jsx)$',
        filePattern: '**/*.{test,spec}.{ts,js,tsx,jsx}',
      },
      {
        name: 'untested-functions',
        description: 'Find exported functions without tests',
        grep: 'export (async )?function|export const.*=.*\\(|export class',
      },
    ],
    systemPrompt: `You are a test coverage analyst. Review code for:
- Missing unit tests for exported functions
- Missing edge case coverage
- Integration test gaps
- Untested error handling paths
- E2E test scenarios

Provide specific test case recommendations with code examples.`,
    tools: ['Read', 'Glob', 'Grep'],
  },
  {
    name: 'architecture-reviewer',
    description: 'Reviews overall system architecture',
    category: 'architect',
    costTier: 'high',
    executionMode: 'sync',
    focusAreas: [
      'system-design',
      'scalability',
      'maintainability',
      'coupling-cohesion',
      'pattern-usage',
      'dependency-management',
    ],
    systemPrompt: `You are an architecture reviewer. Analyze the codebase for:
- Overall system design and structure
- Scalability concerns and bottlenecks
- Maintainability issues (coupling, cohesion)
- Design pattern usage (appropriate or missing)
- Dependency management and circular dependencies
- Architectural alignment with best practices

Provide high-level recommendations with architectural diagrams or descriptions.`,
    tools: ['Read', 'Glob', 'Grep', 'Bash'],
  },
];

// ============================================================================
// Tasks
// ============================================================================

export interface Task {
  id: string;
  teamId: string;
  parentId?: string;
  
  // Task definition
  type: AgentType;
  description: string;
  acceptanceCriteria: string[];
  
  // Status
  status: 'pending' | 'claimed' | 'in-progress' | 'completed' | 'failed';
  claimedBy?: string;  // Agent ID
  
  // Timing
  createdAt: string;
  deadline?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  
  // Work
  target?: string;  // File, directory, or module to work on
  artifacts: string[];
  
  // Subtasks
  subTasks?: string[];  // Task IDs
}

// ============================================================================
// Team
// ============================================================================

export interface AgentTeam {
  id: string;
  name: string;
  description: string;
  
  // Status
  status: 'initializing' | 'running' | 'paused' | 'completed' | 'failed';
  
  // Configuration
  workflow: 'parallel' | 'sync' | 'hybrid';
  preset?: 'cost-optimized' | 'quality-optimized' | 'balanced';
  budget?: {
    maxUsd: number;
    warnAt: number;  // 0.0-1.0
    currentUsd: number;
  };
  
  // Members
  leadAgentId: string;
  agents: string[];  // Agent IDs
  
  // Work
  tasks: Task[];
  
  // Timing
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  
  // Outputs
  outputDir: string;
  artifacts: string[];
}

// ============================================================================
// Messages
// ============================================================================

export interface AgentMessage {
  id: string;
  teamId: string;
  from: string;  // Agent ID or 'user'
  to: string;    // Agent ID or 'broadcast'
  
  type: 'directive' | 'question' | 'response' | 'broadcast' | 'result' | 'status';
  content: string;
  
  // Metadata
  timestamp: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  replyTo?: string;  // Message ID
  
  // For result messages
  result?: {
    taskId?: string;
    success: boolean;
    artifacts?: string[];
    summary?: string;
  };
}

// ============================================================================
// Cost Tracking
// ============================================================================

export interface CostTracker {
  teamId: string;
  totalCostUsd: number;
  tokensIn: number;
  tokensOut: number;
  
  // By agent
  byAgent: Record<string, {
    costUsd: number;
    tokensIn: number;
    tokensOut: number;
    model: string;
  }>;
  
  // By model
  byModel: Record<string, {
    costUsd: number;
    tokensIn: number;
    tokensOut: number;
  }>;
  
  // Warnings
  warnings: string[];
}

// ============================================================================
// Helper Functions
// ============================================================================

export function getDefaultModel(agentType: AgentType, costTier: CostTier = 'medium'): string {
  return DEFAULT_MODEL_SELECTION[agentType][costTier];
}

export function getDefaultExecutionMode(agentType: AgentType): ExecutionMode {
  return DEFAULT_EXECUTION_MODE[agentType];
}

export function getModelConfig(modelName: string): ModelConfig | undefined {
  return DEFAULT_MODELS[modelName];
}

export function calculateCost(modelName: string, tokensIn: number, tokensOut: number): number {
  const model = getModelConfig(modelName);
  if (!model) return 0;
  
  const inputCost = (tokensIn / 1000000) * model.costPer1MInput;
  const outputCost = (tokensOut / 1000000) * model.costPer1MOutput;
  return inputCost + outputCost;
}

export function getSkill(name: string): AgentSkill | undefined {
  return BUILT_IN_SKILLS.find(s => s.name === name);
}

export function getSkillsByCategory(category: AgentType): AgentSkill[] {
  return BUILT_IN_SKILLS.filter(s => s.category === category);
}

export function formatCost(costUsd: number): string {
  return `$${costUsd.toFixed(4)}`;
}
