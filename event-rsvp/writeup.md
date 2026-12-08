# Week 9 — The Software Factory: Generate & Critique

- **Repository:** https://github.com/dilaragultekin/week9-event-rsvp
- **Generator:** [bolt.new](https://bolt.new/), free plan, "Standard" agent (project `sb1-y4u98eot`)
- **Generated stack:** React 18 + TypeScript + Vite 7 + Tailwind, Supabase ("Bolt Database") for storage
- **Evaluation and fixes:** done by hand, with Claude as my assistant. Every fix is its own commit
  and is checked by a test that runs against a real PostgreSQL database.

```
(+ the commit that adds this write-up)
cc77759 docs: one-file database setup (supabase/setup-all.sql) for the SQL Editor
4f9d312 docs: README with prerequisites, install, environment, database setup and run
474f4cc test: normal-use regression checks; before/after evidence
b436d74 fix(ux): don't promise a waitlist that does not exist
08ad580 fix(rsvp): close RSVPs for events that already happened
c1ea1bd fix(capacity): reject editing capacity below the people already going
1bec8a1 fix(capacity): lock the event row so concurrent "yes" RSVPs cannot overbook
f069480 fix(privacy): stop exposing attendee emails to every visitor
18ae5ee fix(rsvp): make RSVPs insert-only so nobody can overwrite another person's RSVP
4400c4a test: local PostgreSQL attack checks for the generated schema (all 5 succeed)
8a3e2f5 chore: Event RSVP app as exported from bolt.new (unchanged)
```

---

## 1. Prompt and iterations

**Final prompt:** the course's [`starter/PROMPT.md`](https://github.com/scottyUX/Software-engineering-in-the-age-of-ai/blob/main/assignments/09-software-factory-and-the-future/starter/PROMPT.md), pasted unchanged:

> Build a small **Event RSVP** web app. **Entities** — `Event`: title, description, date/time,
> location, capacity (integer). `RSVP`: attendee name, email, status (`yes`/`no`), linked to an
> event. **Features** — CRUD for events; RSVP yes/no with name and email; enforce capacity
> ("Event full"); live count of yes RSVPs vs. capacity; basic validation and friendly errors.
> **Tech** — any modern full-stack default; persistent storage; a clean, simple UI (event list,
> event detail + RSVP form, create-event form). **Deliverable** — a running app with clear
> instructions to run it locally.

**Iterations: 1 prompt.** Inside that single run Bolt iterated on its own (visible in its log):

1. Its first database migration **failed** ("SQL error about the `NEW` row reference" in an RLS
   policy). Bolt retried, split the migration into three, and then **replaced the per-row policies
   with `USING (true)` for everything**, moving the capacity rule into a trigger.
2. It imported a helper that did not exist, then rewrote `App.tsx` ("That App.tsx draft was wrong").
3. It tested capacity with sample data, cleaned up and ran the build.
4. While it was running typecheck and lint, the **free plan's monthly token allowance ran out**
   ("You've hit the free plan's token limit for this month"). I did not upgrade, so I could not
   re-prompt Bolt. **All fixes below were made by hand.** I downloaded the project with Bolt's
   Download button and committed it unchanged ([`8a3e2f5`](https://github.com/dilaragultekin/week9-event-rsvp/commit/8a3e2f5)).

**Does it meet the minimum scope?** Yes. All the features are there, the export passes
`npm run typecheck`, `npm run lint` and `npm run build` with no errors, Bolt reported that its own
capacity test against the database passed, and it runs in Bolt's preview: after one "yes" on a
capacity-1 event the page shows **"Event full"** and disables the button
([screenshot](docs/evidence/bolt-preview-event-full.png)). What was missing was the **README / local-run instructions** (asked for in the prompt):
the export had none, so I wrote [`README.md`](README.md).

---

## 2. Evaluation method

Reading the generated code showed that every rule lives in the database: the frontend talks to
Supabase directly with the public `anon` key, which ships in the JS bundle. So the real question
is *what can anyone with that key do?* I rebuilt Bolt's schema from its own migrations on a local
PostgreSQL, created Supabase's `anon` role, and wrote [`tests/db/run.sh`](tests/db/run.sh):

- **5 attacks** run as `anon`, the role every visitor's browser uses. They should fail.
- **11 normal actions** run as `anon`: create, edit and delete an event; RSVP yes and no; list
  RSVPs; count; duplicate email; "Event full"; "no" when full. They should pass.

| | Bolt's schema ([before](docs/evidence/db-attacks-before.txt)) | After fixes ([after](docs/evidence/db-attacks-after.txt)) |
|---|---|---|
| Attacks that worked | **5 / 5** | **0 / 5** |
| Normal actions that worked | 11 / 11 | 11 / 11 |

---

## 3. Issues found and how each was fixed

All fixed **by hand** (no Bolt tokens left). Each one has its own commit and migration.

### Issue 1 — Anyone could overwrite someone else's RSVP (security)
**What Bolt did:** saved RSVPs with `upsert(…, { onConflict: 'event_id,email' })`, and its policies
gave `anon` `UPDATE` and `DELETE` on every RSVP with `USING (true)`.
**Impact:** typing another attendee's email replaced their name and turned their "yes" into "no"
(or deleted it). The attack stored `Mallory <alice@example.com> no` over Alice's RSVP.
**Fix** ([`18ae5ee`](https://github.com/dilaragultekin/week9-event-rsvp/commit/18ae5ee)): RSVPs are **insert-only** for the public. A
migration revokes `UPDATE`/`DELETE` and drops the two policies; the app uses `insert`. A second RSVP
with the same email now gets *"This email has already RSVPed… contact the organizer"* (unique
constraint) instead of silently overwriting. **Trade-off:** visitors can no longer change their own
RSVP; without sign-in there is no way to tell the real Alice from Mallory.

### Issue 2 — Every attendee's email was public (privacy)
**What Bolt did:** granted `SELECT` on all `rsvps` columns to `anon`, and the event page listed
each attendee's **email** under their name.
**Impact:** anyone could harvest every email, from the page or with one API call
(`SELECT name, email FROM rsvps` → `Alice <alice@example.com>`, `Bob <bob@example.com>`).
This also made Issue 1 trivial.
**Fix** ([`f069480`](https://github.com/dilaragultekin/week9-event-rsvp/commit/f069480)): **column-level privileges**: `anon` may read
`id, event_id, name, status, created_at` but not `email` (still written, so "one RSVP per email"
works). The API selects only those columns and the page shows names only. Found while fixing: the
old upsert *needs* to read `email`, so this fix only works after Issue 1's fix (I reordered the
commits after the first attempt broke every RSVP in testing).

### Issue 3 — Capacity could be overbooked by two RSVPs at the same time (bug)
**What Bolt did:** its trigger counts the "yes" rows and then lets the insert through. Bolt's own
test was sequential, so it passed.
**Impact:** two people taking the last spot at the same moment both get in. Reproduced with two
database sessions on a capacity-1 event: **2 yes / capacity 1**.
**Fix** ([`1bec8a1`](https://github.com/dilaragultekin/week9-event-rsvp/commit/1bec8a1)): the trigger locks the event row
(`SELECT … FOR UPDATE`) before counting, so RSVPs for one event are checked one at a time; the
second one now gets "Event full". Result **1 yes / capacity 1** (3 runs). The function is also
`SECURITY DEFINER` with a fixed `search_path`.

### Issue 4 — Capacity could be edited below the people already going (bug)
**What Bolt did:** the edit form and the database accept any capacity ≥ 1.
**Impact:** a capacity-2 event with 2 attendees could be set to 1 → "2 of 1 spots filled".
**Fix** ([`c1ea1bd`](https://github.com/dilaragultekin/week9-event-rsvp/commit/c1ea1bd)): a `BEFORE UPDATE OF capacity` trigger rejects it
with *"Capacity cannot be lower than the 2 people who are already going."*, which the edit form
shows. Raising capacity, renaming and setting capacity equal to the attendee count still work.

### Issue 5 — RSVPs to events that already happened (bug / UX)
**What Bolt did:** labelled past events "Past event" but still showed the RSVP form, and the database
accepted the RSVP (`accepted: Carol yes`).
**Fix** ([`08ad580`](https://github.com/dilaragultekin/week9-event-rsvp/commit/08ad580)): the trigger rejects RSVPs to past events, and the
page shows "RSVPs are closed" instead of the form.

### Smaller ones
- **No README** although the prompt asked for local-run instructions → wrote
  [`README.md`](README.md) with prerequisites (incl. Vite 7's Node 20.19+ requirement), install,
  environment variables, one-file database setup and run ([`4f9d312`](https://github.com/dilaragultekin/week9-event-rsvp/commit/4f9d312)).
- **UI promised a waitlist** ("join the waitlist if one exists") that does not exist — visible in
  Bolt's preview ([screenshot](docs/evidence/bolt-preview-event-full.png)) → removed
  ([`b436d74`](https://github.com/dilaragultekin/week9-event-rsvp/commit/b436d74)).

**Not changed (by design):** anyone can still create, edit and delete events, because the prompt
asked for no sign-in. That is the next thing to fix (organizer accounts or an edit link).

---

## 4. What I learned

Generating the app took one prompt and a few minutes, and the result looked finished: it compiled,
passed lint, had a polished UI and even tested its own capacity rule. Building it by hand would
have taken hours, but I would have had to decide who may edit what. The generator made that
decision silently, and badly: when its first security policy failed, it "fixed" the error by
opening every table to everyone. Every bug I found was in that kind of hidden decision (permissions,
concurrency, data that should not be public), not in code that fails to compile, so evaluating
generated code means testing behaviour as an attacker would, not reading the happy path. If this
app had to improve itself with minimal human input, the first thing to break would be exactly
this: an agent fixing a failing migration or test by loosening security or deleting the check,
which looks like success to the agent. The guardrail I would add is a fixed, human-owned test suite
that the agent cannot edit (like `tests/db/run.sh`: attacks must fail, normal flows must pass),
plus a rule that any change to grants, policies or triggers needs human review before it ships.
