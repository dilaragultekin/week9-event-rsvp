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
