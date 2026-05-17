// @ts-nocheck
/**
 * index.ts - Main entry point for Magneto Paperclip Plugin.
 * 
 * This plugin bridges Magneto AI's 24 power skills into the Paperclip
 * agent orchestration platform, enabling:
 *   - Tool registration: All Magneto skills as Paperclip tools
 *   - Audit sync: Tamper-evident audit log flowing to Paperclip Activity
 *   - Cost tracking: LLM usage reporting for budget control
 * 
 * Usage in Paperclip:
 *   plugins:
 *     - name: '@magneto/paperclip-plugin'
 *       config:
 *         magnetoPath: 'magneto'
 *         defaultSprintId: '{{company.sprint}}'
 *         syncAudit: true
 */

import { MagnetoToolProvider, MagnetoToolProviderOptions } from './tool-provider.js';
import { AuditBridge, AuditBridgeOptions } from './audit-bridge.js';
import { PaperclipHost, PaperclipPlugin } from './types.js';
import { MAGNETO_SKILLS, getSkillsByCategory } from './skills.js';

export interface MagnetoPluginConfig {
  /** Path to magneto CLI executable */
  magnetoPath?: string;
  /** Default sprint ID for artifacts */
  defaultSprintId?: string;
  /** Enable audit log sync to Paperclip Activity */
  syncAudit?: boolean;
  /** Audit sync interval in milliseconds */
  auditSyncIntervalMs?: number;
  /** Company ID for audit entries */
  companyId?: string;
  /** Only register specific skills (default: all) */
  skillFilter?: string[];
  /** Verbose logging */
  verbose?: boolean;
}

/**
 * Main Paperclip plugin entry point.
 */
const magnetoPlugin: PaperclipPlugin = async (host: PaperclipHost) => {
  // Load configuration from Paperclip host
  const config: MagnetoPluginConfig = {
    magnetoPath: host.config.get<string>('magnetoPath') || 'magneto',
    defaultSprintId: host.config.get<string>('defaultSprintId'),
    syncAudit: host.config.get<boolean>('syncAudit') ?? true,
    auditSyncIntervalMs: host.config.get<number>('auditSyncIntervalMs') || 30000,
    companyId: host.config.get<string>('companyId'),
    skillFilter: host.config.get<string[]>('skillFilter'),
    verbose: host.config.get<boolean>('verbose') || false,
  };

  if (config.verbose) {
    console.log('[Magneto Plugin] Initializing with config:', {
      ...config,
      skills: config.skillFilter || 'all',
    });
  }

  // ─── Register Tools ───────────────────────────────────────────────────────
  const toolOptions: MagnetoToolProviderOptions = {
    magnetoPath: config.magnetoPath,
    defaultSprintId: config.defaultSprintId,
    verbose: config.verbose,
  };

  const toolProvider = new MagnetoToolProvider(host, toolOptions);

  if (config.skillFilter && config.skillFilter.length > 0) {
    // Register only specified skills
    for (const skillId of config.skillFilter) {
      const success = toolProvider.registerSkill(skillId);
      if (!success) {
        console.warn(`[Magneto Plugin] Failed to register skill: ${skillId}`);
      }
    }
  } else {
    // Register all 24 skills
    toolProvider.registerAll();
  }

  console.log(`[Magneto Plugin] Registered ${toolProvider.getRegisteredTools().length} tools`);

  // ─── Start Audit Bridge ───────────────────────────────────────────────────
  let auditBridge: AuditBridge | undefined;
  
  if (config.syncAudit) {
    const auditOptions: AuditBridgeOptions = {
      auditLogPath: '.magneto/audit.jsonl',
      syncIntervalMs: config.auditSyncIntervalMs,
      companyId: config.companyId,
      verbose: config.verbose,
    };

    auditBridge = new AuditBridge(host, auditOptions);
    auditBridge.start();

    console.log('[Magneto Plugin] Audit bridge started');
  }

  // ─── Register Event Handlers ───────────────────────────────────────────────
  
  // Handle shutdown gracefully
  host.events.subscribe('system.shutdown', () => {
    if (config.verbose) {
      console.log('[Magneto Plugin] Shutting down...');
    }
    
    toolProvider.unregisterAll();
    auditBridge?.stop();
  });

  // Expose plugin API for other plugins
  const api = {
    toolProvider,
    auditBridge,
    skills: MAGNETO_SKILLS,
    getSkillsByCategory,
    
    // Helper to invoke Magneto skills programmatically
    async invoke(skillId: string, args: Record<string, unknown>, context: any) {
      const tool = toolProvider.getRegisteredTools().find((id) => id === skillId);
      if (!tool) {
        throw new Error(`Skill not registered: ${skillId}`);
      }
      // Actual invocation would require getting the tool definition
      // This is a simplified API
      return { skillId, args, status: 'queued' };
    },
  };

  // Store API in host config for inter-plugin access
  host.config.set('magneto.api', api);

  if (config.verbose) {
    console.log('[Magneto Plugin] Initialization complete');
  }
};

// ─── Exports ─────────────────────────────────────────────────────────────────

export default magnetoPlugin;
export { MagnetoToolProvider, MagnetoToolProviderOptions } from './tool-provider.js';
export { AuditBridge, AuditBridgeOptions } from './audit-bridge.js';
export { ApprovalBridge, ApprovalBridgeOptions, RiskAssessment, GovernanceDecision } from './approval-bridge.js';
export { AgentGovernance, AgentGovernanceOptions, AgentPermissions, AgentRole, CompliancePolicy, DelegationChain } from './agent-governance.js';
export { MAGNETO_SKILLS, getSkillById, getSkillsByCategory } from './skills.js';
export type {
  MagnetoSkill,
  SkillArgument,
  MagnetoAuditEvent,
  PaperclipHost,
  ToolDefinition,
  InvocationContext,
  ToolResult,
} from './types.js';

// Re-export all types for consumers
export * from './types.js';
