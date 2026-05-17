# /qa — Real Browser Automation: Walk, Find Bugs, Fix, Regression-Test

**Role:** QA Lead
**Inputs:** `test-plan.md` (from /plan-eng-review) + target URL
**Outputs:** `qa-report.md`, regression tests in `tests/`
**Audit actions:** `qa.started`, `qa.bug_found`, `qa.bug_fixed`, `qa.tests_generated`

---

## What This Skill Does

Runs a real Chromium browser via Playwright. Walks through the test plan. Finds bugs, fixes them with atomic commits, generates regression tests.

## Prerequisites

```bash
npx playwright install chromium
```

Magneto exposes browser control via `magneto browse <command>`:
- `magneto browse navigate <url>`
- `magneto browse click <selector>`
- `magneto browse fill <selector> <value>`
- `magneto browse screenshot <path>`
- `magneto browse eval <js>`

## The Protocol

### Step 1: Load test-plan.md (or default flows)
Extract the test matrix. If no test-plan exists, default to:
1. Landing → signup → confirm email
2. Login → primary feature → logout
3. Error path (invalid input, 5xx upstream)

### Step 2: For each scenario

```bash
magneto browse navigate <url>
magneto browse screenshot qa-baseline.png
# walk the flow via click/fill/eval
# capture assertions: title, URL, visible text, network status
```

When an assertion fails:
1. Screenshot the failure state
2. Emit audit: `magneto audit add qa.bug_found --payload '{"scenario":"...","error":"..."}'`
3. Classify: [CLIENT] bug, [SERVER] bug, or [FLAKY]
4. If [CLIENT]: investigate via /investigate methodology, propose fix
5. If [FLAKY]: retry 2x before calling it a bug

### Step 3: Fix with atomic commits
Each bug fix is one commit: fix + regression test + "I SEE THE ISSUE" explanation.

### Step 4: Regenerate regression tests

Convert each walked scenario into a Playwright test file:

```ts
// tests/qa/auth-flow.spec.ts (auto-generated)
import { test, expect } from '@playwright/test';

test('login flow — happy path', async ({ page }) => {
  await page.goto(process.env.BASE_URL!);
  await page.click('[data-testid="login"]');
  await page.fill('[name="email"]', 'test@example.com');
  // ...
});
```

Emit audit: `magneto audit add qa.tests_generated --payload '{"count":N}'`.

### Step 5: Write qa-report.md

```markdown
# QA Report — <sprint-or-url>

## Scenarios Walked
1. ✅ login happy path (3.2s)
2. ❌ password reset — error toast says "Unknown error" (should be "Check your email")
3. ⚠️  flaky: checkout confirmation (failed 1/3 retries)

## Bugs Found + Fixed
### Bug 1: password reset error copy
- File: src/auth/reset.ts:42
- Fix: use ResetError.message, not generic fallback
- Test: tests/qa/auth-flow.spec.ts:34

## Regression Tests Generated
- tests/qa/auth-flow.spec.ts (4 cases)
- tests/qa/checkout.spec.ts (3 cases)
```

## Trigger Phrases
- "qa"
- "test the app"
- "run qa on <url>"
