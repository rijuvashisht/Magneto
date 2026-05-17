// @ts-nocheck
/**
 * approval-bridge.ts - Bridges Magneto's approval workflow to Paperclip governance.
 * 
 * This enables Paperclip CEO agents to use Magneto as their governance layer:
 * - High-risk actions trigger Paperclip approval workflows
 * - Audit trail syncs to Paperclip Activity for board visibility
 * - Risk assessment from Magneto's security engine
 */

import { PaperclipHost, PluginEvent, ToolResult, InvocationContext } from './types.js';

export interface ApprovalBridgeOptions {
  /** Auto-approve low risk actions */
  autoApproveLowRisk?: boolean;
  /** Require Paperclip approval for medium+ risk */
  requireApprovalForRisk?: 'low' | 'medium' | 'high' | 'critical';
  /** Company ID for audit entries */
  companyId?: string;
  /** Enable verbose logging */
  verbose?: boolean;
}

export interface RiskAssessment {
  level: 'low' | 'medium' | 'high' | 'critical';
  factors: string[];
  needsApproval: boolean;
  blocked: boolean;
}

export interface GovernanceDecision {
  approved: boolean;
  by?: string;
  timestamp: string;
  reason?: string;
}

export class ApprovalBridge {
  private host: PaperclipHost;
  private options: ApprovalBridgeOptions;

  constructor(host: PaperclipHost, options: ApprovalBridgeOptions = {}) {
    this.host = host;
    this.options = {
      autoApproveLowRisk: true,
      requireApprovalForRisk: 'medium',
      verbose: false,
      ...options,
    };
  }

  /**
   * Assess risk of a Magneto skill invocation.
   * Returns risk level and whether approval is required.
   */
  assessRisk(skillId: string, args: Record<string, unknown>): RiskAssessment {
    const skillRiskMap: Record<string, 'low' | 'medium' | 'high' | 'critical'> = {
      // Safety skills - critical (affect production safety)
      'magneto.guard': 'critical',
      'magneto.freeze': 'critical',
      'magneto.unfreeze': 'high',
      'magneto.careful': 'medium',
      
      // Shipping - high (affects production)
      'magneto.ship': 'high',
      'magneto.land-and-deploy': 'critical',
      'magneto.canary': 'high',
      
      // Review gates - high (business decisions)
      'magneto.plan-ceo-review': 'critical',
      'magneto.plan-design-review': 'high',
      'magneto.plan-eng-review': 'medium',
      
      // Destructive operations - high
      'magneto.learn': 'low',  // Memory management - safe
      'magneto.audit': 'low',  // Read-only
      'magneto.retro': 'low',  // Read-only
      'magneto.trace': 'low',  // Read-only
      'magneto.drift': 'low',   // Read-only
      
      // Default for skills not listed
      'default': 'medium',
    };

    const level = skillRiskMap[skillId] || skillRiskMap['default'];
    
    // Check for high-risk flags in arguments
    const factors: string[] = [];
    
    if (args['skipTests']) factors.push('tests skipped');
    if (args['skipSync']) factors.push('sync skipped');
    if (args['draft'] === false) factors.push('non-draft PR');
    if (skillId === 'magneto.guard' && args['off']) factors.push('guard disabled');
    if (skillId === 'magneto.ship' && !args['skipTests']) factors.push('full ship with tests');

    // Determine if approval is needed
    const riskLevels = ['low', 'medium', 'high', 'critical'];
    const requiredLevel = riskLevels.indexOf(this.options.requireApprovalForRisk!);
    const currentLevel = riskLevels.indexOf(level);
    const needsApproval = currentLevel >= requiredLevel;

    // Auto-approve low risk if configured
    const blocked = level === 'critical' && !this.canAutoApprove(skillId, args);

    return {
      level,
      factors,
      needsApproval,
      blocked,
    };
  }

