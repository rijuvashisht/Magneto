# /plan-design-review — UX / UI Review of the Plan

**Role:** Senior Designer
**Inputs:** `plan.md`
**Outputs:** appends to `plan-reviews.md`
**Audit actions:** `plan-design-review.scored`, `plan-design-review.polished`

---

## What This Skill Does

Rates the plan on 6 design dimensions 0-10, explains what a 10 looks like for each, then edits the plan to raise the lowest-scoring dimensions.

## Dimensions

1. **Clarity** — Does a first-time user know what to do?
2. **Hierarchy** — Is the most important action most prominent?
3. **Affordance** — Does every interactive element signal its behavior?
4. **Feedback** — Does every action show success/failure/progress?
5. **Empty states** — What does this look like with no data?
6. **Error states** — What does this look like when something breaks?

## The Protocol

### Step 1: Read plan.md (specifically the UI/UX sections)

### Step 2: For each dimension, rate + explain

```markdown
## Design Review

### Clarity: 6/10
A 10 would: every button label is a verb; every screen has a single primary action.
Current: "Submit" is fine but "Settings" page has 3 primary buttons.
Fix: demote "Reset" and "Export" to secondary style.

### Hierarchy: 4/10
A 10 would: primary action is 2x more prominent than secondary; tertiary actions are in menus.
Current: "Delete Account" and "Save" are styled identically.
Fix: Delete Account becomes text link in a red-bordered section at bottom.
```

### Step 3: AI slop detection

Flag generic-LLM-generated copy:
- "Unlock the power of..."
- "Streamline your workflow..."
- "Revolutionary approach to..."

Rewrite with specific, measurable, human language.

### Step 4: Interactive polish (one AskUserQuestion per major choice)

Don't rewrite silently. For each proposed change, ask:
> "Delete Account button style change — make it a text link at the bottom of a red-bordered section? (y/n/alt)"

Emit audit: `magneto audit add plan-design-review.scored --payload '{"avg":N,"dimensions":{...}}'`.

## Trigger Phrases
- "design review"
- "ux review"
- "rate the design"
