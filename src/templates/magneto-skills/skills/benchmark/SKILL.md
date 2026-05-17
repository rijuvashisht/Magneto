# /benchmark — Core Web Vitals + Resource Sizes

**Role:** Performance Engineer
**Inputs:** URL(s) to benchmark
**Outputs:** benchmark report in `.magneto/benchmarks/`
**Audit actions:** `benchmark.baseline`, `benchmark.compared`

---

## Protocol

### Step 1: Run Lighthouse or equivalent via Playwright

```bash
magneto browse benchmark <url>
# captures: LCP, FID, CLS, TTFB, TBT, resource sizes
```

### Step 2: Store baseline on first run per URL

```
.magneto/benchmarks/<url-slug>/
  baseline.json    # first-run metrics
  runs/            # one file per subsequent run
    2026-05-12T18:45.json
```

### Step 3: Diff current vs baseline (or vs previous)

```markdown
## Benchmark: <url>

| Metric | Baseline | Current | Delta |
|---|---|---|---|
| LCP | 2.1s | 2.4s | +14% 🔴 |
| FID | 45ms | 42ms | -7% 🟢 |
| CLS | 0.08 | 0.09 | +12% 🟡 |
| Bundle size | 245KB | 302KB | +23% 🔴 |
```

### Step 4: Flag regressions > 10%

Emit audit: `benchmark.compared` with deltas. If regression, recommend investigation.

## Use in CI

Add to PR check:
```yaml
- run: magneto benchmark $PREVIEW_URL --fail-over 10%
```

## Trigger Phrases
- "benchmark"
- "measure performance"
- "web vitals"
