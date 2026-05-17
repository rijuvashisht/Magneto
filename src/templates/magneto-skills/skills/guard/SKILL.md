# /guard — /careful + /freeze Combined

**Role:** Full Safety
**Inputs:** one or more path globs
**Outputs:** updates `.magneto/safety.json` (activates both careful + freeze)
**Audit actions:** `guard.activated`

---

## What /guard Does

Activates both `/careful` (destructive-command warnings) AND `/freeze` (edit scope lock) in one command. Use this for:
- Production work
- Debugging critical systems
- Any time the cost of a mistake > the cost of friction

## Activation

```bash
magneto guard src/payments          # full safety, scoped to src/payments
magneto guard src/payments src/api  # both /careful and /freeze on multiple globs
```

To release:
```bash
magneto unfreeze       # release freeze only, keep careful on
magneto careful --off  # release careful only, keep freeze on
```

## Integration Contract

Honor both contracts:
1. `/careful` — warn before destructive commands (see `/careful` skill)
2. `/freeze` — refuse edits outside scope (see `/freeze` skill)

## Example

```
User: /guard src/payments
Agent: /guard activated.
       /careful: ON
       /freeze: src/payments

User: Fix the bug in Payment.charge() — it double-charges on retry.
Agent: Scope check: src/payments/Payment.ts → allowed ✓
       [makes minimal fix]
       [runs tests]

User: Great, now rm -rf the old payment logs directory
Agent: /careful is ON. `rm -rf /var/log/payments/old` matches:
       ● Recursive file removal — critical

       Proceed anyway? Type "yes run this" to confirm.
```

## Trigger Phrases

- "guard mode"
- "max safety"
- "production mode"

---

## Contract Reminder

Honor both `/careful` and `/freeze` contracts simultaneously. When in doubt, ask the user.
