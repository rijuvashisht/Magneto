import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  getHostAdapter,
  detectAvailableHosts,
  verifySkillsAvailable,
  HOST_ADAPTERS,
  HostContext,
  isGstackInstalled,
  getGstackSuggestion,
} from '../../src/core/skill-hosts';
import {
  listSkills,
  hasSkill,
  getSkill,
  findMissingSkillFiles,
  resolveSkillLocation,
  skillsByCategory,
} from '../../src/core/skill-registry';

function makeTmpHome(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-home-'));
}

function makeTmpProject(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'magneto-proj-'));
  fs.mkdirSync(path.join(root, '.magneto'), { recursive: true });
  return root;
}

// ─── Skill Registry ────────────────────────────────────────────────────────────

describe('skill-registry', () => {
  it('lists all skills (24 in v1)', () => {
    const skills = listSkills();
    expect(skills.length).toBe(24);
  });

  it('each skill has a non-empty name, description, category, and role', () => {
    for (const skill of listSkills()) {
      expect(skill.name.length).toBeGreaterThan(0);
      expect(skill.description.length).toBeGreaterThan(0);
      expect(skill.category.length).toBeGreaterThan(0);
      expect(skill.role.length).toBeGreaterThan(0);
    }
  });

  it('hasSkill returns true for known skills', () => {
    expect(hasSkill('think')).toBe(true);
    expect(hasSkill('plan')).toBe(true);
    expect(hasSkill('careful')).toBe(true);
    expect(hasSkill('nonexistent')).toBe(false);
  });

  it('getSkill throws for unknown skills', () => {
    expect(() => getSkill('imaginary')).toThrow(/Unknown skill/);
  });

  it('getSkill returns manifest for known skill', () => {
    const skill = getSkill('think');
    expect(skill.name).toBe('think');
    expect(skill.category).toBe('sprint-core');
  });

  it('skillsByCategory returns only skills in that category', () => {
    const karpathy = skillsByCategory('karpathy');
    const names = karpathy.map((s) => s.name).sort();
    expect(names).toEqual(['careful', 'freeze', 'guard', 'unfreeze'].sort());
  });

  it('sprint-core skills count is 7', () => {
    expect(skillsByCategory('sprint-core').length).toBe(7);
  });

  it('ops skills include qa and canary', () => {
    const ops = skillsByCategory('ops').map((s) => s.name);
    expect(ops).toContain('qa');
    expect(ops).toContain('canary');
  });

  it('magneto-unique skills include trace, drift, audit, codex', () => {
    const unique = skillsByCategory('magneto-unique').map((s) => s.name);
    expect(unique).toContain('trace');
    expect(unique).toContain('drift');
    expect(unique).toContain('audit');
    expect(unique).toContain('codex');
  });

  it('every skill manifest has auditActions defined', () => {
    for (const skill of listSkills()) {
      expect(Array.isArray(skill.auditActions)).toBe(true);
      expect(skill.auditActions.length).toBeGreaterThan(0);
    }
  });

  it('resolveSkillLocation returns correct paths for "think"', () => {
    const loc = resolveSkillLocation('think');
    expect(loc.name).toBe('think');
    expect(loc.skillFile).toContain('think');
    expect(loc.skillFile.endsWith('SKILL.md')).toBe(true);
  });

  it('findMissingSkillFiles returns empty array (all SKILL.md authored)', () => {
    const missing = findMissingSkillFiles();
    expect(missing).toEqual([]);
  });
});

// ─── Host Adapters ─────────────────────────────────────────────────────────────

describe('skill-hosts: HOST_ADAPTERS registry', () => {
  it('exports adapters for all 6 hosts', () => {
    const names = HOST_ADAPTERS.map((a) => a.name).sort();
    expect(names).toEqual(['claude', 'codex', 'copilot', 'cursor', 'openclaw', 'windsurf'].sort());
  });

  it('getHostAdapter returns the correct adapter', () => {
    const adapter = getHostAdapter('claude');
    expect(adapter.name).toBe('claude');
  });

  it('getHostAdapter throws for unknown host', () => {
    expect(() => getHostAdapter('unknown' as any)).toThrow(/Unknown host/);
  });
});

