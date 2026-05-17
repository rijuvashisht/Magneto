# /land-and-deploy — Merge, Wait for CI, Verify Production

**Role:** Release Engineer
**Inputs:** open PR (from /ship)
**Outputs:** merged PR + deploy verification
**Audit actions:** `land-and-deploy.merged`, `land-and-deploy.deployed`, `land-and-deploy.verified`

---

## Protocol

### Step 1: Merge
```bash
gh pr merge <pr-number> --squash --auto
```

Wait for all required CI checks to pass. If any fail, STOP and report.

Emit audit: `land-and-deploy.merged`.

### Step 2: Wait for deploy
Detect deploy mechanism:
- Vercel: poll deployments API for the commit SHA
- Netlify: poll deploys API
- GitHub Actions deploy: watch the workflow
- Custom: read `.magneto/deploy.json` for the check command

Poll every 10s, timeout at 15 minutes.

Emit audit: `land-and-deploy.deployed`.

### Step 3: Verify health
Run production smoke checks:
- HTTP 200 on health endpoint
- Core page renders (via `magneto browse navigate <url>`)
- No console errors (via `magneto browse eval`)
- Key feature path still works

If any check fails, flag immediately — don't declare success.

Emit audit: `land-and-deploy.verified`.

### Step 4: Summary

```markdown
## Deploy Summary
- PR: <url>
- Merged: <ts>
- Deployed: <ts> (<duration>)
- URL: <prod-url>
- Health: ✅
- Rollback command: <vercel rollback sha | netlify rollback | ...>
```

## Configuration

Run `magneto setup-deploy` (future skill) to configure the deploy command and health checks per project. Until then, use `.magneto/deploy.json`:

```json
{
  "mechanism": "vercel",
  "healthUrl": "https://example.com/api/health",
  "smokeUrl": "https://example.com/",
  "rollback": "vercel rollback <sha>"
}
```

## Trigger Phrases
- "land and deploy"
- "merge and deploy"
- "ship to prod"
