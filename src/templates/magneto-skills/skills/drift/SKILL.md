# /drift — Spec ↔ Code Drift Detection

**Role:** Drift Detector
**Inputs:** spec docs + current codebase
**Outputs:** drift report
**Audit actions:** `drift.scanned`, `drift.reported`, `drift.reconciled`

---

## Why This Skill Exists — The Moat

Spec-driven systems hate refactors. Living documentation survives them — but only if you actively detect drift. Magneto is one of the only AI tools that tracks:
- Spec sections **without code** (you specced it, never built it)
- Code **without spec** (you built something undocumented)
- Trace link breakage (refactors that invalidated `/trace` references)

## Protocol

### Step 1: Scan

```bash
magneto drift scan
```

This walks:
- All markdown specs in `docs/`, `.magneto/sprints/*/design.md`, custom paths via `.magneto/drift.config.json`
- All code tracked in the knowledge graph
- All trace links in `.magneto/trace.db`

### Step 2: Detect

**Spec without code:**
- Parse spec sections (H2/H3 headers + acceptance-criteria-style language)
- For each requirement-ish section, check if any trace link points to it
- Section with no link + no matching code symbol = orphan spec

**Code without spec:**
- For each public API / exported symbol, check if trace contains a link to it
- Unlinked = orphan code

**Link breakage:**
- For each trace link pointing to a code symbol, verify the symbol still exists
- Missing symbol = broken link

### Step 3: Report

```markdown
# Drift Report — <date>

## Summary
- Specs: 42 sections, 38 linked, 4 orphans (90% coverage)
- Code: 127 public symbols, 109 linked, 18 orphans (86% coverage)
- Broken trace links: 3

## Orphan Specs (you wrote it, never shipped it)
1. docs/auth.md#password-policy-enforcement
2. docs/auth.md#mfa-recovery-flow
3. ...

## Orphan Code (you shipped it, undocumented)
1. src/experimental/feature-flag.ts (2 exports)
2. src/utils/retry-backoff.ts (whole file)
3. ...

## Broken Trace Links
1. REQ-042 → src/auth/reset.ts:OldClass.expire (symbol removed in commit xyz)
2. ...
```

### Step 4: Reconcile (with --fix)

```bash
magneto drift scan --fix
```

For each finding, propose one of:
- **Write the code** (for orphan spec) — create scaffolding, add TODO
- **Write the spec** (for orphan code) — generate a doc section for user review
- **Update the link** (for broken link) — detect renamed/moved symbol and re-link
- **Remove the spec** (if the feature was deliberately dropped)
- **Archive the spec** (if superseded)

Each fix is optional and requires user confirmation.

Emit audit: `magneto audit add drift.reconciled --payload '{"fixes":N}'`.

## CI Integration

```yaml
- run: magneto drift scan --fail-over 5
  # fails if >5% drift from previous run
```

## Trigger Phrases
- "drift"
- "check drift"
- "spec vs code"
