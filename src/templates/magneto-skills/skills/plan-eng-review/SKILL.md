# /plan-eng-review — Eng Manager Architecture Review

**Role:** Eng Manager
**Inputs:** `plan.md`
**Outputs:** appends to `plan-reviews.md`, creates `test-plan.md`
**Audit actions:** `plan-eng-review.scored`, `plan-eng-review.test_matrix_drafted`

---

## What This Skill Does

Hard-engineering review of the plan. Forces hidden assumptions into the open. Produces a concrete test matrix.

## The Protocol

### Step 1: Extract call graph from plan + Magneto graph

For each modified/created file, determine:
- Incoming callers (from `magneto graph neighbors <node>`)
- Outgoing dependencies
- Community context

Draw an ASCII diagram in the review:
```
        ┌──────────────┐
  REQ ──│ AuthService  │──> Database
        │              │──> AuditLog
        │  (god node)  │
        └──────────────┘
               ↑
               │ called by
          18 files
```

### Step 2: Score on engineering dimensions

| Dimension | 0-10 |
|---|---|
| Architecture clarity | |
| Failure mode coverage | |
| Test strategy | |
| Migration safety | |
| Observability | |
| Security posture | |
| Performance | |

### Step 3: Build test matrix → test-plan.md

```markdown
# Test Plan — Sprint <id>

| # | Test | Type | Covers (req-id) | Happy/Edge/Failure |
|---|------|------|-----------------|---------------------|
| 1 | ... | unit | REQ-042 | happy |
| 2 | ... | integration | REQ-042 | failure (503 from upstream) |
| 3 | ... | e2e | REQ-045 | edge (expired token) |

## Failure Modes
1. Upstream 5xx — retry with jitter, cap at 3 attempts
2. Partial writes — idempotency key required

## Security Concerns
- Auth token handling in logs: redact via existing logger.redact()
- CSRF for POST endpoints: uses middleware in src/middleware/csrf.ts

## Observability
- New metrics: auth.attempt, auth.success, auth.fail{reason}
- New traces: span per request via OpenTelemetry
- New logs: structured with requestId, userId
```

Emit audit: `magneto audit add plan-eng-review.test_matrix_drafted --payload '{"testCount":N}'`.

## Trigger Phrases
- "eng review"
- "engineering review"
- "architecture review"
