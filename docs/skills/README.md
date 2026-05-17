# Magneto Power Skills

> Graph-grounded, multi-LLM, governance-enforcing slash commands for your AI agent.

Magneto Power Skills are 24 installable `/` commands that bring sprint discipline, safety rails, and traceability to every AI coding agent you use — Claude Code, Cursor, Windsurf, GitHub Copilot, Codex CLI, and OpenClaw.

## Quick Install

```bash
# Install Magneto (if not already)
npm install -g magneto-ai

# Install all skills into every detected agent on your machine
magneto skills install --all
```

Pick a specific host:

```bash
magneto skills install --all --host claude
magneto skills install --all --host cursor
magneto skills install --all --host windsurf
magneto skills install --all --host copilot
```

## Agent-Specific Install Paths

| Agent | Install Path | Format |
|-------|-------------|--------|
| **Claude Code** | `~/.claude/skills/magneto-<name>/SKILL.md` | Markdown |
| **Cursor** | `.cursor/rules/magneto-<name>.mdc` (project) | MDC with frontmatter |
| **Windsurf** | `.windsurf/workflows/magneto-<name>.md` (project) | MD with YAML frontmatter |
| **GitHub Copilot** | `.github/prompts/magneto-<name>.prompt.md` (project) | Prompt markdown |
| **Codex CLI** | `~/.codex/skills/magneto-<name>/SKILL.md` | Markdown |
| **OpenClaw** | `~/.openclaw/skills/magneto-<name>/SKILL.md` | Markdown |

### Claude Code

Skills are installed globally. They appear as `/magneto-<name>` slash commands:

```bash
magneto skills install --all --host claude
# → ~/.claude/skills/magneto-think/SKILL.md
# → ~/.claude/skills/magneto-plan/SKILL.md
# ... (24 skills total)
```

Then in Claude Code: `/magneto-think` or just `/think` (depending on your Claude version).

### Cursor

Skills are installed as `.mdc` rule files. Use `--project` for repo-local or omit for `~/.cursor/rules/`:

```bash
# Project-local (committed to repo, shared with team)
magneto skills install --all --host cursor --project

# Global (applies to all your Cursor projects)
magneto skills install --all --host cursor
```

Activate in Cursor chat: `@magneto-think` or type `/think` if custom slash commands are enabled.

### Windsurf

Skills are installed as workflow files in your project's `.windsurf/workflows/`:

```bash
magneto skills install --all --host windsurf
# → .windsurf/workflows/magneto-think.md
# → .windsurf/workflows/magneto-plan.md
```

Activate via the Windsurf command palette: `Run Workflow → magneto-think`.

### GitHub Copilot

Skills are installed as `.prompt.md` files in `.github/prompts/`:

```bash
magneto skills install --all --host copilot
# → .github/prompts/magneto-think.prompt.md
# → .github/prompts/magneto-plan.prompt.md
```

Activate in Copilot Chat: `@workspace /magneto-think` or reference the prompt file directly.

## The 24 Skills

### Sprint Core
The backbone of the AI sprint workflow:

| Skill | Role | What it does |
|-------|------|-------------|
| `/think` | YC Office Hours | Graph-grounded forcing questions — reframes tasks using your actual codebase |
| `/plan` | Senior Staff Engineer | Cost-aware LLM routing, sprint artifact creation |
| `/review` | Principal Engineer | Graph-aware code review with pattern fidelity checks |
| `/investigate` | SRE | Root-cause debugging with auto-freeze of touched files |
| `/ship` | Release Engineer | Sync → test → bootstrap → PR pipeline |
| `/retro` | Scrum Master | Data-aware retrospective from the audit log |
| `/learn` | Memory Curator | Writes lessons learned to persistent Magneto memory |

### Karpathy Safety Rails
Inspired by Andrej Karpathy's principles for preventing AI catastrophe:

| Skill | What it does |
|-------|-------------|
| `/careful` | Warn before any destructive command (rm, git push --force, DROP TABLE…) |
| `/freeze` | Lock specified directories against edits |
| `/guard` | Enable both `/careful` + `/freeze` simultaneously |
| `/unfreeze` | Release the edit lock |

### Review Family
Multi-perspective review pipeline:

| Skill | Persona | What it does |
|-------|---------|-------------|
| `/plan-ceo-review` | CEO | Scope challenge — is this the right problem? |
| `/plan-eng-review` | Eng Manager | Architecture review + test matrix |
| `/plan-design-review` | Design Lead | UX/UI review and design dimensions |
| `/autoplan` | Orchestrator | Runs CEO → Eng → Design pipeline automatically |

