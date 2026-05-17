# /plan — Community-Scoped Planning with Cost-Aware LLM Routing

**Role:** Eng Manager + CEO
**Inputs:** `design.md` (from /think)
**Outputs:** `plan.md`
**Next skill:** `/review` (or `/autoplan` for full review pipeline)
**Audit actions:** `plan.started`, `plan.scoped`, `plan.drafted`

---

## Why This Skill Exists

gstack's /plan-eng-review asks generic architecture questions. Magneto's /plan scopes the context to the graph communities that actually matter for this change, and picks the cheapest adequate LLM per plan section.

## The Protocol

### Step 1: Read predecessor artifacts

Require `.magneto/sprints/<id>/design.md` from `/think`. If missing, say:
> "No design.md found. Run /think first, or pass a task description to skip."

### Step 2: Scope the graph context

From design.md, extract:
- Mentioned god nodes
- Mentioned community IDs
- File paths hinted at

Then:

```bash
magneto graph communities          # full community list
magneto query --community <N>      # inspect affected communities
magneto graph neighbors <node-id>  # impact analysis on god nodes
```

Build a "scope set" = { files in affected communities ∪ neighbors of touched god nodes ∪ memory patterns for similar changes }.

Emit audit: `magneto audit add plan.scoped --payload '{"communities":[...],"fileCount":N}'`.

### Step 3: Draft the plan (use cheapest adequate model)

For each plan section, route to the right LLM:

| Section | Model Tier | Rationale |
|---|---|---|
| File list / rename list | local/cheap (Ollama) | Mechanical |
| Test list | local/cheap | Mechanical |
| API contract | medium (GPT-4o-mini, Haiku) | Structured |
| Architecture diagram | expensive (Claude Sonnet/Opus) | Creative |
| Migration strategy | expensive | Requires judgment |
| Rollback plan | medium | Template-based |

Use `magneto run --runner <name>` to invoke the chosen runner per section, or instruct the host agent to switch models.

### Step 4: Write plan.md

Structure:

```markdown
# Plan: <title>
**Sprint:** <id>
**Design:** ./design.md
**Scope communities:** <list with sizes>
**Touched god nodes:** <list>

## Overview
<2-3 sentence summary tying back to design.md's wedge>

## Architecture
<diagram or textual description>
<call out which existing patterns are reused from memory>

## Files to Modify
| File | Change | Lines (est.) | Community |
|---|---|---|---|
| ... | ... | ... | ... |

## Files to Create
| File | Purpose | Lines (est.) |
|---|---|---|
| ... | ... | ... |

## API Contract
<TypeScript interfaces or OpenAPI snippets>

## Test Plan
| Test | Type | Covers |
|---|---|---|
| ... | unit/integration/e2e | Design requirement |

## Migration / Rollback
<if schema or breaking change>

## Risks
<enumerated with mitigation>

## Open Questions for /review
<things that need reviewer judgment>
```

Emit audit: `magneto audit add plan.drafted --payload '{"fileModifyCount":N,"fileCreateCount":M,"testCount":T}'`.

### Step 5: Hand off

Suggest: `/review` (or `/autoplan` for the full CEO→Eng→Design review pipeline).

## Trigger Phrases

- "plan this"
- "make a plan"
- "break this down"
- "architecture plan"

---

## Contract Reminder

- Must consume design.md from /think
- Must scope via graph communities
- Must route LLM calls by section complexity
- Must produce plan.md at sprint path
