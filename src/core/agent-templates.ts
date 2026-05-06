/**
 * Agent Template System
 * 
 * Defines reusable agent configurations that can be loaded from files.
 * Templates allow users to pre-define agent settings, tools, permissions,
 * and prompts for common agent types.
 */

import * as fs from 'fs';
import * as path from 'path';
import { magnetoPath } from '../utils/paths';
import { logger } from '../utils/logger';
import { AgentConfig, AgentType } from './agent-types';

// ============================================================================
// Template Types
// ============================================================================

export interface AgentTemplate {
  name: string;
  description: string;
  type: AgentType;
  model?: string;
  costTier?: 'low' | 'medium' | 'high';
  executionMode?: 'parallel' | 'sync';
  tools?: string[];
  permissions?: {
    acceptEdits?: 'auto' | 'ask' | 'deny';
    filePatterns?: string[];
    canWriteFiles?: boolean;
    canExecuteCommands?: boolean;
  };
  isolation?: 'worktree' | 'none' | 'container';
  memory?: 'user' | 'project' | 'local' | 'session';
  background?: boolean;
  maxTurns?: number;
  effort?: 'low' | 'medium' | 'high' | 'xhigh';
  timeout?: number;
  systemPrompt?: string;
  // Template-specific fields
  templateId?: string;
  version?: string;
  author?: string;
}

export interface TemplateMetadata {
  id: string;
  name: string;
  description: string;
  type: AgentType;
  filePath: string;
  lastModified: Date;
}

// ============================================================================
// Template Manager
// ============================================================================

export class TemplateManager {
  private projectRoot: string;
  private templatesDir: string;
  private cache: Map<string, AgentTemplate> = new Map();
  private metadata: Map<string, TemplateMetadata> = new Map();

  constructor(projectRoot: string) {
    this.projectRoot = projectRoot;
    this.templatesDir = magnetoPath(projectRoot, 'agent-templates');
    this.loadTemplates();
  }

  /**
   * Load all templates from the agent-templates directory
   */
  private loadTemplates(): void {
    try {
      if (!fs.existsSync(this.templatesDir)) {
        fs.mkdirSync(this.templatesDir, { recursive: true });
        logger.info(`Created agent templates directory: ${this.templatesDir}`);
        return;
      }

      const files = fs.readdirSync(this.templatesDir);
      
      for (const file of files) {
        if (file.endsWith('.json') || file.endsWith('.yaml') || file.endsWith('.yml')) {
          this.loadTemplateFile(path.join(this.templatesDir, file));
        }
      }

      logger.info(`Loaded ${this.cache.size} agent templates`);
    } catch (err) {
      logger.warn(`Failed to load templates: ${err}`);
    }
  }

  /**
   * Load a single template file
   */
  private loadTemplateFile(filePath: string): void {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const ext = path.extname(filePath);
      
      let template: AgentTemplate;
      
      if (ext === '.json') {
        template = JSON.parse(content);
      } else if (ext === '.yaml' || ext === '.yml') {
        // For YAML support, would need a YAML parser
        // For now, skip YAML files
        logger.warn(`YAML support not yet implemented: ${filePath}`);
        return;
      } else {
        return;
      }

      // Validate template
      if (!template.name || !template.type) {
        logger.warn(`Invalid template missing name or type: ${filePath}`);
        return;
      }

      // Generate template ID from filename
      const templateId = path.basename(filePath, ext);
      template.templateId = templateId;

      // Cache template
      this.cache.set(templateId, template);
      this.metadata.set(templateId, {
        id: templateId,
        name: template.name,
        description: template.description || '',
        type: template.type,
        filePath,
        lastModified: fs.statSync(filePath).mtime,
      });

      logger.debug(`Loaded template: ${templateId}`);
    } catch (err) {
      logger.warn(`Failed to load template ${filePath}: ${err}`);
    }
  }

  /**
   * Get a template by ID
   */
  getTemplate(templateId: string): AgentTemplate | undefined {
    return this.cache.get(templateId);
  }

  /**
   * Get all templates
   */
  getAllTemplates(): AgentTemplate[] {
    return Array.from(this.cache.values());
  }

  /**
   * Get templates by type
   */
  getTemplatesByType(type: AgentType): AgentTemplate[] {
    return this.getAllTemplates().filter(t => t.type === type);
  }

  /**
   * Get template metadata
   */
  getTemplateMetadata(): TemplateMetadata[] {
    return Array.from(this.metadata.values());
  }

  /**
   * Convert template to AgentConfig
   */
  templateToConfig(template: AgentTemplate, overrides: Partial<AgentConfig> = {}): AgentConfig {
    // Merge permissions with defaults
    const permissions = overrides.permissions || template.permissions;
    const finalPermissions = {
      acceptEdits: permissions?.acceptEdits || 'ask',
      filePatterns: permissions?.filePatterns,
      canWriteFiles: permissions?.canWriteFiles ?? false,
      canExecuteCommands: permissions?.canExecuteCommands ?? true,
    };

    const config: AgentConfig = {
      name: overrides.name || template.name,
      description: overrides.description || template.description,
      type: overrides.type || template.type,
      model: overrides.model || template.model,
      costTier: overrides.costTier || template.costTier || 'medium',
      executionMode: overrides.executionMode || template.executionMode,
      tools: overrides.tools || template.tools || ['Read', 'Glob', 'Grep'],
      permissions: finalPermissions,
      isolation: overrides.isolation || template.isolation || 'worktree',
      memory: overrides.memory || template.memory || 'project',
      background: overrides.background !== undefined ? overrides.background : template.background || false,
      maxTurns: overrides.maxTurns || template.maxTurns || 50,
      effort: overrides.effort || template.effort || 'medium',
      timeout: overrides.timeout || template.timeout,
      systemPrompt: overrides.systemPrompt || template.systemPrompt || `You are a ${template.type} agent. Your job is to ${template.description}.`,
    };

    return config;
  }

  /**
   * Save a template
   */
  saveTemplate(template: AgentTemplate, filename?: string): string {
    const templateId = filename || template.templateId || template.name.toLowerCase().replace(/\s+/g, '-');
    const filePath = path.join(this.templatesDir, `${templateId}.json`);
    
    template.templateId = templateId;
    
    fs.writeFileSync(filePath, JSON.stringify(template, null, 2));
    
    // Reload templates
    this.loadTemplateFile(filePath);
    
    logger.info(`Saved template: ${templateId}`);
    return templateId;
  }

  /**
   * Delete a template
   */
  deleteTemplate(templateId: string): boolean {
    const metadata = this.metadata.get(templateId);
    if (!metadata) {
      return false;
    }

    fs.unlinkSync(metadata.filePath);
    this.cache.delete(templateId);
    this.metadata.delete(templateId);
    
    logger.info(`Deleted template: ${templateId}`);
    return true;
  }

  /**
   * Reload all templates
   */
  reloadTemplates(): void {
    this.cache.clear();
    this.metadata.clear();
    this.loadTemplates();
  }
}

// ============================================================================
// Factory
// ============================================================================

let templateManagerInstance: TemplateManager | null = null;

export function createTemplateManager(projectRoot: string): TemplateManager {
  if (!templateManagerInstance) {
    templateManagerInstance = new TemplateManager(projectRoot);
  }
  return templateManagerInstance;
}

export function getTemplateManager(): TemplateManager | null {
  return templateManagerInstance;
}
