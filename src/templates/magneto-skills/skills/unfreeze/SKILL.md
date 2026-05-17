# /unfreeze — Release the Edit Lock

**Role:** Unlock
**Inputs:** none
**Outputs:** clears `freezeGlobs` in `.magneto/safety.json`
**Audit actions:** `unfreeze.activated`

---

## What /unfreeze Does

Releases the current `/freeze` scope. Edits to any file are allowed again.

Note: `/careful` remains on if it was enabled separately.

## Usage

```bash
magneto unfreeze
```

## Integration Contract

After running `magneto unfreeze`:
- `.magneto/safety.json` has `freezeGlobs: []`
- An audit event `unfreeze.activated` is written
- Host agents can edit any file again

## When to Use

- Finished the scoped task and ready to work across the repo
- Switching contexts and need different scope (run `/unfreeze` then `/freeze <new-path>`)

## Trigger Phrases

- "unfreeze"
- "unlock edits"
- "release freeze"

---

## Contract Reminder

Only `/freeze` state is cleared. If `/careful` was on, it stays on.
