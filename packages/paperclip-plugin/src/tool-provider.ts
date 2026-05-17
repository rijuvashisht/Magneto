// @ts-nocheck
/**
 * tool-provider.ts - Converts Magneto skills into Paperclip tools.
 */

import execa from 'execa';
import * as path from 'path';
import {
  PaperclipHost,
  ToolDefinition,
  ToolParameters,
  InvocationContext,
  ToolResult,
  MagnetoSkill,
  SkillArgument,
} from './types';
import { MAGNETO_SKILLS } from './skills.js';
import { ApprovalBridge, ApprovalBridgeOptions } from './approval-bridge';

export interface MagnetoToolProviderOptions {
  /** Path to magneto CLI (default: 'magneto' in PATH) */
  magnetoPath?: string;
  /** Default sprint ID to use when not specified */
  defaultSprintId?: string;
  /** Enable verbose logging */
  verbose?: boolean;
  /** Governance/approval options */
  governance?: ApprovalBridgeOptions;
}

export class MagnetoToolProvider {
  private host: PaperclipHost;
  private options: MagnetoToolProviderOptions;
  private registeredTools: Map<string, ToolDefinition> = new Map();
  private approvalBridge: ApprovalBridge;

  constructor(host: PaperclipHost, options: MagnetoToolProviderOptions = {}) {
    this.host = host;
    this.options = {
      magnetoPath: 'magneto',
      verbose: false,
      governance: {
        autoApproveLowRisk: true,
        requireApprovalForRisk: 'medium',
      },
      ...options,
    };
    this.approvalBridge = new ApprovalBridge(host, this.options.governance);
  }

  /**
   * Register all Magneto skills as Paperclip tools.
   */
  registerAll(): void {
    for (const skill of MAGNETO_SKILLS) {
      const tool = this.skillToTool(skill);
      this.host.tools.register(skill.id, tool);
      this.registeredTools.set(skill.id, tool);
      
      if (this.options.verbose) {
        console.log(`[Magneto] Registered tool: ${skill.id}`);
      }
    }
  }

  /**
   * Register a specific skill by ID.
   */
  registerSkill(skillId: string): boolean {
    const skill = MAGNETO_SKILLS.find((s) => s.id === skillId);
    if (!skill) {
      console.error(`[Magneto] Skill not found: ${skillId}`);
      return false;
    }
    
    const tool = this.skillToTool(skill);
    this.host.tools.register(skill.id, tool);
    this.registeredTools.set(skill.id, tool);
    return true;
  }

  /**
   * Unregister all Magneto tools.
   */
  unregisterAll(): void {
    for (const skillId of this.registeredTools.keys()) {
      this.host.tools.unregister(skillId);
    }
    this.registeredTools.clear();
  }

  /**
   * Convert a Magneto skill definition to a Paperclip tool.
   */
  private skillToTool(skill: MagnetoSkill): ToolDefinition {
    return {
      name: skill.name,
      description: this.buildDescription(skill),
      parameters: this.buildParameters(skill.args),
      invoke: (args, context) => this.invokeSkill(skill, args, context),
    };
  }

  /**
   * Build tool description including usage hints.
   */
  private buildDescription(skill: MagnetoSkill): string {
    const parts = [skill.description];
    
    if (skill.needsSprint) {
      parts.push('Requires a sprint ID for artifact storage.');
    }
    
    if (skill.producesReport) {
      parts.push('Produces a report that can be saved to sprint artifacts.');
    }
    
    return parts.join(' ');
  }

  /**
   * Build JSON Schema parameters from skill arguments.
   */
  private buildParameters(args: SkillArgument[]): ToolParameters {
    const properties: Record<string, { type: string; description: string; enum?: string[]; default?: unknown }> = {};
    const required: string[] = [];

    for (const arg of args) {
      const schema: { type: string; description: string; enum?: string[]; default?: unknown } = {
        type: arg.type === 'enum' ? 'string' : arg.type,
        description: arg.description,
      };

      if (arg.enum) {
        schema.enum = arg.enum;
      }

      if (arg.default !== undefined) {
        schema.default = arg.default;
      }

      properties[arg.name] = schema;

      if (arg.required) {
        required.push(arg.name);
      }
    }

    return {
      type: 'object',
      properties,
      required: required.length > 0 ? required : undefined,
    };
  }

  /**
   * Invoke a Magneto skill via CLI with governance checks.
   */
  private async invokeSkill(
    skill: MagnetoSkill,
    args: Record<string, unknown>,
    context: InvocationContext
  ): Promise<ToolResult> {
    // Use approval bridge for governance on high-risk skills
    const highRiskSkills = [
      'magneto.guard', 'magneto.ship', 'magneto.unfreeze',
      'magneto.land-and-deploy', 'magneto.canary',
      'magneto.plan-ceo-review', 'magneto.plan-design-review'
    ];
    
    if (highRiskSkills.includes(skill.id)) {
      return this.approvalBridge.withGovernance(
        skill.id,
        args,
        context,
        () => this.executeSkill(skill, args, context)
      );
    }
    
    return this.executeSkill(skill, args, context);
  }

