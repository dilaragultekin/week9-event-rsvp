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
