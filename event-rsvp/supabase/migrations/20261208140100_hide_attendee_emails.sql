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