describe('skill-hosts: claude adapter install', () => {
  it('installs all skills into ~/.claude/skills/', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const adapter = getHostAdapter('claude');
    const result = adapter.install(ctx);

    expect(result.host).toBe('claude');
    expect(result.errors).toHaveLength(0);
    expect(result.installed.length).toBe(listSkills().length);

    // Check a representative skill was actually written
    const thinkPath = path.join(home, '.claude', 'skills', 'magneto-think', 'SKILL.md');
    expect(fs.existsSync(thinkPath)).toBe(true);
    const content = fs.readFileSync(thinkPath, 'utf-8');
    expect(content.length).toBeGreaterThan(10);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('uninstalls all skills', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const adapter = getHostAdapter('claude');
    adapter.install(ctx);

    const result = adapter.uninstall(ctx);
    expect(result.removed.length).toBeGreaterThan(0);
    expect(result.removed).toContain('think');

    const thinkPath = path.join(home, '.claude', 'skills', 'magneto-think');
    expect(fs.existsSync(thinkPath)).toBe(false);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('uninstall notFound is populated when skills were never installed', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const adapter = getHostAdapter('claude');
    const result = adapter.uninstall(ctx);

    expect(result.removed).toHaveLength(0);
    expect(result.notFound.length).toBe(listSkills().length);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });
});

describe('skill-hosts: windsurf adapter install', () => {
  it('installs all skills as .md files in .windsurf/workflows/', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const adapter = getHostAdapter('windsurf');
    const result = adapter.install(ctx);

    expect(result.host).toBe('windsurf');
    expect(result.errors).toHaveLength(0);

    const planFile = path.join(project, '.windsurf', 'workflows', 'magneto-plan.md');
    expect(fs.existsSync(planFile)).toBe(true);
    const content = fs.readFileSync(planFile, 'utf-8');
    expect(content).toContain('magneto-skill: plan');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });
});

describe('skill-hosts: copilot adapter install', () => {
  it('installs skills as .prompt.md files in .github/prompts/', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const adapter = getHostAdapter('copilot');
    const result = adapter.install(ctx);

    expect(result.host).toBe('copilot');
    expect(result.errors).toHaveLength(0);

    const thinkPrompt = path.join(project, '.github', 'prompts', 'magneto-think.prompt.md');
    expect(fs.existsSync(thinkPrompt)).toBe(true);
    const content = fs.readFileSync(thinkPrompt, 'utf-8');
    expect(content).toContain('mode: agent');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });
});

describe('skill-hosts: detectAvailableHosts', () => {
  it('returns only hosts with detectable install markers', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();

    // Simulate Claude being installed
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const hosts = detectAvailableHosts(ctx);
    const names = hosts.map((h) => h.name);
    expect(names).toContain('claude');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });
});

describe('skill-hosts: verifySkillsAvailable', () => {
  it('reports ok=true when all SKILL.md files exist', () => {
    const result = verifySkillsAvailable();
    expect(result.ok).toBe(true);
    expect(result.missing).toHaveLength(0);
  });
});

// ─── GStack Integration ───────────────────────────────────────────────────────

describe('skill-hosts: gstack integration', () => {
  it('isGstackInstalled returns true when ~/.gstack exists', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    fs.mkdirSync(path.join(home, '.gstack'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    expect(isGstackInstalled(ctx)).toBe(true);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('isGstackInstalled returns true when CLAUDE.md contains gstack markers', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    fs.writeFileSync(
      path.join(project, 'CLAUDE.md'),
      '# Project\n\nUsing gstack workflow with /office-hours and /plan-ceo-review'
    );

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    expect(isGstackInstalled(ctx)).toBe(true);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('isGstackInstalled returns false when no markers present', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    expect(isGstackInstalled(ctx)).toBe(false);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('getGstackSuggestion suggests when Claude available but gstack not installed', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    // Simulate Claude being installed
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const suggestion = getGstackSuggestion(ctx);

    expect(suggestion.shouldSuggest).toBe(true);
    expect(suggestion.message).toContain('git clone');
    expect(suggestion.message).toContain('gstack');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('getGstackSuggestion does not suggest when Claude not available', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    // No Claude installation

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const suggestion = getGstackSuggestion(ctx);

    expect(suggestion.shouldSuggest).toBe(false);
    expect(suggestion.message).toBe('');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('getGstackSuggestion does not suggest when gstack already installed', () => {
    const home = makeTmpHome();
    const project = makeTmpProject();
    // Simulate Claude being installed
    fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
    // Simulate gstack being installed
    fs.mkdirSync(path.join(home, '.gstack'), { recursive: true });

    const ctx: HostContext = { projectRoot: project, homeDir: home };
    const suggestion = getGstackSuggestion(ctx);

    expect(suggestion.shouldSuggest).toBe(false);
    expect(suggestion.message).toBe('');

    fs.rmSync(home, { recursive: true });
    fs.rmSync(project, { recursive: true });
  });

  it('isGstackInstalled detects gstack in parent directory CLAUDE.md', () => {
    const home = makeTmpHome();
    const parentProject = makeTmpProject();
    const childProject = path.join(parentProject, 'subproject');
    fs.mkdirSync(childProject, { recursive: true });
    fs.mkdirSync(path.join(childProject, '.magneto'), { recursive: true });

    // Write CLAUDE.md in parent
    fs.writeFileSync(
      path.join(parentProject, 'CLAUDE.md'),
      '# Parent\n\nUsing gstack /office-hours workflow'
    );

    const ctx: HostContext = { projectRoot: childProject, homeDir: home };
    expect(isGstackInstalled(ctx)).toBe(true);

    fs.rmSync(home, { recursive: true });
    fs.rmSync(parentProject, { recursive: true });
  });
});
