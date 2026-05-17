# /audit — Read the Tamper-Evident Audit Log

**Role:** Audit Log Reader
**Inputs:** filters (sprint, skill, time range)
**Outputs:** human-readable log or JSON
**Audit actions:** `audit.read`, `audit.verified`

---

## Why This Skill Exists — The Moat

Every Magneto skill invocation emits hash-chained events to `.magneto/audit.jsonl`. /audit lets humans read the log, verify its integrity, and replay sprint state.

Enterprise feature: **every AI action is traceable, reversible, governable**.

## Subcommands

### Tail
```bash
magneto audit tail                    # last 20 events
magneto audit tail --sprint <id>      # filter by sprint
magneto audit tail --skill review     # filter by skill
magneto audit tail --since 1h         # time filter
magneto audit tail --follow           # live stream
```

### Verify hash chain
```bash
magneto audit verify
```

Walks the chain and confirms:
- Each event's `prevHash` matches the previous event's `hash`
- Each event's `hash` is reproducible from its fields
- No gaps in `seq` numbers

Exit code 0 = intact. Non-zero = tampered or corrupted.

### Replay sprint state
```bash
magneto audit replay --sprint <id>
```

Reconstructs the sprint state by walking events:
- Sprint started at `<ts>` by `<actor>`
- /think drafted design with approach A
- /plan drafted plan; 5 files modify, 2 create
- /plan-eng-review scored: arch=8, tests=6
- /review found 2 block, 3 ask findings
- /ship opened PR #42
- ...

### Search
```bash
magneto audit search --action "*.fail*"
magneto audit search --actor alice@example.com --since 7d
magneto audit search --payload 'req=REQ-042'
```

## Event Format

```json
{
  "seq": 42,
  "ts": "2026-05-12T18:34:52.123Z",
  "actor": "alice@example.com",
  "skill": "review",
  "action": "review.findings_recorded",
  "sprintId": "s-20260512-1800",
  "payload": { "block": 2, "autoFixed": 3, "ask": 1, "note": 5 },
  "prevHash": "abc123...",
  "hash": "def456..."
}
```

## Compliance Export

```bash
magneto audit export --format json --since 30d > audit-export.json
magneto audit export --format csv --sprint s-... > sprint-audit.csv
```

For SOC2 / ISO 27001 / HIPAA auditors: export + verify the chain.

## Trigger Phrases
- "audit log"
- "show audit"
- "verify audit"
- "what did we do"
