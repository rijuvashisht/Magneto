import * as fs from 'fs';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { logger } from '../utils/logger';
import { getTemplatesDir, magnetoPath } from '../utils/paths';
import { ensureDir, fileExists, copyDir, writeJson, readJson } from '../utils/fs';

export interface Adapter {
  name: string;
  version: string;
  description: string;
  inputPath: string;
  outputMapping: Record<string, string>;
}

export interface GraphifyAdapter extends Adapter {
  graphPath: string;
  memoryMode: 'internal-first' | 'external-first';
}

export async function loadAdapters(projectRoot: string, adapterName: string): Promise<void> {
  const templatesDir = getTemplatesDir();
  const adapterSourceDir = path.join(templatesDir, 'power-packs', 'adapters', adapterName);

  if (!fileExists(adapterSourceDir)) {
    logger.warn(`Adapter template not found: ${adapterName}`);
    return;
  }

  const destDir = magnetoPath(projectRoot, 'adapters', adapterName);
  ensureDir(destDir);
  copyDir(adapterSourceDir, destDir);

  // Adapter-specific post-install wiring
  if (adapterName === 'openclaw') {
    await wireOpenClawAdapter(projectRoot, adapterSourceDir);
  }
  if (adapterName === 'claude') {
    await wireClaudeAdapter(projectRoot, adapterSourceDir);
  }
  if (adapterName === 'antigravity') {
    await wireAntigravityAdapter(projectRoot, adapterSourceDir);
  }
  if (adapterName === 'manus') {
    await wireManusAdapter(projectRoot, adapterSourceDir);
  }
  if (adapterName === 'graphify') {
    await wireGraphifyAdapter(projectRoot, adapterSourceDir);
  }

  // Update config
  await updateConfigWithAdapter(projectRoot, adapterName);

  logger.debug(`Loaded adapter: ${adapterName}`);
}

async function wireOpenClawAdapter(projectRoot: string, adapterSourceDir: string): Promise<void> {
  // Write SKILL.md into .openclaw/skills/ — this is where OpenClaw reads agent skills from
  const skillSrc = path.join(adapterSourceDir, 'magneto.SKILL.md');
  const skillDestDir = path.join(projectRoot, '.openclaw', 'skills');
  const skillDest = path.join(skillDestDir, 'magneto.SKILL.md');

  if (fileExists(skillSrc)) {
    ensureDir(skillDestDir);
    fs.copyFileSync(skillSrc, skillDest);
    logger.info(`OpenClaw skill written → .openclaw/skills/magneto.SKILL.md`);
  }

  // Write minimal openclaw adapter config into .openclaw/
  const openclawConfigDir = path.join(projectRoot, '.openclaw');
  ensureDir(openclawConfigDir);
  writeJson(path.join(openclawConfigDir, 'magneto-adapter.json'), {
    magnetoCommand: 'magneto',
    taskDir: 'tasks/',
    skillFile: '.openclaw/skills/magneto.SKILL.md',
    installedAt: new Date().toISOString(),
    docs: 'https://github.com/rijuvashisht/Magneto',
  });

  logger.info('OpenClaw adapter wired. Restart your OpenClaw gateway to load the Magneto skill.');
  logger.info('Docs: https://docs.openclaw.ai/tools/skills');
}

