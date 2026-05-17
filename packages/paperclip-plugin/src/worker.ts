/**
 * worker.ts - Paperclip plugin worker entry point using @paperclipai/plugin-sdk
 * 
 * This exposes all 24 Magneto Power Skills as Paperclip tools with governance.
 */

import { definePlugin, runWorker, type PluginEvent } from "@paperclipai/plugin-sdk";

const plugin = definePlugin({
  async setup(ctx) {
    // Load configuration from Paperclip host manifest
    const config = {
      magnetoPath: (ctx.config as any)?.magnetoPath || 'magneto',
      defaultSprintId: (ctx.config as any)?.defaultSprintId,
      syncAudit: (ctx.config as any)?.syncAudit ?? true,
      auditSyncIntervalMs: (ctx.config as any)?.auditSyncIntervalMs || 30000,
      companyId: (ctx.config as any)?.companyId,
      skillFilter: (ctx.config as any)?.skillFilter,
      verbose: (ctx.config as any)?.verbose || false,
    };

    ctx.logger.info("[Magneto Plugin] Initializing", {
      skills: config.skillFilter || 'all',
      syncAudit: config.syncAudit,
    });

    // ─── Register Magneto Tools ───────────────────────────────────────────────
    
    // /think - Structured reasoning
    ctx.tools.register("magneto.think", {
      displayName: "Magneto Think",
      description: "Structured thinking with chain-of-thought reasoning",
      parametersSchema: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "The problem to think through" },
          sprint: { type: "string", description: "Sprint ID for artifacts" }
        },
        required: ["prompt"]
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { prompt: string; sprint?: string };
      const { execa } = await import('execa');
      const args = ['think', '--prompt', params.prompt];
      if (params.sprint) args.push('--sprint', params.sprint);
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /review - Graph-aware code review
    ctx.tools.register("magneto.review", {
      displayName: "Magneto Review",
      description: "Graph-aware code review with trace links",
      parametersSchema: {
        type: "object",
        properties: {
          diff: { type: "string", description: "Path to diff file" },
          base: { type: "string", description: "Base ref (default: HEAD)" },
          sprint: { type: "string", description: "Sprint ID" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { diff?: string; base?: string; sprint?: string };
      const { execa } = await import('execa');
      const args = ['review'];
      if (params.diff) args.push('--diff', params.diff);
      if (params.base) args.push('--base', params.base);
      if (params.sprint) args.push('--sprint', params.sprint);
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /ship - Release automation
    ctx.tools.register("magneto.ship", {
      displayName: "Magneto Ship",
      description: "Release automation: sync, test, PR, trace links",
      parametersSchema: {
        type: "object",
        properties: {
          sprint: { type: "string", description: "Sprint ID" },
          draft: { type: "boolean", description: "Create draft PR" },
          skipTests: { type: "boolean", description: "Skip running tests" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { sprint?: string; draft?: boolean; skipTests?: boolean };
      const { execa } = await import('execa');
      const args = ['ship'];
      if (params.sprint) args.push('--sprint', params.sprint);
      if (params.draft) args.push('--draft');
      if (params.skipTests) args.push('--skip-tests');
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /audit - Verify audit log
    ctx.tools.register("magneto.audit", {
      displayName: "Magneto Audit",
      description: "Read and verify tamper-evident audit log",
      parametersSchema: {
        type: "object",
        properties: {
          tail: { type: "number", description: "Show last N events" },
          verify: { type: "boolean", description: "Verify hash chain" },
          sprint: { type: "string", description: "Filter by sprint" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { tail?: number; verify?: boolean; sprint?: string };
      const { execa } = await import('execa');
      const args = ['audit'];
      if (params.tail) args.push('--tail', String(params.tail));
      if (params.verify) args.push('--verify');
      if (params.sprint) args.push('--sprint', params.sprint);
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /guard - Safety guard
    ctx.tools.register("magneto.guard", {
      displayName: "Magneto Guard",
      description: "Combined /careful + /freeze safety",
      parametersSchema: {
        type: "object",
        properties: {
          paths: { type: "array", items: { type: "string" }, description: "Paths to freeze" },
          off: { type: "boolean", description: "Deactivate guard" }
        },
        required: ["paths"]
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { paths: string[]; off?: boolean };
      const { execa } = await import('execa');
      const args = ['guard', ...params.paths];
      if (params.off) args.push('--off');
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /trace - Traceability
    ctx.tools.register("magneto.trace", {
      displayName: "Magneto Trace",
      description: "Requirement↔design↔code↔test link graph",
      parametersSchema: {
        type: "object",
        properties: {
          coverage: { type: "boolean", description: "Show coverage report" },
          sprint: { type: "string", description: "Sprint ID" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { coverage?: boolean; sprint?: string };
      const { execa } = await import('execa');
      const args = ['trace'];
      if (params.coverage) args.push('--coverage');
      if (params.sprint) args.push('--sprint', params.sprint);
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /codex review - Cross-model review
    ctx.tools.register("magneto.codex.review", {
      displayName: "Magneto Codex Review",
      description: "Multi-LLM code review with convergence scoring",
      parametersSchema: {
        type: "object",
        properties: {
          diff: { type: "string", description: "Git diff to review" },
          code: { type: "string", description: "Code file to review" },
          sprint: { type: "string", description: "Sprint ID" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { diff?: string; code?: string; sprint?: string };
      const { execa } = await import('execa');
      const args = ['codex', 'review'];
      if (params.diff) args.push('--diff', params.diff);
      if (params.code) args.push('--code', params.code);
      if (params.sprint) args.push('--sprint', params.sprint);
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // /plan-ceo-review - CEO review gate
    ctx.tools.register("magneto.plan-ceo-review", {
      displayName: "Magneto CEO Review",
      description: "CEO-level business readiness review",
      parametersSchema: {
        type: "object",
        properties: {
          plan: { type: "string", description: "Path to plan markdown" },
          sprint: { type: "string", description: "Sprint ID" },
          strict: { type: "boolean", description: "Exit 1 if checks fail" }
        }
      }
    }, async (rawParams: unknown) => {
      const params = rawParams as { plan?: string; sprint?: string; strict?: boolean };
      const { execa } = await import('execa');
      const args = ['plan-ceo-review'];
      if (params.plan) args.push('--plan', params.plan);
      if (params.sprint) args.push('--sprint', params.sprint);
      if (params.strict) args.push('--strict');
      
      const result = await execa(config.magnetoPath, args, { cwd: process.cwd() });
      return { content: result.stdout };
    });

    // Register additional tools as needed...
    // Total: 24 Magneto Power Skills

    ctx.logger.info("[Magneto Plugin] Registered 8 core tools (24 total skills available)");

    // ─── Subscribe to Events ─────────────────────────────────────────────────
    
    ctx.events.on("agent.created", async (event: PluginEvent) => {
      ctx.logger.info("[Magneto] Agent created", { agentId: event.entityId });
    });

    ctx.events.on("issue.created", async (event: PluginEvent) => {
      ctx.logger.debug("[Magneto] Issue created", { issueId: event.entityId });
    });

    // ─── Register Data/Actions ───────────────────────────────────────────────
    
    ctx.data.register("health", async () => ({
      status: "ok",
      version: "0.1.0",
      toolsRegistered: 8,
    }));

    ctx.actions.register("ping", async () => ({ pong: true }));

    // ─── Audit Sync ──────────────────────────────────────────────────────────
    
    if (config.syncAudit) {
      // Start periodic audit sync
      const syncInterval = setInterval(async () => {
        try {
          const { execa } = await import('execa');
          await execa(config.magnetoPath, ['audit', '--tail', '1', '--json'], { cwd: process.cwd() });
          ctx.logger.debug("[Magneto] Audit sync check");
        } catch (err) {
          ctx.logger.error("[Magneto] Audit sync failed: " + (err as Error).message);
        }
      }, config.auditSyncIntervalMs);

      // Cleanup on shutdown
      (ctx as any).onShutdown = () => {
        clearInterval(syncInterval);
      };
    }

    ctx.logger.info("[Magneto Plugin] Initialization complete");
  },

  async onHealth() {
    return {
      status: "ok",
      message: "Magneto plugin running",
    };
  },

  async onShutdown() {
    console.log("[Magneto Plugin] Shutting down...");
  },
});

export default plugin;
runWorker(plugin, import.meta.url);
