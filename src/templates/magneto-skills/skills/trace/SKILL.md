# /trace — Requirement ↔ Design ↔ Code ↔ Test Link Graph

**Role:** Traceability Engineer
**Inputs:** requirement IDs, file paths, test paths
**Outputs:** `.magneto/trace.db` (SQLite) + `trace.json` artifact
**Audit actions:** `trace.link_added`, `trace.impact_queried`, `trace.coverage_reported`

---

## Why This Skill Exists — The Moat

gstack has no notion of requirements. Magneto tracks every code change back to the requirement that drove it, every test back to the code it covers, and every design decision back to the business rule that justified it.

This is the single most valuable enterprise feature: **when your CISO asks "prove nothing unauthorized shipped," you have the log.**

## Subcommands

### Initialize
```bash
magneto trace init     # creates .magneto/trace.db
```

### Add a requirement
```bash
magneto trace req add "REQ-042" --title "Password reset must expire in 1h" \
  --source "policy/password.md#section-2"
```

### Link requirement to design
```bash
magneto trace link REQ-042 --design .magneto/sprints/<id>/design.md#password-reset
```

### Link requirement to code (AST-based, not line-based)
```bash
magneto trace link REQ-042 \
  --code-symbol "src/auth/reset.ts:PasswordReset.expire" \
  --commit <sha>
```

### Link requirement to test
```bash
magneto trace link REQ-042 --test tests/auth/reset.spec.ts:"expires after 1h"
```

### Query
```bash
magneto trace show REQ-042          # show all links for a requirement
magneto trace impact src/auth/reset.ts   # which requirements does this file affect?
magneto trace coverage              # % of requirements with code + tests
```

## Example Output

```
REQ-042: Password reset must expire in 1h
├── Design: sprints/s-20260512/design.md#password-reset
├── Code:
│   ├── src/auth/reset.ts:PasswordReset.expire (commit abc123)
│   └── src/auth/reset.ts:PasswordReset.isValid (commit abc123)
├── Tests:
│   ├── tests/auth/reset.spec.ts:"expires after 1h"
│   └── tests/auth/reset.spec.ts:"rejects after expiry"
└── Coverage: 100% (design ✓, code ✓, tests ✓)
```

## Coverage Report

```bash
magneto trace coverage
```

```
Trace Coverage Report
═════════════════════
Requirements:     42
  ✓ linked to design:    42 (100%)
  ✓ linked to code:      38 (90%)
  ✓ linked to tests:     31 (74%)

Orphan code (no requirement):
  - src/legacy/old-auth.ts (2 functions)
  - src/experimental/feature-flag.ts

Orphan tests (no linked code):
  - tests/legacy/auth.spec.ts

REQs without tests (risk):
  - REQ-017: Rate limit on /login (code ✓, tests ✗)
  - REQ-023: Session timeout config (code ✓, tests ✗)
```

## Integration with /ship

`/ship` automatically calls `magneto trace link` for each commit based on design.md front-matter and commit footers:

```
fix(auth): correct token expiry

REQ: REQ-042
```

Emit audit: `magneto audit add trace.link_added --payload '{"req":"...","kind":"code|test|design"}'`.

## Trigger Phrases
- "trace"
- "impact of <thing>"
- "what does this affect"
- "traceability"
