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
