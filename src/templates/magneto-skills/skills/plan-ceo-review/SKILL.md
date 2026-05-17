# /plan-ceo-review — CEO Scope Challenge

**Role:** CEO / Founder
**Inputs:** `plan.md`
**Outputs:** appends to `plan-reviews.md`
**Audit actions:** `plan-ceo-review.scored`, `plan-ceo-review.recommended`

---

## What This Skill Does

Reviews the plan from a product/founder perspective. 4 scope modes:
- **EXPANSION** — the plan is too small; there's a 10x product hiding inside
- **SELECTIVE EXPANSION** — add specific capabilities, hold others
- **HOLD SCOPE** — plan is right-sized, proceed
- **REDUCTION** — plan is over-scoped; cut it down to the wedge

## The Protocol

### Step 1: Read plan.md and design.md

Identify:
- What the narrow wedge is (from design.md)
- What the plan adds beyond the wedge
- Where the plan might be missing the real product

### Step 2: Score the plan

| Dimension | 0-10 | Rationale |
|---|---|---|
| Wedge fidelity | | Does the plan ship the wedge? |
| Vision coverage | | Does it leave room for the full vision? |
| Scope discipline | | Is anything here that shouldn't be? |
| User impact | | Will users notice / care? |
| Timeline realism | | Can this ship when promised? |

### Step 3: Pick a mode and recommend

Write to `plan-reviews.md`:

```markdown
## CEO Review
**Mode:** EXPANSION | SELECTIVE | HOLD | REDUCTION
**Scores:** wedge=N/10, vision=N/10, scope=N/10, impact=N/10, timeline=N/10

### Recommendation
<1 paragraph>

### Specific changes
- KEEP: <things>
- CUT: <things>
- ADD: <things>
- DEFER to Phase 2: <things>
```

Emit audit: `magneto audit add plan-ceo-review.scored --payload '{"mode":"...","avgScore":N}'`.

## Trigger Phrases
- "ceo review"
- "founder review"
- "rethink scope"