async function wireClaudeAdapter(projectRoot: string, adapterSourceDir: string): Promise<void> {
  // Claude Code reads from .claude/ directory
  const claudeDir = path.join(projectRoot, '.claude');
  const claudeSkillsDir = path.join(claudeDir, 'skills', 'magneto');

  // Copy CLAUDE.md to .claude/CLAUDE.md
  const claudeMdSrc = path.join(adapterSourceDir, 'CLAUDE.md');
  const claudeMdDest = path.join(claudeDir, 'CLAUDE.md');

  if (fileExists(claudeMdSrc)) {
    ensureDir(claudeDir);
    fs.copyFileSync(claudeMdSrc, claudeMdDest);
    logger.info(`Claude instructions written → .claude/CLAUDE.md`);
  }

  // Copy SKILL.md to .claude/skills/magneto/SKILL.md
  const skillSrc = path.join(adapterSourceDir, 'skills', 'magneto', 'SKILL.md');
  const skillDest = path.join(claudeSkillsDir, 'SKILL.md');

  if (fileExists(skillSrc)) {
    ensureDir(claudeSkillsDir);
    fs.copyFileSync(skillSrc, skillDest);
    logger.info(`Claude skill written → .claude/skills/magneto/SKILL.md`);
  }

  // Write adapter config
  writeJson(path.join(claudeDir, 'magneto-adapter.json'), {
    magnetoCommand: 'magneto',
    taskDir: 'tasks/',
    skillFile: '.claude/skills/magneto/SKILL.md',
    installedAt: new Date().toISOString(),
    docs: 'https://github.com/rijuvashisht/Magneto',
  });

  logger.info('Claude Code adapter wired.');
  logger.info('Claude will now recognize /magneto commands.');
  logger.info('Try: /magneto analyze');
}

async function wireAntigravityAdapter(projectRoot: string, adapterSourceDir: string): Promise<void> {
  // Google Antigravity reads from .agents/ directory
  const agentsDir = path.join(projectRoot, '.agents');
  const agentsMagnetoDir = path.join(agentsDir, 'magneto');
  const agentsSkillsDir = path.join(agentsDir, 'skills', 'magneto');

  // Copy ANTIGRAVITY.md to .agents/magneto/ANTIGRAVITY.md
  const antigravityMdSrc = path.join(adapterSourceDir, 'ANTIGRAVITY.md');
  const antigravityMdDest = path.join(agentsMagnetoDir, 'ANTIGRAVITY.md');

  if (fileExists(antigravityMdSrc)) {
    ensureDir(agentsMagnetoDir);
    fs.copyFileSync(antigravityMdSrc, antigravityMdDest);
    logger.info(`Antigravity instructions written → .agents/magneto/ANTIGRAVITY.md`);
  }

  // Copy SKILL.md to .agents/skills/magneto/SKILL.md
  const skillSrc = path.join(adapterSourceDir, 'skills', 'magneto', 'SKILL.md');
  const skillDest = path.join(agentsSkillsDir, 'SKILL.md');

  if (fileExists(skillSrc)) {
    ensureDir(agentsSkillsDir);
    fs.copyFileSync(skillSrc, skillDest);
    logger.info(`Antigravity skill written → .agents/skills/magneto/SKILL.md`);
  }

  // Write adapter config
  writeJson(path.join(agentsDir, 'magneto-adapter.json'), {
    magnetoCommand: 'magneto',
    taskDir: 'tasks/',
    skillFile: '.agents/skills/magneto/SKILL.md',
    installedAt: new Date().toISOString(),
    docs: 'https://github.com/rijuvashisht/Magneto',
  });

  logger.info('Antigravity adapter wired.');
  logger.info('Try: /magneto-analyze');
}

async function wireManusAdapter(projectRoot: string, adapterSourceDir: string): Promise<void> {
  // Manus uses API-based integration
  const manusAdapterDir = magnetoPath(projectRoot, 'adapters', 'manus');
  ensureDir(manusAdapterDir);

  // Copy MANUS.md to .magneto/adapters/manus/MANUS.md
  const manusMdSrc = path.join(adapterSourceDir, 'MANUS.md');
  const manusMdDest = path.join(manusAdapterDir, 'MANUS.md');

  if (fileExists(manusMdSrc)) {
    fs.copyFileSync(manusMdSrc, manusMdDest);
    logger.info(`Manus instructions written → .magneto/adapters/manus/MANUS.md`);
  }

  // Copy template config if no config exists
  const configSrc = path.join(adapterSourceDir, 'config.template.json');
  const configDest = path.join(manusAdapterDir, 'config.json');

  if (fileExists(configSrc) && !fileExists(configDest)) {
    const configTemplate = readJson<Record<string, unknown>>(configSrc);
    configTemplate.installedAt = new Date().toISOString();
    writeJson(configDest, configTemplate);
    logger.info(`Manus config template → .magneto/adapters/manus/config.json`);
    logger.warn('IMPORTANT: Edit config.json and add your MANUS_API_KEY');
  }

  logger.info('Manus adapter wired.');
  logger.info('Configure API key in .magneto/adapters/manus/config.json');
}

