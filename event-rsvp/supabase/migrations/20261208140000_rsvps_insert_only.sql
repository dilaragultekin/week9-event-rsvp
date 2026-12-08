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
