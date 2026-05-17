# /investigate — Root-Cause Debugging with Auto-Freeze

**Role:** Debugger
**Inputs:** bug description or error trace
**Outputs:** `review-report.md` with root-cause analysis
**Audit actions:** `investigate.started`, `investigate.hypothesis_tested`, `investigate.resolved`

---

## Why This Skill Exists

Karpathy's Iron Law: **No fixes without investigation.** AI assistants fix symptoms. /investigate forces root-cause analysis before any change.

## The Protocol

### Step 1: Auto-freeze to the affected module

From the error trace or bug description, identify the primary file. Then:

```bash
magneto freeze <module-path>
```

This prevents drive-by fixes in unrelated code while debugging.

### Step 2: Gather evidence (don't theorize yet)

```bash
magneto graph neighbors <failing-node>     # who calls this?
magneto query --search "<error-keyword>"   # has this happened before?
magneto memory show --tags bugs,debugging  # similar past bugs
```

### Step 3: Generate 3 hypotheses

Write them down explicitly. Example:
1. Race condition in token refresh (evidence: timestamps cluster during concurrent requests)
2. Stale cache (evidence: fresh deploys always work)
3. Upstream API changed schema (evidence: nothing local changed)

### Step 4: Test each hypothesis with minimal code

For each:
- Define the verification step
- Execute it (add logging, run a test, inspect state)
- Mark as **confirmed**, **ruled-out**, or **inconclusive**

Emit audit: `magneto audit add investigate.hypothesis_tested --payload '{"hypothesis":"...","result":"..."}'`

### Step 5: STOP after 3 failed fix attempts

If 3 attempts to fix haven't resolved it, STOP and:
- Write findings to review-report.md
- Ask the user for more info
- DO NOT keep trying variations — that's how bugs get hidden

### Step 6: Apply the fix

Only after root cause is confirmed:
- Apply the minimal fix (Karpathy Rule 2: simplicity first)
- Add a regression test
- Run `magneto unfreeze`

## Trigger Phrases
- "investigate"
- "debug this"
- "root cause"
- "what's wrong with"

---

## Contract Reminder
- Always freeze before investigating
- Always test hypotheses before fixing
- Always stop after 3 failed attempts
- Always add a regression test