  /**
   * Execute the actual Magneto CLI command.
   */
  private async executeSkill(
    skill: MagnetoSkill,
    args: Record<string, unknown>,
    context: InvocationContext
  ): Promise<ToolResult> {
    const startTime = Date.now();
    
    try {
      // Build command arguments
      const cliArgs = this.buildCliArgs(skill, args, context);
      
      if (this.options.verbose) {
        console.log(`[Magneto] Executing: ${this.options.magnetoPath} ${cliArgs.join(' ')}`);
      }

      // Execute magneto command
      const result = await execa(this.options.magnetoPath!, cliArgs, {
        cwd: context.workspacePath,
        timeout: 120000, // 2 minute timeout
        env: {
          ...process.env,
          MAGNETO_CWD: context.workspacePath,
          FORCE_COLOR: '0',
        },
      });

      const duration = Date.now() - startTime;

      // Parse output based on skill type
      const output = this.parseOutput(skill, result.stdout, result.stderr);

      // Log activity
      this.host.activity.emit({
        actor: context.agentId,
        action: `magneto.${skill.command}`,
        payload: {
          skillId: skill.id,
          args: Object.keys(args),
          duration,
          exitCode: result.exitCode,
        },
        companyId: context.companyId,
        issueId: context.issueId,
      });

      return {
        success: result.exitCode === 0,
        output: result.stdout,
        data: output,
        cost: this.estimateCost(skill, result.stdout),
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);

      // Log failure
      this.host.activity.emit({
        actor: context.agentId,
        action: `magneto.${skill.command}.failed`,
        payload: {
          skillId: skill.id,
          error: errorMessage,
          duration,
        },
        companyId: context.companyId,
        issueId: context.issueId,
      });

      return {
        success: false,
        error: errorMessage,
        output: (error as any).stdout || '',
      };
    }
  }

  /**
   * Build CLI arguments from skill definition and invocation args.
   */
  private buildCliArgs(
    skill: MagnetoSkill,
    args: Record<string, unknown>,
    context: InvocationContext
  ): string[] {
    const cliArgs: string[] = [];

    // Handle subcommand (e.g., 'codex review')
    const skillWithSub = skill as MagnetoSkill & { subcommand?: string };
    if (skillWithSub.subcommand) {
      cliArgs.push(skill.command, skillWithSub.subcommand);
    } else {
      cliArgs.push(skill.command);
    }

    // Add arguments
    for (const argDef of skill.args) {
      const value = args[argDef.name];
      
      if (value === undefined || value === null) {
        // Use default if available
        if (argDef.default !== undefined) {
          if (argDef.type === 'boolean') {
            if (argDef.default === true) {
              cliArgs.push(`--${argDef.name}`);
            }
          } else {
            cliArgs.push(`--${argDef.name}`, String(argDef.default));
          }
        }
        continue;
      }

      // Handle different argument types
      if (argDef.type === 'boolean') {
        if (value === true) {
          cliArgs.push(`--${argDef.name}`);
        }
      } else if (argDef.type === 'string' || argDef.type === 'enum') {
        cliArgs.push(`--${argDef.name}`, String(value));
      } else if (argDef.type === 'number') {
        cliArgs.push(`--${argDef.name}`, String(value));
      }
    }

    // Auto-inject sprint if needed and available
    if (skill.needsSprint && !args['sprint'] && context.issueId) {
      // Use issueId as sprint hint
      cliArgs.push('--sprint', context.issueId);
    }

    // Add JSON flag for structured output when appropriate
    if (skill.producesReport && !cliArgs.includes('--json')) {
      cliArgs.push('--json');
    }

    return cliArgs;
  }

  /**
   * Parse command output based on skill type.
   */
  private parseOutput(skill: MagnetoSkill, stdout: string, stderr: string): unknown {
    // Try to parse JSON output
    if (skill.producesReport) {
      try {
        // Find JSON in output (might be surrounded by other text)
        const jsonMatch = stdout.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      } catch {
        // Fall through to returning raw output
      }
    }

    // Return structured object with stdout/stderr
    return {
      stdout: stdout.slice(0, 10000), // Limit size
      stderr: stderr.slice(0, 5000),
    };
  }

  /**
   * Estimate cost based on output size and skill type.
   */
  private estimateCost(skill: MagnetoSkill, output: string): { tokens: number; costCents: number } | undefined {
    // Only estimate for LLM-based skills
    const llmSkills = ['magneto.think', 'magneto.plan', 'magneto.review', 'magneto.codex.review', 'magneto.codex.challenge', 'magneto.codex.consult'];
    
    if (!llmSkills.includes(skill.id)) {
      return undefined;
    }

    // Rough estimation: ~4 chars per token
    const outputTokens = Math.ceil(output.length / 4);
    // Assume input was similar size
    const totalTokens = outputTokens * 2;
    
    // Cost: ~$0.03 per 1K tokens for GPT-4 class models
    const costCents = Math.ceil((totalTokens / 1000) * 3);

    return {
      tokens: totalTokens,
      costCents,
    };
  }

  /**
   * Get list of registered tool IDs.
   */
  getRegisteredTools(): string[] {
    return Array.from(this.registeredTools.keys());
  }

  /**
   * Check if a specific tool is registered.
   */
  isRegistered(skillId: string): boolean {
    return this.registeredTools.has(skillId);
  }
}