export function loadGraphifyData(projectRoot: string): Record<string, unknown> | null {
  const graphPath = path.join(projectRoot, '.graphify-out', 'graph.json');
  if (!fileExists(graphPath)) {
    logger.debug('No Graphify graph.json found');
    return null;
  }

  try {
    const graph = readJson<Record<string, unknown>>(graphPath);
    logger.debug('Loaded Graphify graph data');
    return mapGraphToMemory(graph);
  } catch {
    logger.warn('Failed to parse Graphify graph.json');
    return null;
  }
}

function mapGraphToMemory(graph: Record<string, unknown>): Record<string, unknown> {
  return {
    source: 'graphify',
    nodes: graph.nodes || [],
    edges: graph.edges || [],
    metadata: graph.metadata || {},
    importedAt: new Date().toISOString(),
  };
}

async function updateConfigWithAdapter(projectRoot: string, adapterName: string): Promise<void> {
  const configPath = magnetoPath(projectRoot, 'magneto.config.json');
  if (!fileExists(configPath)) return;

  try {
    const config = readJson<Record<string, unknown>>(configPath);
    const adapters = (config.adapters as string[]) || [];
    if (!adapters.includes(adapterName)) {
      adapters.push(adapterName);
      config.adapters = adapters;
      writeJson(configPath, config);
    }
  } catch {
    logger.warn('Failed to update config with adapter');
  }
}

// ─── Graphify Adapter with Python Sidecar ───────────────────────────────────

interface SidecarRequest {
  jsonrpc: '2.0';
  method: string;
  params: Record<string, unknown>;
  id: number;
}

interface SidecarResponse {
  jsonrpc: '2.0';
  result?: unknown;
  error?: { code: number; message: string };
  id: number | null;
}

let graphifySidecar: ChildProcess | null = null;
let requestId = 0;
const pendingRequests = new Map<number, { resolve: (value: unknown) => void; reject: (reason: Error) => void }>();

async function wireGraphifyAdapter(projectRoot: string, adapterSourceDir: string): Promise<void> {
  const graphifyDir = magnetoPath(projectRoot, 'adapters', 'graphify');
  ensureDir(graphifyDir);

  // Copy Python sidecar files
  const pythonSrcDir = path.join(adapterSourceDir, 'python');
  const pythonDestDir = path.join(graphifyDir, 'python');

  if (fileExists(pythonSrcDir)) {
    ensureDir(pythonDestDir);
    copyDir(pythonSrcDir, pythonDestDir);
    logger.info(`Graphify Python sidecar copied to ${pythonDestDir}`);
  }

  // Check Python availability
  const pythonAvailable = await detectPython(pythonDestDir);

  // Write adapter config
  writeJson(path.join(graphifyDir, 'magneto-adapter.json'), {
    magnetoCommand: 'magneto',
    installedAt: new Date().toISOString(),
    pythonAvailable,
    sidecar: {
      enabled: true,
      pythonModule: 'sidecar_server.py',
      autoInstallDeps: true,
    },
    docs: 'https://github.com/rijuvashisht/Magneto',
  });

  if (pythonAvailable) {
    logger.info('Graphify adapter wired with Python sidecar (Leiden + hyperedges)');
    logger.info('Capabilities: detectCommunities, detectHyperedges, analyzeGraph');
  } else {
    logger.warn('Python/leidenalg not available. Graphify will use native Louvain fallback.');
    logger.info('To enable full features: pip install -r python/requirements.txt');
  }
}

