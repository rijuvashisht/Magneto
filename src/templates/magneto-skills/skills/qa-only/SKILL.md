# /qa-only — QA Methodology, Report Only (No Fixes)

**Role:** QA Reporter
**Inputs:** `test-plan.md` + target URL
**Outputs:** `qa-report.md` only — no code changes
**Audit actions:** `qa-only.started`, `qa-only.bug_found`

---

## What This Skill Does

Same walking methodology as `/qa`, but STRICTLY read-only. No fixes. No commits. Pure bug report.

Use this when:
- Reviewing someone else's deploy
- Running pre-release QA on staging
- You want a bug report without AI auto-fixing

## The Protocol

Same as `/qa` Steps 1–2, then:

### Step 3: Write qa-report.md

```markdown
# QA Report (read-only) — <url>

## Scenarios Walked
[same format as /qa]

## Bugs Found
### Bug 1: <title>
- **Where:** <page / selector>
- **Expected:** <behavior>
- **Actual:** <behavior>
- **Severity:** blocker | major | minor | polish
- **Repro:** <click/type steps>
- **Screenshot:** ./qa-bug-1.png
- **Audit event:** qa-only.bug_found seq=<N>

## Environment
- URL: <base-url>
- Browser: Chromium <version>
- Date: <ISO timestamp>
```

## Trigger Phrases
- "qa only"
- "bug report"
- "test without fixing"

---

## Contract Reminder
- NEVER modify code during /qa-only
- NEVER commit during /qa-only
- Only write qa-report.md and take screenshots
