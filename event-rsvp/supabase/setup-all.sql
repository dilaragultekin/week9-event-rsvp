-- setup-all.sql: every file in supabase/migrations/, in order, for pasting into the Supabase SQL Editor.
-- Generated; do not edit by hand. Re-create with:  bash supabase/make-setup-all.sh

-- ============ 20261208125946_create_events_and_rsvps_tables.sql ============
/*
# Create events and rsvps tables (single-tenant, no auth)

1. New Tables
- `events`: id, title, description, starts_at, location, capacity (>0), created_at.
- `rsvps`: id, event_id (FK to events, cascade delete), name, email, status ('yes'/'no'),
  created_at. Unique on (event_id, email) so the same email updates its RSVP instead
  of duplicating.
2. Security
- RLS enabled on both tables (policies added in a follow-up migration).
- No grants yet; added with the policies.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  location text NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text NOT NULL,
  status text NOT NULL CHECK (status IN ('yes', 'no')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT rsvps_event_email_unique UNIQUE (event_id, email)
);

CREATE INDEX IF NOT EXISTS rsvps_event_id_idx ON rsvps (event_id);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE rsvps ENABLE ROW LEVEL SECURITY;

-- ============ 20261208130012_add_events_rsvps_policies.sql ============
/*
# Add RLS policies and grants for events and rsvps

1. Security
- Grant anon + authenticated full CRUD on both tables (app is intentionally
  public/shared, no sign-in).
- Four separate policies per table (SELECT/INSERT/UPDATE/DELETE), all
  USING(true)/WITH CHECK(true) — acceptable here because the data is
  intentionally public and capacity is enforced by the enforce_capacity trigger
  (added in the next migration).
*/

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON rsvps TO anon, authenticated;

DROP POLICY IF EXISTS "events_select" ON events;
CREATE POLICY "events_select" ON events FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "events_insert" ON events;
CREATE POLICY "events_insert" ON events FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "events_update" ON events;
CREATE POLICY "events_update" ON events FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "events_delete" ON events;
CREATE POLICY "events_delete" ON events FOR DELETE
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rsvps_select" ON rsvps;
CREATE POLICY "rsvps_select" ON rsvps FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "rsvps_insert" ON rsvps;
CREATE POLICY "rsvps_insert" ON rsvps
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "rsvps_update" ON rsvps;
CREATE POLICY "rsvps_update" ON rsvps
FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "rsvps_delete" ON rsvps;
CREATE POLICY "rsvps_delete" ON rsvps FOR DELETE
TO anon, authenticated USING (true);

-- ============ 20261208130021_add_rsvps_triggers.sql ============
/*
# Add trigger functions for rsvps (email normalization + capacity enforcement)

1. Logic
- `lowercase_rsvp_email`: normalizes email to lowercase before write, so
  deduplication and the uniqueness constraint are consistent.
- `enforce_capacity`: rejects a new or updated RSVP with status 'yes' when the
  event already has `capacity` yes-attendees (excluding the row being written).
  Raises a friendly error the UI can show. This enforces capacity server-side
  for every client, regardless of what the UI allows.
2. Triggers
- Both run BEFORE INSERT OR UPDATE on `rsvps`, per row.
*/

CREATE OR REPLACE FUNCTION lowercase_rsvp_email()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.email := lower(NEW.email);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION enforce_capacity()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  event_capacity integer;
  yes_count integer;
BEGIN
  SELECT capacity INTO event_capacity FROM events WHERE id = NEW.event_id;
  IF event_capacity IS NULL THEN
    RAISE EXCEPTION 'The event could not be found.';
  END IF;

  SELECT count(*) INTO yes_count
  FROM rsvps
  WHERE event_id = NEW.event_id
    AND status = 'yes'
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF NEW.status = 'yes' AND yes_count >= event_capacity THEN
    RAISE EXCEPTION 'Event full: this event has reached its capacity of % yes-attendees.', event_capacity;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rsvps_lowercase_email ON rsvps;
CREATE TRIGGER rsvps_lowercase_email
BEFORE INSERT OR UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION lowercase_rsvp_email();

DROP TRIGGER IF EXISTS rsvps_enforce_capacity ON rsvps;
CREATE TRIGGER rsvps_enforce_capacity
BEFORE INSERT OR UPDATE ON rsvps
FOR EACH ROW EXECUTE FUNCTION enforce_capacity();

-- ============ 20261208140000_rsvps_insert_only.sql ============
/*
# RSVPs are insert-only for the public (fix 2)

Problem: the app saved RSVPs with an upsert on (event_id, email), and the generated policies gave
the public `anon` role UPDATE and DELETE on every RSVP. So anyone who typed another person's email
could silently change that person's RSVP (name and yes/no), or delete it.

Fix: the public roles may only INSERT and read RSVPs. A second RSVP with the same email for the same
event now fails on the existing unique constraint, and the app shows "already RSVPed" instead of
overwriting. Changing an RSVP becomes an organizer task (dashboard / SQL) until the app has sign-in.
*/

REVOKE UPDATE, DELETE ON rsvps FROM anon, authenticated;
DROP POLICY IF EXISTS "rsvps_update" ON rsvps;
DROP POLICY IF EXISTS "rsvps_delete" ON rsvps;

