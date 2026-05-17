# /codex — Cross-Model Second Opinion with Convergence Scoring

**Role:** Cross-Model Reviewer
**Inputs:** current diff or target code
**Outputs:** `review-report.md` with multi-model analysis
**Audit actions:** `codex.started`, `codex.convergence_scored`, `codex.completed`

---

## Why This Skill Exists — The Moat

Single-model review has blind spots. /codex runs the SAME diff through 2-3 different LLMs simultaneously and scores their convergence:
- 3/3 agree on a finding → high confidence, probably a real bug
- 2/3 agree → medium confidence, worth investigating
- 1/3 flagged uniquely → could be insight the others missed, or model-specific noise

gstack's /codex uses one OpenAI model. Magneto's /codex uses all configured runners.

## Configuration

Runners are pulled from Magneto's existing runner registry. Default for /codex:
- OpenAI `gpt-4o` (if OPENAI_API_KEY set)
- Anthropic Claude (if ANTHROPIC_API_KEY set)
- Ollama local (if Ollama reachable)

Configure in `.magneto/codex.config.json`:
```json
{
  "runners": ["openai", "anthropic", "ollama"],
  "timeout": 60000,
  "costBudget": 0.50
}
```

## Modes

```bash
magneto codex review    # pass/fail gate
magneto codex challenge # adversarial: actively try to break the code
magneto codex consult   # open-ended Q&A with cross-model input
```

## The Protocol

### Step 1: Build the review prompt
Load:
- The diff (or target files)
- Knowledge graph context (affected communities + god nodes)
- Memory patterns relevant to changed files

Single prompt, sent to all runners in parallel.

### Step 2: Run in parallel

```bash
magneto run --runner openai --mode review < prompt.md > openai-review.json &
magneto run --runner anthropic --mode review < prompt.md > anthropic-review.json &
magneto run --runner ollama --mode review < prompt.md > ollama-review.json &
wait
```

### Step 3: Score convergence

For each finding:
- Normalize across models (same file + line + category → same finding)
- Count how many models flagged it
- Tag as HIGH (3/3), MEDIUM (2/3), UNIQUE (1/3)

Emit audit: `magneto audit add codex.convergence_scored --payload '{"high":N,"medium":M,"unique":K}'`.

### Step 4: Write combined review

```markdown
# Cross-Model Review — <target>

**Models:** OpenAI gpt-4o, Claude Sonnet, Llama 3.1
**Total cost:** $0.23
**Latency:** 12s (max of 3 parallel)

## HIGH confidence (3/3 agree)
### 1. Missing error handling in PaymentProcessor.retry()
- All models flagged src/payments/retry.ts:42
- Consensus fix: wrap in try/catch, propagate via Result<T>

## MEDIUM confidence (2/3 agree)
### 2. Possible race condition in TokenCache.refresh()
- Flagged by: OpenAI, Claude. Not flagged by Ollama.
- OpenAI: "concurrent reads during refresh could return stale"
- Claude: "use atomic CAS or mutex"
- Ollama missed this — smaller context window, likely.

## UNIQUE (1/3 only — investigate carefully)
### 3. [OpenAI only] Suggest memoization of computeHash()
- May be insight (hot path) or noise (premature optimization).

## Recommendation
- Fix HIGH findings before merge.
- Investigate MEDIUM findings — likely real.
- Review UNIQUE findings case by case.
```

## Trigger Phrases
- "codex"
- "second opinion"
- "cross review"
- "multi-model review"
