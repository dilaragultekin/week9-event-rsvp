# Event RSVP

A small web app to create events and collect RSVPs with a capacity limit. It was generated with
[bolt.new](https://bolt.new/) from the course prompt (see the write-up), then evaluated and
fixed by hand (see [`../writeup.md`](../writeup.md)).

- Create, view, edit and delete events (title, description, date/time, location, capacity).
- Visitors RSVP **yes** or **no** with name and email; one RSVP per email per event.
- Capacity is enforced in the database: once full, new "yes" RSVPs get **"Event full"**.
- Live "N of capacity spots filled" count; past events are closed for RSVPs.

**Stack:** React 18 + TypeScript + Vite 7 + Tailwind CSS, talking directly to a
**Supabase** (PostgreSQL) database with `@supabase/supabase-js`. "Bolt Database" is a Supabase project.

---

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | **20.19+ or 22.12+** (required by Vite 7) | `node --version` |
| npm | comes with Node | `npm --version` |
| A Supabase project | free tier is enough | [supabase.com](https://supabase.com) or the Bolt project's database |

## Install

```bash
cd event-rsvp
npm install
```

## Environment variables

Create `event-rsvp/.env` (it is git-ignored, never commit it):

```bash
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-project-anon-public-key>
```

| Variable | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | Supabase dashboard → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | same page → `anon` `public` key |

The anon key is meant to be public (it ships in the browser bundle). That is why all the rules
live in the database (grants, row-level security and triggers), not in the frontend. Without these
two variables the app stops at start-up with "Missing Supabase configuration".

## Database setup

Create the tables, rules and triggers in your Supabase project, either:

- **Dashboard (easiest):** SQL Editor → New query → paste the whole of
  [`supabase/setup-all.sql`](supabase/setup-all.sql) → Run. It is every migration in order.
- **Supabase CLI:** `supabase link --project-ref <ref>` then `supabase db push`
  (applies [`supabase/migrations/`](supabase/migrations) in filename order).

The first three files are Bolt's original schema; the last five (`2026120814xxxx_*`) are the fixes
described in the write-up. **If you reuse the database Bolt created, you still have to apply those
five fixes** — otherwise the security problems remain.

## Run

```bash
npm run dev          # http://localhost:5173
```

Production build and preview:

```bash
npm run build        # outputs dist/
npm run preview      # serves dist/ on http://localhost:4173
```

## Checks

```bash
npm run typecheck    # TypeScript
npm run lint         # ESLint
```

**Database tests** (need a local PostgreSQL 15+ and `psql`; no Supabase account needed):

```bash
# e.g. a throwaway server:  initdb -D /tmp/pg && pg_ctl -D /tmp/pg -o "-p 5433" start
PGHOST=localhost PGPORT=5433 bash tests/db/run.sh                   # all migrations (fixed)
PGHOST=localhost PGPORT=5433 bash tests/db/run.sh 20261208130021    # Bolt's schema only
```

`run.sh` builds a fresh database from the migrations, runs five attacks as Supabase's public
`anon` role (they must fail) and eleven normal-use checks (they must pass). Saved outputs:
[`docs/evidence/db-attacks-before.txt`](docs/evidence/db-attacks-before.txt),
[`docs/evidence/db-attacks-after.txt`](docs/evidence/db-attacks-after.txt).

## Limits (by design, no sign-in)

- Anyone with the URL can create, edit and delete events — the prompt asked for no accounts.
- An RSVP cannot be changed by the visitor (that was how others' RSVPs could be overwritten);
  the organizer changes it in the Supabase dashboard.

## Project layout

```
event-rsvp/
├── src/
│   ├── App.tsx                 # routing: list ↔ /event/:id
│   ├── pages/                  # EventsPage (list + create), EventDetailPage (detail, edit, RSVP)
│   ├── components/             # EventCard, EventForm, RsvpForm
│   └── lib/                    # api.ts (Supabase calls), validation, formatting, types
├── supabase/migrations/        # schema, grants, RLS policies, triggers (+ 5 fixes)
├── tests/db/                   # local PostgreSQL attack + regression checks
└── docs/evidence/              # test outputs before / after the fixes
```