-- ============ 20261208140100_hide_attendee_emails.sql ============
/*
# Hide attendee emails from the public API (fix 1)

Problem: the generated grants let the public `anon` key run `SELECT * FROM rsvps`, so anyone
could download every attendee's name AND email, and the event page printed the emails too.

Fix: column-level privileges. The public roles may still read the columns the UI needs
(id, event_id, name, status, created_at) but not `email`. Email is still written on INSERT
(so the unique (event_id, email) rule keeps working); it just cannot be read back.
Depends on 20261208140000 (no more upsert, which needed to read `email`).
*/

REVOKE SELECT ON rsvps FROM anon, authenticated;
GRANT SELECT (id, event_id, name, status, created_at) ON rsvps TO anon, authenticated;

-- ============ 20261208140200_lock_event_row_for_capacity.sql ============
/*
# Serialize "yes" RSVPs per event so capacity cannot be overbooked (fix 3)

Problem: enforce_capacity() counted the existing "yes" rows and then let the insert through.
Two RSVPs for the last spot arriving at the same time both counted (capacity - 1), both passed,
and the event ended up over capacity. (Reproduced in tests/db: capacity 1 -> 2 yes.)

Fix: lock the event row with SELECT ... FOR UPDATE before counting. A second transaction for the
same event waits until the first commits, then counts again and sees the event is full. Different
events do not block each other. The function now runs as its owner (SECURITY DEFINER) with a fixed
search_path, so the check does not depend on what the caller's role is allowed to read.
*/

CREATE OR REPLACE FUNCTION enforce_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  event_capacity integer;
  yes_count integer;
BEGIN
  -- Lock this event's row: concurrent RSVPs for the same event are checked one at a time.
  SELECT capacity INTO event_capacity FROM events WHERE id = NEW.event_id FOR UPDATE;
  IF event_capacity IS NULL THEN
    RAISE EXCEPTION 'The event could not be found.';
  END IF;

  SELECT count(*) INTO yes_count
  FROM rsvps
  WHERE event_id = NEW.event_id
    AND status = 'yes'
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF NEW.status = 'yes' AND yes_count >= event_capacity THEN
    RAISE EXCEPTION 'Event full: this event has reached its capacity of % yes-attendees.', event_capacity;
  END IF;

  RETURN NEW;
END;
$$;

-- ============ 20261208140300_capacity_not_below_attendees.sql ============
/*
# Capacity cannot be set below the number of people already going (fix 4)

Problem: editing an event accepted any capacity >= 1, even one smaller than the current number of
"yes" RSVPs. A capacity-2 event with 2 attendees could be changed to capacity 1, leaving it
over-booked ("2 of 1 spots filled").

Fix: a BEFORE UPDATE trigger on events rejects a capacity below the current "yes" count with a
message the edit form shows as-is. The UPDATE already holds the event row lock, and RSVPs take the
same lock (20261208140200), so a concurrent "yes" cannot slip in between the count and the change.
*/

CREATE OR REPLACE FUNCTION capacity_not_below_attendees()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  yes_count integer;
BEGIN
  SELECT count(*) INTO yes_count FROM rsvps WHERE event_id = NEW.id AND status = 'yes';
  IF NEW.capacity < yes_count THEN
    RAISE EXCEPTION 'Capacity cannot be lower than the % people who are already going.', yes_count;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS events_capacity_not_below_attendees ON events;
CREATE TRIGGER events_capacity_not_below_attendees
BEFORE UPDATE OF capacity ON events
FOR EACH ROW EXECUTE FUNCTION capacity_not_below_attendees();

-- ============ 20261208140400_reject_rsvps_to_past_events.sql ============
/*
# No RSVPs to events that already happened (fix 5)

Problem: the event page labels past events "Past event" but still shows the RSVP form, and the
database accepts the RSVP, so people could "attend" last week's party and use up capacity.

Fix: enforce_capacity() also rejects RSVPs to events whose start time is in the past (checked
under the same event row lock). The UI hides the RSVP form for past events.
*/

CREATE OR REPLACE FUNCTION enforce_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  event_capacity integer;
  event_start timestamptz;
  yes_count integer;
BEGIN
  -- Lock this event's row: concurrent RSVPs for the same event are checked one at a time.
  SELECT capacity, starts_at INTO event_capacity, event_start
  FROM events WHERE id = NEW.event_id FOR UPDATE;
  IF event_capacity IS NULL THEN
    RAISE EXCEPTION 'The event could not be found.';
  END IF;

  IF TG_OP = 'INSERT' AND event_start < now() THEN
    RAISE EXCEPTION 'This event has already taken place, so RSVPs are closed.';
  END IF;

  SELECT count(*) INTO yes_count
  FROM rsvps
  WHERE event_id = NEW.event_id
    AND status = 'yes'
    AND (TG_OP = 'INSERT' OR id <> NEW.id);

  IF NEW.status = 'yes' AND yes_count >= event_capacity THEN
    RAISE EXCEPTION 'Event full: this event has reached its capacity of % yes-attendees.', event_capacity;
  END IF;

  RETURN NEW;
END;
$$;