  /**
   * Request approval from Paperclip governance.
   * Returns a promise that resolves when approved or rejects when denied.
   */
  async requestApproval(
    skillId: string,
    args: Record<string, unknown>,
    context: InvocationContext,
    risk: RiskAssessment
  ): Promise<GovernanceDecision> {
    const timestamp = new Date().toISOString();

    // Emit governance event to Paperclip
    this.host.events.emit({
      type: 'governance.approval.required',
      payload: {
        skillId,
        args: this.sanitizeArgs(args),
        risk,
        agentId: context.agentId,
        companyId: context.companyId,
        issueId: context.issueId,
      },
      timestamp,
      source: 'magneto-approval-bridge',
    });

    // Log to Paperclip Activity
    this.host.activity.emit({
      actor: context.agentId,
      action: 'magneto.governance.approval.required',
      payload: {
        skillId,
        riskLevel: risk.level,
        riskFactors: risk.factors,
        needsApproval: true,
      },
      timestamp,
      companyId: context.companyId,
      issueId: context.issueId,
    });

    // Wait for approval via Paperclip's governance system
    // This integrates with Paperclip's board approval workflows
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Approval timeout for ${skillId}`));
      }, 300000); // 5 minute timeout

      const subscription = this.host.events.subscribe(
        'governance.approval.decision',
        (event: PluginEvent) => {
          const payload = event.payload as any;
          if (payload.skillId === skillId && payload.agentId === context.agentId) {
            clearTimeout(timeout);
            subscription.unsubscribe();

            const decision: GovernanceDecision = {
              approved: payload.approved,
              by: payload.approvedBy,
              timestamp: new Date().toISOString(),
              reason: payload.reason,
            };

            // Log the decision
            this.host.activity.emit({
              actor: payload.approvedBy || 'unknown',
              action: `magneto.governance.approval.${payload.approved ? 'approved' : 'rejected'}`,
              payload: {
                skillId,
                agentId: context.agentId,
                reason: payload.reason,
              },
              timestamp: decision.timestamp,
              companyId: context.companyId,
              issueId: context.issueId,
            });

            if (decision.approved) {
              resolve(decision);
            } else {
              reject(new Error(`Approval rejected: ${payload.reason || 'No reason provided'}`));
            }
          }
        }
      );
    });
  }

  /**
   * Wrap a Magneto tool invocation with governance checks.
   * This is the main entry point for CEO agents using Magneto.
   */
  async withGovernance<T>(
    skillId: string,
    args: Record<string, unknown>,
    context: InvocationContext,
    executeFn: () => Promise<T>
  ): Promise<T> {
    // 1. Assess risk
    const risk = this.assessRisk(skillId, args);

    if (this.options.verbose) {
      console.log(`[Magneto Governance] ${skillId}: ${risk.level} risk${risk.needsApproval ? ' (approval required)' : ''}`);
    }

    // 2. Block critical operations that can't be auto-approved
    if (risk.blocked) {
      throw new Error(
        `CRITICAL: ${skillId} requires manual approval. ` +
        `Risk factors: ${risk.factors.join(', ')}. ` +
        `Use Paperclip board UI to approve.`
      );
    }

    // 3. Request approval if needed
    if (risk.needsApproval) {
      await this.requestApproval(skillId, args, context, risk);
    }

    // 4. Execute with audit logging
    const startTime = Date.now();
    try {
      const result = await executeFn();
      
      this.host.activity.emit({
        actor: context.agentId,
        action: `magneto.${skillId}.executed`,
        payload: {
          riskLevel: risk.level,
          duration: Date.now() - startTime,
          approved: risk.needsApproval,
        },
        companyId: context.companyId,
        issueId: context.issueId,
      });

      return result;
    } catch (error) {
      this.host.activity.emit({
        actor: context.agentId,
        action: `magneto.${skillId}.failed`,
        payload: {
          riskLevel: risk.level,
          error: (error as Error).message,
        },
        companyId: context.companyId,
        issueId: context.issueId,
      });
      throw error;
    }
  }

  /**
   * Check if a skill can be auto-approved based on configuration.
   */
  private canAutoApprove(skillId: string, args: Record<string, unknown>): boolean {
    if (!this.options.autoApproveLowRisk) return false;

    // Never auto-approve certain operations
    const neverAutoApprove = [
      'magneto.guard',
      'magneto.unfreeze',
      'magneto.land-and-deploy',
      'magneto.plan-ceo-review',
    ];

    if (neverAutoApprove.includes(skillId)) return false;

    // Guard disable is never auto-approved
    if (skillId === 'magneto.guard' && args['off']) return false;

    // Ship without tests is never auto-approved
    if (skillId === 'magneto.ship' && args['skipTests']) return false;

    return true;
  }

  /**
   * Remove sensitive data from args for logging.
   */
  private sanitizeArgs(args: Record<string, unknown>): Record<string, unknown> {
    const sensitive = ['apiKey', 'password', 'secret', 'token', 'key'];
    const sanitized: Record<string, unknown> = {};
    
    for (const [key, value] of Object.entries(args)) {
      if (sensitive.some((s) => key.toLowerCase().includes(s))) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = value;
      }
    }
    
    return sanitized;
  }
}
