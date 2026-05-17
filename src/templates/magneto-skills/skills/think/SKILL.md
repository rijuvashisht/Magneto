# /think — Graph-Grounded Forcing Questions

**Role:** YC Office Hours × Your-Actual-Repo
**Inputs:** user task description (conversational)
**Outputs:** `.magneto/sprints/<id>/design.md`
**Next skill:** `/plan`
**Audit actions:** `think.started`, `think.questions_asked`, `think.design_drafted`

---

## Why This Skill Exists

Most AI assistants skip straight to code. The result is wrong assumptions, overengineering, and features nobody asked for. **/think forces you through a structured interrogation before any code is written.**

Unlike generic "office hours" prompts, **/think is grounded in YOUR codebase.** Before asking "what's the real pain?", it reads your knowledge graph and asks: "You already have 3 auth implementations in communities 12, 18, and 47 — which are you extending, or are you replacing them all?"

That's the difference between gstack's `/office-hours` and Magneto's `/think`.

---

## The Protocol

### Step 1: Load codebase context (required before asking any question)

Run these commands and read the output:

```bash
magneto graph communities    # list top 20 communities with god nodes
magneto graph god-nodes      # most-connected files/symbols
magneto memory show --tags patterns,decisions   # past decisions
```

From that context, identify:
- **Existing implementations** related to the user's request (grep the graph for keywords from the task)
- **God nodes** they'll likely touch
- **Communities** the change will affect
- **Past learnings** from `.magneto/memory/` that apply

If the graph is not built, say:
> "I don't have a knowledge graph for this project yet. Run `magneto analyze && magneto graph build` first — it takes 1-5 minutes on a normal repo and makes every subsequent skill 10x more useful. Want me to proceed without the graph (less accurate) or wait?"

### Step 2: Start the sprint

```bash
magneto sprint new "<short-title>" --owner "<user>"
```

