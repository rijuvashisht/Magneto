// @ts-nocheck
/**
 * agent-governance.ts - Hierarchical governance for agent teams under CEO.
 * 
 * Extends Magneto governance to all agent types (backend, frontend, tester, etc.)
 * with role-appropriate guardrails and delegation chains.
 */

import { PaperclipHost, PluginEvent, InvocationContext } from './types.js';

export interface AgentGovernanceOptions {
  /** CEO agent ID that approves high-risk operations */
  ceoAgentId?: string;
  /** Org chart depth for approval escalation */
  maxDelegationDepth?: number;
  /** Enable sub-agent governance */
  enableSubAgentGovernance?: boolean;
  /** Company ID */
  companyId?: string;
}

export type AgentRole = 
  | 'ceo'
  | 'architect' 
  | 'backend'
  | 'frontend'
  | 'tester'
  | 'devops'
  | 'security'
  | 'orchestrator'
  | 'requirements'
  | 'default';

export interface AgentPermissions {
  role: AgentRole;
  canApproveFor: string[];  // Agent IDs this agent can approve for
  spendingLimit: number;    // Monthly token budget
  riskTolerance: 'low' | 'medium' | 'high';
  blockedSkills: string[];  // Skills this agent cannot invoke
  requiredSkills: string[]; // Skills that require approval
}

export interface CompliancePolicy {
  id: string;
  name: string;
  appliesTo: AgentRole[];
  check: (skillId: string, args: Record<string, unknown>, agent: AgentPermissions) => boolean;
  violationAction: 'block' | 'warn' | 'escalate';
}

export interface DelegationChain {
  from: string;
  to: string;
  scope: string[];  // Skills delegated
  limits: {
    maxSpending: number;
    maxRisk: 'low' | 'medium' | 'high';
  };
  approvedBy: string;
  approvedAt: string;
  expiresAt?: string;
}

export class AgentGovernance {
  private host: PaperclipHost;
  private options: AgentGovernanceOptions;
  private agentPermissions: Map<string, AgentPermissions> = new Map();
  private delegationChains: Map<string, DelegationChain[]> = new Map();
  private compliancePolicies: CompliancePolicy[] = [];

  constructor(host: PaperclipHost, options: AgentGovernanceOptions = {}) {
    this.host = host;
    this.options = {
      maxDelegationDepth: 3,
      enableSubAgentGovernance: true,
      ...options,
    };

    this.setupDefaultPolicies();
  }

  /**
   * Register an agent with role-based permissions.
   */
  registerAgent(agentId: string, permissions: AgentPermissions): void {
    this.agentPermissions.set(agentId, permissions);
    
    this.host.activity.emit({
      actor: 'system',
      action: 'governance.agent.registered',
      payload: {
        agentId,
        role: permissions.role,
        spendingLimit: permissions.spendingLimit,
      },
      companyId: this.options.companyId,
    });
  }

  /**
   * Get permissions for an agent.
   */
  getAgentPermissions(agentId: string): AgentPermissions | undefined {
    return this.agentPermissions.get(agentId);
  }

  /**
   * Check if an agent can invoke a skill.
   */
  canInvokeSkill(
    agentId: string,
    skillId: string,
    args: Record<string, unknown>
  ): { allowed: boolean; reason?: string; requiresApproval?: boolean; approver?: string } {
    const agent = this.agentPermissions.get(agentId);
    
    if (!agent) {
      return { allowed: false, reason: 'Agent not registered in governance system' };
    }

    // Check blocked skills
    if (agent.blockedSkills.includes(skillId)) {
      return { 
        allowed: false, 
        reason: `Skill ${skillId} is blocked for ${agent.role} agents`,
      };
    }

    // Check role-based skill restrictions
    const roleCheck = this.checkRolePermissions(agent.role, skillId, args);
    if (!roleCheck.allowed) {
      return roleCheck;
    }

    // Check compliance policies
    for (const policy of this.compliancePolicies) {
      if (policy.appliesTo.includes(agent.role)) {
        const passed = policy.check(skillId, args, agent);
        if (!passed) {
          if (policy.violationAction === 'block') {
            return { 
              allowed: false, 
              reason: `Compliance policy violation: ${policy.name}`,
            };
          } else if (policy.violationAction === 'escalate') {
            return {
              allowed: true,
              requiresApproval: true,
              approver: this.options.ceoAgentId,
              reason: `Requires CEO approval due to ${policy.name}`,
            };
          }
        }
      }
    }

    // Check if skill requires approval for this role
    if (agent.requiredSkills.includes(skillId)) {
      return {
        allowed: true,
        requiresApproval: true,
        approver: this.findApprover(agentId),
        reason: 'Skill requires approval for this agent role',
      };
    }

    // Check delegation chain if applicable
    const delegation = this.findActiveDelegation(agentId, skillId);
    if (delegation && !this.isWithinDelegationLimits(delegation, skillId, args)) {
      return {
        allowed: false,
        reason: 'Operation exceeds delegation limits',
      };
    }

    return { allowed: true };
  }

