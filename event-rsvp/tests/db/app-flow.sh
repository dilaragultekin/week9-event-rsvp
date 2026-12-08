#!/usr/bin/env bash
# Regression checks: what the app normally does must still work for the public "anon" role.
# usage: app-flow.sh <dbname>   (called by run.sh)
DB=$1
P="psql -U ${PGUSER:-postgres} -d $DB -X -q -A -t"
pass=0; fail=0
check() { # name, expected-substring, sql
  out=$($P -c "SET ROLE anon; $3" 2>&1 | tr '\n' ' ')
  if [[ "$out" == *"$2"* ]]; then echo "  PASS  $1"; pass=$((pass+1)); else echo "  FAIL  $1 -> $out"; fail=$((fail+1)); fi
}
E=44444444-4444-4444-4444-444444444444
check "create an event"            "Flow"  "INSERT INTO events (id,title,starts_at,location,capacity) VALUES ('$E','Flow',now()+interval '3 days','Room 1',2) RETURNING title"
check "list events"                "Flow"  "SELECT title FROM events WHERE id='$E'"
check "edit an event"              "Flow 2" "UPDATE events SET title='Flow 2', capacity=3 WHERE id='$E' RETURNING title"
check "RSVP yes"                   "yes"   "INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','Ann','Ann@Example.com','yes') RETURNING status"
check "RSVP no"                    "no"    "INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','Ben','ben@example.com','no') RETURNING status"
check "list attendees (no email)"  "Ann"   "SELECT string_agg(name||':'||status, ',' ORDER BY name) FROM rsvps WHERE event_id='$E'"
check "count yes vs capacity"      "1"     "SELECT count(*) FILTER (WHERE status='yes') FROM rsvps WHERE event_id='$E'"
check "same email again -> duplicate" "duplicate key" "INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','Ann2','ann@example.com','yes')"
check "fill up, then 'Event full'"  "Event full" "INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','C','c@x.io','yes'),('$E','D','d@x.io','yes'),('$E','F','f@x.io','yes')"
check "'no' still allowed when full" "no"  "INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','G','g@x.io','yes'),('$E','H','h@x.io','yes') ON CONFLICT DO NOTHING; INSERT INTO rsvps (event_id,name,email,status) VALUES ('$E','I','i@x.io','no') RETURNING status"
check "delete an event (cascades RSVPs)" "0" "DELETE FROM events WHERE id='$E'; SELECT count(*) FROM rsvps WHERE event_id='$E'"
echo "  app flow: $pass passed, $fail failed"
[ $fail -eq 0 ]
