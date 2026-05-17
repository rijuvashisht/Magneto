// @ts-nocheck
/**
 * Paperclip Plugin SDK types (stubbed for development).
 * In production, these would be imported from '@paperclipai/plugin-sdk'
 */

export interface PaperclipHost {
  /** Register tools that agents can invoke */
  tools: ToolRegistry;
  /** Subscribe to and emit events */
  events: EventBus;
  /** Record activity for audit/governance */
  activity: ActivityLogger;
  /** Access company configuration */
  config: ConfigProvider;
  /** Access secrets storage */
  secrets: SecretProvider;
  /** Workspace operations */
  workspace: WorkspaceProvider;
}

export interface ToolRegistry {
  register(id: string, definition: ToolDefinition): void;
  unregister(id: string): void;
  list(): ToolDefinition[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: ToolParameters;
  invoke: (args: Record<string, unknown>, context: InvocationContext) => Promise<ToolResult>;
}

export interface ToolParameters {
  type: 'object';
  properties: Record<string, ParameterSchema>;
  required?: string[];
}

export interface ParameterSchema {
  type: string;
  description: string;
  enum?: string[];
  default?: unknown;
}

export interface InvocationContext {
  agentId: string;
  companyId: string;
  issueId?: string;
  workspacePath: string;
  heartbeatId: string;
}

export interface ToolResult {
  success: boolean;
  output?: string;
  data?: unknown;
  error?: string;
  cost?: CostInfo;
}

export interface CostInfo {
  tokens?: number;
  costCents?: number;
  model?: string;
  provider?: string;
}

export interface EventBus {
  subscribe(pattern: string, handler: (event: PluginEvent) => void): Subscription;
  emit(event: PluginEvent): void;
}

export interface Subscription {
  unsubscribe(): void;
}

export interface PluginEvent {
  type: string;
  payload: unknown;
  timestamp: string;
  source: string;
}

export interface ActivityLogger {
  emit(entry: ActivityEntry): void;
}

export interface ActivityEntry {
  actor: string;
  action: string;
  payload?: unknown;
  timestamp?: string;
  companyId?: string;
  issueId?: string;
}

export interface ConfigProvider {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
}

export interface SecretProvider {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
}

export interface WorkspaceProvider {
  path(): string;
  resolve(relativePath: string): string;
  execute(command: string, args: string[]): Promise<ExecutionResult>;
}

export interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

/** Magneto-specific types */

export interface MagnetoSkill {
  id: string;
  name: string;
  description: string;
  command: string;
  args: SkillArgument[];
  needsSprint?: boolean;
  producesReport?: boolean;
}

export interface SkillArgument {
  name: string;
  type: 'string' | 'boolean' | 'number' | 'enum';
  description: string;
  required?: boolean;
  default?: unknown;
  enum?: string[];
}

export interface MagnetoAuditEvent {
  seq: number;
  ts: string;
  actor: string;
  skill: string;
  action: string;
  sprintId?: string;
  payload?: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

export type PaperclipPlugin = (host: PaperclipHost) => void | Promise<void>;
