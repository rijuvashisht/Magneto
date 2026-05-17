# /retro — Sprint Retrospective from Audit Log

**Role:** Eng Manager
**Inputs:** audit log + sprint artifacts
**Outputs:** `retro.md`
**Audit actions:** `retro.started`, `retro.drafted`

---

## Why This Skill Exists

gstack's /retro is team-aware. Magneto's /retro is **data-aware** — it reads the hash-chained audit log so retrospectives are grounded in what actually happened, not memory.

## The Protocol

### Step 1: Choose scope
- Sprint retro: `magneto retro --sprint <id>`
- Weekly: `magneto retro --week`
- Project-wide: `magneto retro --project`
- Global: `magneto retro --global` (across all Magneto projects on this machine)

### Step 2: Load events
```bash
magneto audit tail --sprint <id>    # or time-filter
```

Group events by:
- Skill invocations (how many /think, /plan, /review, /ship)
- Bug findings (from review.findings_recorded payloads)
- Failed fixes (investigate.hypothesis_tested where result: inconclusive)
- Override events (careful.overridden, freeze.blocked_write)

### Step 3: Compute metrics

| Metric | Source |
|---|---|
| Sprint cycle time | ship.pr_opened.ts − think.started.ts |
| Bugs caught in review | review.findings_recorded payload |
| Bugs caught in QA | qa.bug_found payload |
| Test coverage delta | ship.tests_bootstrapped + review payloads |
| /careful overrides | careful.overridden count |
| Times `/freeze` blocked a write | freeze.blocked_write count |
| Plan score vs audit score (boomerang) | scorecard.json |

### Step 4: Write retro.md

```markdown
# Retro: <scope>
**Period:** <range>
**Events:** <count>

## What went well
- <3-5 items from actual events>

## What didn't
- <3-5 items; each must cite an audit event as evidence>

## Metrics
| Metric | Value |
|---|---|
| Cycle time | <hours> |
| Bugs caught early | <count> |
| /careful overrides | <count> |

## Boomerang
<Plan scores from /plan-*-review vs actual audit scores — where did reality diverge from plan?>

## Action items
- <specific, assigned>

## Pattern learnings (to write to memory)
- <pattern + suggested tag>
```

Offer to `magneto memory save --tags pattern,retro <learning>` for each pattern learning.

Emit audit: `magneto audit add retro.drafted --payload '{"scope":"...","eventCount":N}'`.

## Trigger Phrases
- "retro"
- "retrospective"
- "how did we do"

---

## Contract Reminder
- Cite audit events as evidence for every claim
- Compute boomerang (plan vs reality) when scorecard exists
- Offer memory-save for each learning
