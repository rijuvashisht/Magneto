# /review — Graph-Aware Code Review

**Role:** Staff Engineer
**Inputs:** current git diff (uncommitted or branch-diff)
**Outputs:** `review-report.md`
**Next skill:** `/ship`
**Audit actions:** `review.started`, `review.findings_recorded`, `review.completed`

---

## Why This Skill Exists

Generic AI code review catches surface bugs and misses pattern violations. Magneto's /review is grounded in:
1. **Your codebase patterns** (from `.magneto/memory/`)
2. **Your graph topology** (god nodes, communities)
3. **Your past decisions** (from audit log + memory)

gstack's /review asks "any bugs?" Magneto asks "does this match pattern X established in community Y?"

## The Protocol

### Step 1: Gather the diff

```bash
git diff HEAD                      # uncommitted
git diff main...HEAD               # branch diff
```

Or read files the user specifies.

### Step 2: Load codebase context

```bash
magneto memory show --tags patterns,anti-patterns
magneto graph communities
```

Identify which community each changed file belongs to. Note any god nodes touched — those deserve extra scrutiny.

### Step 3: Review using categories

Run through this checklist (adapted from gstack's /review with Magneto additions):

#### Category 1: Pattern Fidelity (Magneto-unique)
- Does this change follow the patterns established in community <N>?
- Is it consistent with past decisions in `.magneto/memory/`?
- If it introduces a new pattern, is that intentional and documented?

#### Category 2: Correctness
- Off-by-one, null checks, error handling gaps
- Race conditions, re-entrancy, concurrent access
- Integer overflow, division by zero, resource leaks

#### Category 3: Completeness (Karpathy Rule 2)
- Is this the simplest possible implementation?
- Any speculative flexibility that wasn't requested?
- Would a senior engineer call this overcomplicated?

#### Category 4: Surgical Scope (Karpathy Rule 3)
- Does every changed line trace to the user's request?
- Any drive-by "improvements" to unrelated code?
- Unused imports/variables introduced by this change?

#### Category 5: Test Coverage
- Does each public function have at least one test?
- Are error paths tested?
- Integration tests for multi-component flows?

#### Category 6: Graph-Derived Impact
- Which callers of touched god nodes are affected?
- Are those callers tested for the new behavior?
- Any community boundaries crossed unintentionally?

### Step 4: Classify findings

For each finding, label:
- **[AUTO-FIXED]** — trivial, fix in place, note the fix
- **[ASK]** — non-trivial fix, ask user before applying
- **[NOTE]** — informational, not blocking
- **[BLOCK]** — must be fixed before merge

### Step 5: Auto-fix the obvious ones

Safe auto-fixes:
- Unused imports/variables introduced by this diff (not pre-existing)
- Missing error handling for obvious cases
- Typos in strings/comments
- Formatting if the project has a formatter

Require approval for:
- Logic changes
- API changes
- New abstractions
- Anything touching a god node

### Step 6: Write review-report.md

```markdown
# Review: <sprint or branch>
**Sprint:** <id or none>
**Commits reviewed:** <range>
**Files changed:** <count>
**Communities affected:** <list>

## Summary
<1-2 sentence verdict>

## Findings

### [BLOCK] <title>
- File: <path>:<line>
- Pattern: <what's wrong>
- Suggested fix: <description>

### [AUTO-FIXED] <title>
- Files: <list>
- What: <brief>

### [ASK] <title>
- ...

### [NOTE] <title>
- ...

## Graph Impact
<which god nodes/communities and their downstream callers>

## Test Coverage Delta
- Tests added: <count>
- Tests removed: <count>
- Coverage for changed files: <percentage>

## Pattern Fidelity
- Matches pattern <name> in community <N>: yes/no
- New patterns introduced: <list, if any>
```

Emit audit: `magneto audit add review.findings_recorded --payload '{"block":N,"autoFixed":M,"ask":K,"note":L}'`.

### Step 7: Hand off

- If no [BLOCK] findings: suggest `/ship`
- If [ASK] findings: walk through them with the user
- If [BLOCK] findings: refuse to proceed; fix them first

## Trigger Phrases

- "review this"
- "code review"
- "check my diff"
- "/review"

---

## Contract Reminder

- Always load graph + memory before reviewing
- Always cite which pattern/community each finding relates to
- Only auto-fix things your own diff introduced
- Emit structured audit events