### Ops & Shipping
End-to-end delivery:

| Skill | What it does |
|-------|-------------|
| `/qa` | Real browser automation (Playwright) — find bugs, fix, regression test |
| `/qa-only` | QA report only — no code changes |
| `/land-and-deploy` | Merge → wait for CI → verify production |
| `/canary` | Post-deploy monitoring loop |
| `/benchmark` | Core Web Vitals + resource sizes |

### Magneto Unique
Capabilities unique to Magneto's knowledge graph:

| Skill | What it does |
|-------|-------------|
| `/trace` | Requirement ↔ design ↔ code ↔ test link graph |
| `/drift` | Spec ↔ code drift detection |
| `/audit` | Read and verify the tamper-evident audit log |
| `/codex` | Cross-model second opinion with convergence scoring |

## Safety System

Magneto Power Skills include a built-in safety layer backed by `.magneto/safety.json`:

```bash
# Enable careful mode globally
magneto safety careful

# Freeze sensitive directories
magneto safety freeze src/payments src/auth

# Combined: careful + freeze (maximum safety)
magneto safety guard src/payments src/auth

# Check if a command would be blocked
magneto safety check "git push --force"

# See current safety state
magneto safety status

# Release all locks
magneto safety unfreeze --all
magneto safety careful --off
```

Every destructive command blocked by safety primitives is recorded in the **audit log** at `.magneto/audit.jsonl`.

## Audit Log

Every skill invocation produces a tamper-evident, hash-chained audit entry:

```jsonl
{"seq":0,"ts":"2026-05-12T14:00:00Z","actor":"alice@acme.com","skill":"think","action":"think.started","sprintId":"s-20260512-1400-auth-refactor","payload":{},"prevHash":"genesis","hash":"a3f9..."}
{"seq":1,"ts":"2026-05-12T14:05:00Z","actor":"alice@acme.com","skill":"plan","action":"plan.started","sprintId":"s-20260512-1400-auth-refactor","payload":{},"prevHash":"a3f9...","hash":"b71c..."}
```

Verify integrity:
```bash
magneto skills verify
```

Read and query:
```bash
# Use the /audit skill directly in your agent
/audit
```

## Sprint Artifacts

Skills communicate via shared sprint artifacts in `.magneto/sprints/<sprint-id>/`:

```
.magneto/sprints/s-20260512-1400-auth-refactor/
  meta.json          # sprint metadata
  design.md          # /think output
  plan.md            # /plan output
  plan-reviews.md    # /autoplan merged scores
  test-plan.md       # /plan-eng-review test matrix
  review-report.md   # /review output
  qa-report.md       # /qa output
  retro.md           # /retro output
  trace.json         # requirement ↔ design ↔ code ↔ test graph
  scorecard.json     # plan vs audit comparison
```

## CLI Reference

```bash
magneto skills list                          # list all 24 skills
magneto skills list --json                   # machine-readable
magneto skills show think                    # full manifest + SKILL.md
magneto skills install --all --host claude   # install to Claude Code
magneto skills install think plan --host cursor  # install specific skills
magneto skills uninstall --all               # remove from all hosts
magneto skills doctor                        # health check all hosts
magneto skills verify                        # verify audit log integrity

magneto safety careful                       # enable careful mode
magneto safety careful --off                 # disable
magneto safety freeze src/auth src/payments  # lock dirs
magneto safety unfreeze --all                # release all
magneto safety guard src/auth               # careful + freeze
magneto safety status                        # show state
magneto safety check "rm -rf dist/"          # test a command
```

## Why Magneto Power Skills?

| Feature | gstack | Magneto Power Skills |
|---------|--------|---------------------|
| Multi-agent install | Claude only | Claude, Cursor, Windsurf, Copilot, Codex, OpenClaw |
| Safety rails | None | `/careful`, `/freeze`, `/guard` |
| Audit log | None | Tamper-evident, hash-chained JSONL |
| Sprint artifacts | None | 9 typed artifacts with skill-to-skill handoff |
| Graph-grounded | None | Reads Magneto knowledge graph |
| Skill count | ~10 | 24 |
| Governance | None | CEO/Eng/Design review pipeline |

## Uninstall

```bash
# Remove from a specific host
magneto skills uninstall --all --host cursor

# Remove from all detected hosts
magneto skills uninstall --all
```
