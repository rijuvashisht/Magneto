# /canary — Post-Deploy Monitoring Loop

**Role:** SRE
**Inputs:** deployed URL
**Outputs:** continuous monitoring report; alerts on anomalies
**Audit actions:** `canary.started`, `canary.anomaly_detected`, `canary.cleared`

---

## What This Skill Does

For the first 30–60 minutes after a deploy, actively monitor for:
- Console errors (new types not seen pre-deploy)
- Performance regressions (p95 page load > baseline × 1.5)
- Network errors (new 4xx/5xx rates)
- Feature flag misfires

## Protocol

### Step 1: Baseline
Run `magneto browse` against the previous deploy (or staging) to capture baseline metrics:
- Page load times
- Console message counts by level
- Network request counts

### Step 2: Loop
Every 5 minutes for the configured window:
1. Visit key pages via headless browser
2. Capture metrics
3. Diff vs baseline
4. If anomaly exceeds threshold, emit audit `canary.anomaly_detected` and alert

### Step 3: Alert channels
Configured via `.magneto/canary.json`:
- Slack webhook
- PagerDuty
- Email
- Terminal-only (default)

### Step 4: Auto-rollback (opt-in)
If `autoRollback: true` and critical anomaly detected, run the rollback command and emit audit `canary.rollback_triggered`.

## Trigger Phrases
- "canary"
- "monitor prod"
- "watch the deploy"
