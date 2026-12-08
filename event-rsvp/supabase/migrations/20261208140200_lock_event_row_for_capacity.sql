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