  /**
   * Create a delegation from one agent to another.
   */
  createDelegation(chain: DelegationChain): void {
    const existing = this.delegationChains.get(chain.from) || [];
    existing.push(chain);
    this.delegationChains.set(chain.from, existing);

    this.host.activity.emit({
      actor: chain.approvedBy,
      action: 'governance.delegation.created',
      payload: {
        from: chain.from,
        to: chain.to,
        scope: chain.scope,
        limits: chain.limits,
      },
      companyId: this.options.companyId,
    });
  }

  /**
   * Request approval from the appropriate approver.
   */
  async requestApproval(
    agentId: string,
    skillId: string,
    args: Record<string, unknown>,
    context: InvocationContext
  ): Promise<{ approved: boolean; approver?: string; reason?: string }> {
    const approver = this.findApprover(agentId);
    
    if (!approver) {
      return { approved: false, reason: 'No approver found for this agent' };
    }

    const timestamp = new Date().toISOString();

    // Emit approval request
    this.host.events.emit({
      type: 'governance.subagent.approval.required',
      payload: {
        agentId,
        skillId,
        args,
        approver,
        context: {
          issueId: context.issueId,
          sprintId: context.heartbeatId,
        },
      },
      timestamp,
      source: 'magneto-agent-governance',
    });

    this.host.activity.emit({
      actor: agentId,
      action: 'governance.subagent.approval.requested',
      payload: {
        skillId,
        approver,
      },
      companyId: context.companyId,
      issueId: context.issueId,
    });

    // Wait for approval (timeout 5 minutes)
    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        resolve({ approved: false, reason: 'Approval timeout' });
      }, 300000);

      const subscription = this.host.events.subscribe(
        'governance.subagent.approval.decision',
        (event: PluginEvent) => {
          const payload = event.payload as any;
          if (payload.agentId === agentId && payload.skillId === skillId) {
            clearTimeout(timeout);
            subscription.unsubscribe();

            this.host.activity.emit({
              actor: payload.approver,
              action: `governance.subagent.approval.${payload.approved ? 'approved' : 'rejected'}`,
              payload: {
                agentId,
                skillId,
                reason: payload.reason,
              },
              companyId: context.companyId,
              issueId: context.issueId,
            });

            resolve({
              approved: payload.approved,
              approver: payload.approver,
              reason: payload.reason,
            });
          }
        }
      );
    });
  }

  /**
   * Check role-specific permissions.
   */
  private checkRolePermissions(
    role: AgentRole,
    skillId: string,
    args: Record<string, unknown>
  ): { allowed: boolean; reason?: string } {
    const rolePermissions: Record<AgentRole, { allowed: string[]; blocked: string[] }> = {
      ceo: {
        allowed: ['*'],  // Can invoke all skills
        blocked: [],
      },
      architect: {
        allowed: ['magneto.plan-*', 'magneto.review', 'magneto.trace', 'magneto.drift'],
        blocked: ['magneto.ship', 'magneto.land-and-deploy'],
      },
      backend: {
        allowed: ['magneto.think', 'magneto.plan', 'magneto.review', 'magneto.trace'],
        blocked: ['magneto.ship', 'magneto.plan-ceo-review', 'magneto.guard'],
      },
      frontend: {
        allowed: ['magneto.think', 'magneto.plan', 'magneto.review', 'magneto.qa'],
        blocked: ['magneto.ship', 'magneto.plan-ceo-review', 'magneto.audit'],
      },
      tester: {
        allowed: ['magneto.qa', 'magneto.trace', 'magneto.audit'],
        blocked: ['magneto.ship', 'magneto.guard', 'magneto.freeze'],
      },
      devops: {
        allowed: ['magneto.ship', 'magneto.canary', 'magneto.benchmark', 'magneto.trace'],
        blocked: ['magneto.plan-ceo-review'],
      },
      security: {
        allowed: ['magneto.audit', 'magneto.guard', 'magneto.review', 'magneto.trace'],
        blocked: ['magneto.ship'],
      },
      orchestrator: {
        allowed: ['magneto.think', 'magneto.plan', 'magneto.trace', 'magneto.review'],
        blocked: ['magneto.ship', 'magneto.guard'],
      },
      requirements: {
        allowed: ['magneto.trace', 'magneto.drift', 'magneto.review'],
        blocked: ['magneto.ship', 'magneto.guard', 'magneto.freeze'],
      },
      default: {
        allowed: ['magneto.think', 'magneto.plan', 'magneto.learn'],
        blocked: ['magneto.ship', 'magneto.guard', 'magneto.plan-ceo-review'],
      },
    };

    const perms = rolePermissions[role] || rolePermissions.default;

    // Check blocked list
    if (perms.blocked.some((pattern) => this.matchPattern(skillId, pattern))) {
      return { allowed: false, reason: `Skill ${skillId} is not allowed for ${role} agents` };
    }

    // Check allowed list
    if (perms.allowed.includes('*')) {
      return { allowed: true };
    }

    const isAllowed = perms.allowed.some((pattern) => this.matchPattern(skillId, pattern));
    if (!isAllowed) {
      return { allowed: false, reason: `Skill ${skillId} not in ${role} agent's allowed list` };
    }

    return { allowed: true };
  }

  /**
   * Find the approver for an agent (walks up org chart).
   */
  private findApprover(agentId: string): string | undefined {
    // Check explicit canApproveFor
    for (const [id, perms] of this.agentPermissions) {
      if (perms.canApproveFor.includes(agentId)) {
        return id;
      }
    }

    // Default to CEO
    return this.options.ceoAgentId;
  }

  /**
   * Find active delegation for skill.
   */
  private findActiveDelegation(agentId: string, skillId: string): DelegationChain | undefined {
    const chains = this.delegationChains.get(agentId) || [];
    const now = new Date().toISOString();
    
    return chains.find((chain) => {
      if (chain.expiresAt && chain.expiresAt < now) return false;
      return chain.scope.some((s) => this.matchPattern(skillId, s));
    });
  }

  /**
   * Check if within delegation limits.
   */
  private isWithinDelegationLimits(
    chain: DelegationChain,
    skillId: string,
    args: Record<string, unknown>
  ): boolean {
    // Check spending (would need cost estimation)
    // Check risk level
    const skillRisk = this.assessSkillRisk(skillId, args);
    const riskLevels = ['low', 'medium', 'high'];
    if (riskLevels.indexOf(skillRisk) > riskLevels.indexOf(chain.limits.maxRisk)) {
      return false;
    }
    return true;
  }

  /**
   * Assess risk level of a skill invocation.
   */
  private assessSkillRisk(skillId: string, args: Record<string, unknown>): 'low' | 'medium' | 'high' {
    const riskMap: Record<string, 'low' | 'medium' | 'high'> = {
      'magneto.ship': 'high',
      'magneto.guard': 'high',
      'magneto.land-and-deploy': 'high',
      'magneto.canary': 'medium',
      'magneto.review': 'medium',
      'magneto.plan-ceo-review': 'high',
      'magneto.audit': 'low',
      'magneto.trace': 'low',
    };

    let risk = riskMap[skillId] || 'low';

    // Elevate risk based on args
    if (args['skipTests']) risk = 'high';
    if (args['skipSync']) risk = 'high';
    if (skillId === 'magneto.guard' && args['off']) risk = 'high';

    return risk;
  }

  /**
   * Match pattern with wildcards.
   */
  private matchPattern(value: string, pattern: string): boolean {
    if (pattern === '*') return true;
    if (pattern.includes('*')) {
      const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
      return regex.test(value);
    }
    return value === pattern;
  }

  /**
   * Setup default compliance policies.
   */
  private setupDefaultPolicies(): void {
    // SOC2: Separation of duties - dev cannot ship to prod
    this.compliancePolicies.push({
      id: 'soc2-separation-of-duties',
      name: 'SOC2 Separation of Duties',
      appliesTo: ['backend', 'frontend', 'orchestrator'],
      check: (skillId, args, agent) => {
        if (skillId === 'magneto.ship' && !args['draft']) {
          return false; // Non-draft ship blocked for devs
        }
        return true;
      },
      violationAction: 'block',
    });

    // Security: Security agent must review before ship
    this.compliancePolicies.push({
      id: 'security-review-required',
      name: 'Security Review Required',
      appliesTo: ['devops', 'backend'],
      check: (skillId, args, agent) => {
        if (skillId === 'magneto.ship') {
          // Would check if security review audit entry exists
          return true; // Simplified - real impl would check audit log
        }
        return true;
      },
      violationAction: 'escalate',
    });

    // Budget: Spending limits
    this.compliancePolicies.push({
      id: 'spending-limit',
      name: 'Agent Spending Limit',
      appliesTo: ['ceo', 'architect', 'backend', 'frontend', 'tester', 'devops', 'security', 'orchestrator', 'requirements', 'default'],
      check: (skillId, args, agent) => {
        // Would track spending against agent.spendingLimit
        return true;
      },
      violationAction: 'escalate',
    });
  }

  /**
   * Get governance report for all agents.
   */
  getGovernanceReport(): {
    totalAgents: number;
    agentsByRole: Record<AgentRole, number>;
    activeDelegations: number;
    complianceViolations: number;
  } {
    const agentsByRole: Record<string, number> = {};
    for (const [, perms] of this.agentPermissions) {
      agentsByRole[perms.role] = (agentsByRole[perms.role] || 0) + 1;
    }

    let activeDelegations = 0;
    const now = new Date().toISOString();
    for (const [, chains] of this.delegationChains) {
      activeDelegations += chains.filter((c) => !c.expiresAt || c.expiresAt > now).length;
    }

    return {
      totalAgents: this.agentPermissions.size,
      agentsByRole: agentsByRole as Record<AgentRole, number>,
      activeDelegations,
      complianceViolations: 0, // Would track from audit
    };
  }
}
