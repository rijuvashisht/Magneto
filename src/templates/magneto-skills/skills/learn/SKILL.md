# /learn — Manage Persistent Magneto Memory

**Role:** Memory Manager
**Inputs:** optional query, tags, or new learning
**Outputs:** `.magneto/memory/` updates
**Audit actions:** `learn.recorded`, `learn.pruned`, `learn.exported`

---

## What /learn Does

Magneto's memory store is a cross-session knowledge base of:
- **Patterns** — coding conventions established in the codebase
- **Anti-patterns** — things that were explicitly rejected
- **Decisions** — architectural choices with rationale
- **Bugs** — past bug + fix pairs for regression memory
- **Personas** — user-specific preferences

This skill manages that store.

## Subcommands

### View
```bash
magneto learn list              # recent learnings
magneto learn search <query>    # semantic/keyword search
magneto learn show --tag patterns
```

### Record
```bash
magneto learn save --tags pattern "When error Result<T>, the error branch must include a requestId"
magneto learn save --tags anti-pattern "Don't inline configuration; load via src/config/*"
```

### Manage
```bash
magneto learn prune --older-than 90d --importance-below 3
magneto learn export > learnings.json
magneto learn import learnings.json
```

## When to Record

- After /retro identifies a pattern or anti-pattern
- After /review catches a repeated mistake
- After /investigate resolves a novel bug
- After user explicitly says "remember this"

## When NOT to Record

- One-off decisions that don't generalize
- Things the graph already captures (module structure)
- Private data (never record credentials or PII)

## Trigger Phrases
- "remember this"
- "save this learning"
- "what do you know about"
- "show me memory"

---

## Contract Reminder
- Never save credentials or PII
- Always tag new learnings for later retrieval
- Prefer updating existing memory over creating duplicates
