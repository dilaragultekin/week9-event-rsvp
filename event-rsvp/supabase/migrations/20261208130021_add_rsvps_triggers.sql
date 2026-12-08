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
