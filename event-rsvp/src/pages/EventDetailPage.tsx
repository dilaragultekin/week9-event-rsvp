import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, CheckCircle2, Loader2, MapPin, Pencil, Users, XCircle } from 'lucide-react';
import EventForm from '@/components/EventForm';
import RsvpForm from '@/components/RsvpForm';
import { createRsvp, fetchEvent, fetchRsvps, updateEvent } from '@/lib/api';
import { formatDateTime, isPast } from '@/lib/format';
import type { EventWithCounts, Rsvp } from '@/lib/types';

interface Props {
  eventId: string;
  onBack: () => void;
}

export default function EventDetailPage({ eventId, onBack }: Props) {
  const [event, setEvent] = useState<EventWithCounts | null>(null);
  const [rsvps, setRsvps] = useState<Rsvp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [e, r] = await Promise.all([fetchEvent(eventId), fetchRsvps(eventId)]);
      setEvent(e);
      setRsvps(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this event.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading event…
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-rose-600">{error || 'Event not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to events
        </button>
      </div>
    );
  }

  const full = event.yesCount >= event.capacity;
  const past = isPast(event.starts_at);
  const pct = Math.min(100, Math.round((event.yesCount / event.capacity) * 100));
  const yesRsvps = rsvps.filter((r) => r.status === 'yes');
  const noRsvps = rsvps.filter((r) => r.status === 'no');

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        All events
      </button>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                past
                  ? 'bg-slate-100 text-slate-500'
                  : full
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {past ? 'Past event' : full ? 'Event full' : 'Open for RSVPs'}
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{event.title}</h1>
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-600 transition hover:bg-slate-50"
          >
            <Pencil className="h-4 w-4" />
            {editing ? 'Close editor' : 'Edit'}
          </button>
        </div>

        {event.description && (
          <p className="mt-4 text-slate-600 leading-relaxed">{event.description}</p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <CalendarDays className="h-4 w-4 text-slate-400 shrink-0" />
            {formatDateTime(event.starts_at)}
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
            {event.location}
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-sm mb-1.5">
            <span className="flex items-center gap-2 text-slate-700">
              <Users className="h-4 w-4 text-slate-400" />
              {event.yesCount} of {event.capacity} spots filled
              {full && !past && (
                <span className="ml-1 font-medium text-rose-600">— Event full</span>
              )}
            </span>
            <span className="text-xs text-slate-400">{pct}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                full ? 'bg-rose-500' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {editing && (
          <div className="mt-8 rounded-xl border border-slate-200 p-5">
            <h2 className="mb-4 text-base font-semibold text-slate-900">Edit event</h2>
            <EventForm
              initial={event}
              submitLabel="Save changes"
              onCancel={() => setEditing(false)}
              onSubmit={async (values) => {
                await updateEvent(event.id, values);
                setEditing(false);
                await load();
              }}
            />
          </div>
        )}
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">RSVP to this event</h2>
        <p className="mt-1 text-sm text-slate-500">
          Let the organizer know if you can make it.
        </p>
        <div className="mt-5">
          {past ? (
            <p className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
              This event has already taken place, so RSVPs are closed.
            </p>
          ) : (
            <RsvpForm
              event={event}
              existing={null}
              onSubmit={async (input) => {
                await createRsvp({ event_id: event.id, ...input });
                await load();
              }}
            />
          )}
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">Who's coming</h2>
        {yesRsvps.length === 0 && noRsvps.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No RSVPs yet — be the first!</p>
        ) : (
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Going ({yesRsvps.length})
              </h3>
              <ul className="mt-3 space-y-2">
                {yesRsvps.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg bg-emerald-50/60 px-3 py-2 text-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-semibold text-white">
                      {r.name.trim().charAt(0).toUpperCase() || '?'}
                    </span>
                    <span>
                      <span className="font-medium text-slate-900">{r.name}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="flex items-center gap-2 text-sm font-medium text-slate-500">
                <XCircle className="h-4 w-4" />
                Can't make it ({noRsvps.length})
              </h3>
              <ul className="mt-3 space-y-2">
                {noRsvps.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-300 text-xs font-semibold text-white">
                      {r.name.trim().charAt(0).toUpperCase() || '?'}
                    </span>
                    <span>
                      <span className="font-medium text-slate-700">{r.name}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
