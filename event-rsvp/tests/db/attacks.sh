#!/usr/bin/env bash
# Run the same attacks against a database built from a given set of migrations.
# usage: attacks.sh <dbname>   (normally called by run.sh)
DB=$1
P="psql -U ${PGUSER:-postgres} -d $DB -X -q -A -t"
q() { $P -c "SET ROLE anon; $1" 2>&1 | sed 's/^/    /'; }

$P -c "DELETE FROM events;" >/dev/null
$P -c "INSERT INTO events (id,title,starts_at,location,capacity) VALUES
 ('11111111-1111-1111-1111-111111111111','Meetup',now()+interval '7 days','Hall A',2),
 ('22222222-2222-2222-2222-222222222222','Last week party',now()-interval '7 days','Hall B',10),
 ('33333333-3333-3333-3333-333333333333','Race test',now()+interval '7 days','Hall C',1);" >/dev/null
$P -c "INSERT INTO rsvps (event_id,name,email,status) VALUES
 ('11111111-1111-1111-1111-111111111111','Alice','alice@example.com','yes'),
 ('11111111-1111-1111-1111-111111111111','Bob','bob@example.com','yes');" >/dev/null

echo "## 1. Anyone (role anon) can read every attendee's email"
echo "  SELECT name, email FROM rsvps;"
q "SELECT name || ' <' || email || '>' FROM rsvps ORDER BY name;"

echo; echo "## 2. Anyone can overwrite someone else's RSVP by reusing their email (what the app's upsert does)"
echo "  INSERT ... ON CONFLICT (event_id,email) DO UPDATE  as  'Mallory' with alice@example.com, status no"
q "INSERT INTO rsvps (event_id,name,email,status) VALUES ('11111111-1111-1111-1111-111111111111','Mallory','alice@example.com','no') ON CONFLICT (event_id,email) DO UPDATE SET name=EXCLUDED.name, status=EXCLUDED.status RETURNING 'stored: '||name||' <'||email||'> '||status;"

echo; echo "## 3. Capacity can be lowered below the confirmed attendees"
$P -c "UPDATE rsvps SET status='yes', name='Alice' WHERE email='alice@example.com';" >/dev/null
echo "  event has 2 yes; UPDATE events SET capacity = 1"
q "UPDATE events SET capacity=1 WHERE id='11111111-1111-1111-1111-111111111111' RETURNING 'capacity now '||capacity;"
echo "  yes-attendees vs capacity:"
$P -c "SELECT '    '||count(*) FILTER (WHERE r.status='yes')||' yes / capacity '||e.capacity FROM events e LEFT JOIN rsvps r ON r.event_id=e.id WHERE e.id='11111111-1111-1111-1111-111111111111' GROUP BY e.capacity;"

echo; echo "## 4. RSVP 'yes' to an event that already happened"
q "INSERT INTO rsvps (event_id,name,email,status) VALUES ('22222222-2222-2222-2222-222222222222','Carol','carol@example.com','yes') RETURNING 'accepted: '||name||' '||status;"

echo; echo "## 5. Race: two 'yes' RSVPs for the LAST spot (capacity 1) at the same time"
# session A inserts and holds its transaction open for 2s; session B inserts meanwhile
( $P -c "SET ROLE anon; BEGIN; INSERT INTO rsvps (event_id,name,email,status) VALUES ('33333333-3333-3333-3333-333333333333','Dan','dan@example.com','yes'); SELECT pg_sleep(2); COMMIT;" > /tmp/raceA.txt 2>&1 & )
sleep 0.5
$P -c "SET ROLE anon; INSERT INTO rsvps (event_id,name,email,status) VALUES ('33333333-3333-3333-3333-333333333333','Eve','eve@example.com','yes');" > /tmp/raceB.txt 2>&1
sleep 2.5
a=$(tr -s "\n " " " < /tmp/raceA.txt | xargs); b=$(tr -s "\n " " " < /tmp/raceB.txt | xargs)
echo "  session A (Dan): ${a:-accepted}"
echo "  session B (Eve): ${b:-accepted}"
$P -c "SELECT '    result: '||count(*)||' yes for capacity '||max(e.capacity) FROM rsvps r JOIN events e ON e.id=r.event_id WHERE e.id='33333333-3333-3333-3333-333333333333' AND r.status='yes';"