Write `.magneto/sprints/<id>/design.md` as you go (don't wait until the end).

Emit audit: `magneto audit add think.started --payload '{"sprintId":"..."}'`.

### Step 3: Ask the 6 forcing questions

**Don't ask all six up front.** Ask one, wait for the answer, push back if vague, ask the next. Use `AskUserQuestion` if the host supports it.

#### Q1: The Pain (grounded)

> "Describe the actual pain — with a specific recent example, not the abstract problem."

**Push back if:**
- They describe the solution ("I need to add X") — ask what X would enable that's missing today
- The pain is hypothetical — ask for a real instance that happened this week
- The pain is too broad — narrow to a single user action that failed

**Then ground:**
> "I looked at your codebase. You already have `<module X>` (community <N>, <Y> files) and `<module Y>`. Which one would this pain currently manifest in? Or is this a greenfield area?"

#### Q2: The Hidden Capability

Users say "daily briefing app." What they actually want is "personal chief of staff AI." Your job is to extract the bigger thing they're really asking for.

> "You said [feature]. I think you might actually be building [bigger category]. If that's right, you also need [capabilities A, B, C] — which of these matter?"

**Push back if:**
- User agrees too quickly — confirm with a concrete example
- User resists — note the disagreement in design.md and proceed with their scope

#### Q3: The Premise Challenge

List 3-5 premises the user implicitly made. For each, ask: agree, disagree, or adjust?

Example:
> "Your request assumes:
> 1. Users want to see all their calendars in one place (disagree: some prefer silos for work/life)
> 2. Events need to be processed in real time (disagree: daily batch may be enough)
> 3. The output is a daily digest (adjust: maybe weekly for executives, hourly for sales reps)
>
> Which of these do you want to keep, flip, or adjust?"

#### Q4: The Narrowest Wedge

> "If you had to ship something useful by **tomorrow**, what's the smallest slice that would solve the real pain for 1 user?"

**Push back if:**
- They propose more than 1 day of work
- The slice doesn't solve the pain from Q1

The wedge becomes the MVP. The full vision goes in a "Phase 2+" section of design.md.

#### Q5: The Graph-Aware Integration

Show them the graph context from Step 1:

> "You'll likely touch:
> - `<god-node-1>` (X callers, community Y) — which is the spine of [subsystem]
> - `<community-N>` — contains Z related files
>
> Are you extending these, replacing them, or building parallel?"

This is the single most important question and it's **impossible without a knowledge graph**. This is Magneto's moat.

#### Q6: The Non-Goals

> "What are the **three things this feature will NOT do** in v1?"

Push back if they list fewer than 3 — force them to articulate the boundary.

Emit audit: `magneto audit add think.questions_asked --payload '{"count":6}'`.

### Step 4: Generate 3 implementation alternatives

Propose exactly **3 approaches** with effort estimates:
- **Narrow wedge** (ship tomorrow, solves Q1 pain for 1 user)
- **Balanced** (ship this week, covers Q1+Q2 core capabilities)
- **Full vision** (ship this quarter, all of Q2 plus observability/ops)

For each, state:
- Which graph communities / god nodes it touches
- What new files it adds (rough count)
- What existing patterns it reuses (from `magneto memory show --tags patterns`)
- What it explicitly does NOT do (tie back to Q6 non-goals)

**Recommend one.** Usually the narrowest wedge. Say "ship tomorrow, learn from usage, expand."

### Step 5: Write design.md

Structure:

```markdown
# Design: <title>
**Sprint:** <id>
**Owner:** <user>
**Created:** <ISO timestamp>
**Graph loaded:** yes/no

## The Real Pain (Q1)
<concrete example>

## The Hidden Capability (Q2)
Requested: <what they said>
Actually: <what they're building>
Additional capabilities needed: <list>

## Premises (Q3)
- ✓ kept: <premise>
- ✗ flipped: <premise> — reason: <why>
- ~ adjusted: <premise> — new form: <adjustment>

## Narrowest Wedge (Q4)
<the 1-day slice>

## Codebase Integration (Q5)
- Touches: <god nodes>
- Community: <N> (<dominant type>, <size> nodes)
- Reuses pattern: <pattern from memory>
- New files (est.): <count>

## Non-Goals v1 (Q6)
1. <thing it won't do>
2. <thing it won't do>
3. <thing it won't do>

## Three Approaches

### Approach A: Narrow Wedge ⭐ RECOMMENDED
- Effort: <hours>
- Risk: <low/med/high>
- <description>

### Approach B: Balanced
- Effort: <days>
- <description>

### Approach C: Full Vision
- Effort: <weeks>
- <description>

## Recommendation
<Approach X, because ...>

## Open Questions for /plan
<things that need engineering decisions in the next skill>
```

Write it to `.magneto/sprints/<id>/design.md`.

Emit audit: `magneto audit add think.design_drafted --payload '{"approach":"A|B|C","wedgeEffortHours":N}'`.

### Step 6: Hand off

Print:

```
Design doc written: .magneto/sprints/<id>/design.md

Next: /plan
```

---

## When to Use /think

- Starting any new feature or change > 1 hour of work
- You find yourself saying "I think the user wants..."
- The request is ambiguous
- You're about to write code and haven't written a design

## When NOT to Use /think

- Typo fixes, dependency bumps, trivial refactors
- You're in the middle of implementation and just need a quick answer
- The user has an approved design doc already (skip to /plan)

## Trigger Phrases (voice-friendly)

- "let me think"
- "office hours"
- "reframe this"
- "think about this"
- "help me scope"

## Example Transcript

```
User: I want to build a daily briefing app for my calendar.

/think: Before I suggest anything, let me look at your codebase.
        [runs: magneto graph communities]
        [runs: magneto memory show --tags patterns]

        I see you have a calendar integration in src/integrations/gcal (community 12,
        8 files, god node: CalendarClient.ts) and a notification system in
        src/notifications (community 18).

        Q1: What's the actual pain — with a specific example from this week?

User:   Yesterday I had 9 meetings. Three had stale locations, one was with
        someone who left the company, and my prep for the 4pm pitch took
        45 minutes when it should have been 5.

/think: That's concrete. I'm going to push back on your framing:
        You said "daily briefing app." But you actually described three
        different problems:
        1. Event hygiene (stale locations, stale attendees)
        2. Prep automation (5min not 45min)
        3. Day-overview synthesis

        Which is the real pain? My guess: #2 (prep), because #3 is useless
        without it and #1 is downstream of an external source of truth.

        Q5 (graph-aware): You have gcal and notifications. You don't have
        a summarizer or a prep-doc generator. Your wedge looks like:
        "feed event + attendees + last-thread into an LLM, emit a prep doc."
        That's ~200 lines in a new src/prep/ community.

        Q6: Three things v1 will NOT do?

User:   Won't fix stale data. Won't sync to calendar. Won't do voice.

/think: Approved scope. Writing design.md.

        [writes .magneto/sprints/s-20260512-1900-daily-prep/design.md]
        [emits audit event think.design_drafted]

        Design doc ready. Run /plan to lock in architecture.
```

---

## Contract Reminder

- Consult `.magneto/graph.json` BEFORE asking generic questions
- Create sprint via `magneto sprint new` (auto-generates ID)
- Write to `.magneto/sprints/<id>/design.md`
- Emit audit events at each stage
- Recommend the narrowest wedge by default
- Hand off to `/plan` explicitly

**If you skip the graph lookup, you are not /think. You are generic office-hours. Don't.**