async function detectPython(pythonDir: string): Promise<boolean> {
  return new Promise((resolve) => {
    const python = spawn('python3', ['-c', 'import leidenalg, igraph; print("ok")'], {
      cwd: pythonDir,
      timeout: 5000,
    });

    let output = '';
    python.stdout?.on('data', (data) => { output += data; });

    python.on('close', (code) => {
      resolve(code === 0 && output.includes('ok'));
    });

    python.on('error', () => {
      resolve(false);
    });
  });
}

async function installPythonDeps(pythonDir: string): Promise<boolean> {
  return new Promise((resolve) => {
    logger.info('Installing Python dependencies for Graphify...');
    const pip = spawn('pip3', ['install', '-r', 'requirements.txt'], {
      cwd: pythonDir,
      timeout: 60000,
    });

    pip.on('close', (code) => {
      if (code === 0) {
        logger.success('Python dependencies installed');
        resolve(true);
      } else {
        logger.error('Failed to install Python dependencies');
        resolve(false);
      }
    });

    pip.on('error', () => {
      logger.error('Could not run pip3');
      resolve(false);
    });
  });
}

export async function ensureGraphifySidecar(projectRoot: string): Promise<boolean> {
  if (graphifySidecar && !graphifySidecar.killed) {
    return true;
  }

  const pythonDir = magnetoPath(projectRoot, 'adapters', 'graphify', 'python');
  const sidecarPath = path.join(pythonDir, 'sidecar_server.py');

  if (!fileExists(sidecarPath)) {
    logger.debug('Graphify sidecar not found');
    return false;
  }

  // Try to install deps if needed
  const pythonAvailable = await detectPython(pythonDir);
  if (!pythonAvailable) {
    const installed = await installPythonDeps(pythonDir);
    if (!installed) {
      return false;
    }
  }

  // Spawn sidecar
  graphifySidecar = spawn('python3', ['sidecar_server.py'], {
    cwd: pythonDir,
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  if (!graphifySidecar.stdin || !graphifySidecar.stdout) {
    logger.error('Failed to spawn Graphify sidecar');
    return false;
  }

  // Handle responses
  const rl = require('readline').createInterface({
    input: graphifySidecar.stdout,
    crlfDelay: Infinity,
  });

  rl.on('line', (line: string) => {
    try {
      const response = JSON.parse(line) as SidecarResponse;
      const pending = pendingRequests.get(response.id as number);
      if (pending) {
        pendingRequests.delete(response.id as number);
        if (response.error) {
          pending.reject(new Error(response.error.message));
        } else {
          pending.resolve(response.result);
        }
      }
    } catch {
      // Ignore non-JSON lines
    }
  });

  graphifySidecar.on('error', (err) => {
    logger.error('Graphify sidecar error:', err);
    graphifySidecar = null;
  });

  graphifySidecar.on('exit', () => {
    graphifySidecar = null;
  });

  // Health check
  try {
    const health = await callSidecar('health', {});
    if (health && (health as Record<string, unknown>).status === 'healthy') {
      logger.debug('Graphify sidecar healthy');
      return true;
    }
  } catch {
    graphifySidecar?.kill();
    graphifySidecar = null;
    return false;
  }

  return false;
}

export function callSidecar(method: string, params: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    if (!graphifySidecar || graphifySidecar.killed || !graphifySidecar.stdin) {
      reject(new Error('Graphify sidecar not running'));
      return;
    }

    const id = ++requestId;
    const request: SidecarRequest = {
      jsonrpc: '2.0',
      method,
      params,
      id,
    };

    pendingRequests.set(id, { resolve, reject });

    // Timeout after 30 seconds
    setTimeout(() => {
      if (pendingRequests.has(id)) {
        pendingRequests.delete(id);
        reject(new Error(`Sidecar request timeout: ${method}`));
      }
    }, 30000);

    graphifySidecar.stdin.write(JSON.stringify(request) + '\n');
  });
}

export function stopGraphifySidecar(): void {
  if (graphifySidecar && !graphifySidecar.killed) {
    graphifySidecar.kill();
    graphifySidecar = null;
  }
}
