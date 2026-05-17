# /autoplan — Full Review Pipeline

**Role:** Review Pipeline
**Inputs:** `plan.md`
**Outputs:** `plan-reviews.md` with all reviews + `test-plan.md`
**Audit actions:** `autoplan.started`, `autoplan.completed`

---

## What This Skill Does

Runs CEO → Eng → Design reviews automatically. Surfaces only taste decisions for user approval. Auto-detects which reviews apply based on plan content.

## The Protocol

### Step 1: Detect applicable reviews

Read plan.md. Decide which reviewers are needed:
- **CEO**: always (scope sanity)
- **Eng**: always if plan mentions architecture/API/schema/migration
- **Design**: only if plan mentions UI/UX/copy/component/screen

### Step 2: Run reviewers in parallel

Invoke /plan-ceo-review, /plan-eng-review, /plan-design-review. Collect their outputs.

### Step 3: Surface taste decisions

For each reviewer:
- [AUTO-APPLIED] changes → just report them
- [NEEDS-DECISION] changes → present to user via AskUserQuestion

Example:
```
3 taste decisions to make:

1. Scope mode (CEO): REDUCTION vs HOLD
   CEO recommends: REDUCTION (cut the export feature)
   Your call? [reduce / hold / expand]

2. Architecture (Eng): monolithic handler vs extracted service
   Eng recommends: extract to authService to match community 12 pattern
   Your call? [extract / inline]

3. Error UI (Design): toast vs inline banner
   Design recommends: inline banner (consistent with src/errors/...)
   Your call? [banner / toast]
```

### Step 4: Apply decisions + write final plan

Update plan.md based on decisions. Write combined review to `plan-reviews.md`.

Emit audit: `magneto audit add autoplan.completed --payload '{"reviewers":["..."],"decisions":N}'`.

## Trigger Phrases
- "autoplan"
- "full review"
- "review everything"
