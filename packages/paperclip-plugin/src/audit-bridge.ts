/**
 * audit-bridge.ts - Syncs Magneto's tamper-evident audit log to Paperclip Activity.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  PaperclipHost,
  PluginEvent,
  MagnetoAuditEvent,
  ActivityEntry,
} from './types';

export interface AuditBridgeOptions {
  /** Path to magneto audit log (default: .magneto/audit.jsonl) */
  auditLogPath?: string;
  /** Sync interval in ms (default: 30000) */
  syncIntervalMs?: number;
  /** Company ID to tag entries with */
  companyId?: string;
  /** Enable verbose logging */
  verbose?: boolean;
}

export class AuditBridge {
  private host: PaperclipHost;
  private options: AuditBridgeOptions;
  private lastSeq: number = -1;
  private syncTimer?: NodeJS.Timeout;
  private isRunning: boolean = false;

  constructor(host: PaperclipHost, options: AuditBridgeOptions = {}) {
    this.host = host;
    this.options = {
      auditLogPath: '.magneto/audit.jsonl',
      syncIntervalMs: 30000,
      verbose: false,
      ...options,
    };
  }

  /**
   * Start periodic sync of audit log to Paperclip activity.
   */
  start(): void {
    if (this.isRunning) return;
    
    this.isRunning = true;
    
    // Initial sync
    this.sync();
    
    // Schedule periodic syncs
    this.syncTimer = setInterval(() => {
      this.sync();
    }, this.options.syncIntervalMs);

    if (this.options.verbose) {
      console.log('[Magneto AuditBridge] Started sync');
    }
  }

  /**
   * Stop the sync process.
   */
  stop(): void {
    this.isRunning = false;
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = undefined;
    }
  }

  /**
   * Perform one sync cycle.
   */
  sync(): void {
    try {
      const events = this.readAuditLog();
      const newEvents = events.filter((e) => e.seq > this.lastSeq);

      if (newEvents.length === 0) return;

      for (const event of newEvents) {
        this.emitToPaperclip(event);
        this.lastSeq = Math.max(this.lastSeq, event.seq);
      }

      if (this.options.verbose && newEvents.length > 0) {
        console.log(`[Magneto AuditBridge] Synced ${newEvents.length} events`);
      }
    } catch (error) {
      console.error('[Magneto AuditBridge] Sync failed:', error);
    }
  }

  /**
   * Force immediate sync of all pending events.
   */
  async syncNow(): Promise<number> {
    return new Promise((resolve) => {
      this.sync();
      resolve(this.lastSeq);
    });
  }

  /**
   * Read Magneto audit log from disk.
   */
  private readAuditLog(): MagnetoAuditEvent[] {
    const logPath = this.options.auditLogPath!;
    
    if (!fs.existsSync(logPath)) {
      return [];
    }

    const raw = fs.readFileSync(logPath, 'utf-8');
    const lines = raw.split('\n').filter((l) => l.trim().length > 0);

    return lines.map((line) => {
      try {
        return JSON.parse(line) as MagnetoAuditEvent;
      } catch {
        return null;
      }
    }).filter((e): e is MagnetoAuditEvent => e !== null);
  }

  /**
   * Convert Magneto audit event to Paperclip activity entry.
   */
  private emitToPaperclip(event: MagnetoAuditEvent): void {
    const entry: ActivityEntry = {
      actor: event.actor,
      action: `magneto.${event.skill}.${event.action}`,
      payload: {
        seq: event.seq,
        skill: event.skill,
        action: event.action,
        payload: event.payload,
        hash: event.hash,
        prevHash: event.prevHash,
      },
      timestamp: event.ts,
      companyId: this.options.companyId,
    };

    // Add sprint ID if present
    if (event.sprintId) {
      (entry.payload as any).sprintId = event.sprintId;
    }

    this.host.activity.emit(entry);

    // Also emit as event for real-time subscribers
    this.host.events.emit({
      type: 'magneto.audit',
      payload: event,
      timestamp: event.ts,
      source: 'magneto-audit-bridge',
    });
  }

  /**
   * Get current sync status.
   */
  getStatus(): { isRunning: boolean; lastSeq: number } {
    return {
      isRunning: this.isRunning,
      lastSeq: this.lastSeq,
    };
  }

  /**
   * Manually push a Magneto audit event to Paperclip.
   * Useful for testing or one-off syncs.
   */
  pushEvent(event: MagnetoAuditEvent): void {
    this.emitToPaperclip(event);
    this.lastSeq = Math.max(this.lastSeq, event.seq);
  }

  /**
   * Subscribe to Magneto audit events in real-time.
   */
  subscribe(handler: (event: MagnetoAuditEvent) => void): { unsubscribe: () => void } {
    const subscription = this.host.events.subscribe('magneto.audit', (event: PluginEvent) => {
      handler(event.payload as MagnetoAuditEvent);
    });

    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  }
}
