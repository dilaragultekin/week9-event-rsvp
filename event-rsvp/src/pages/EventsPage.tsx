import { useEffect, useState } from 'react';
import { CalendarPlus, Loader2 } from 'lucide-react';
import EventCard from '@/components/EventCard';
import EventForm from '@/components/EventForm';
import { createEvent, deleteEvent, fetchEvents } from '@/lib/api';
import type { EventWithCounts } from '@/lib/types';

export default function EventsPage({ onCreated }: { onCreated: (id: string) => void }) {
  const [events, setEvents] = useState<EventWithCounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setLoadError('');
    try {
      setEvents(await fetchEvents());
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load events.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleDelete(id: string) {
    setDeletingId(id);
    setLoadError('');
    try {
      await deleteEvent(id);
      setEvents((prev) => prev.filter((e) => e.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not delete the event.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Events</h1>
          <p className="mt-1 text-slate-500">Browse upcoming events and save your spot.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700"
        >
          <CalendarPlus className="h-4 w-4" />
          {showForm ? 'Close form' : 'Create event'}
        </button>
      </div>

      {showForm && (
        <div className="mb-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-slate-900">Create a new event</h2>
          <EventForm
            submitLabel="Create event"
            onCancel={() => setShowForm(false)}
            onSubmit={async (values) => {
              const created = await createEvent(values);
              setShowForm(false);
              onCreated(created.id);
            }}
          />
        </div>
      )}

      {loadError && (
        <div className="mb-6 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-20 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading events…
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/50 py-20 text-center">
          <p className="text-slate-500">No events yet.</p>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="mt-3 text-sm font-medium text-slate-900 underline underline-offset-4 hover:text-slate-600"
          >
            Create the first one
          </button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onDelete={() => {
                if (confirmDeleteId === event.id) {
                  handleDelete(event.id);
                } else {
                  setConfirmDeleteId(event.id);
                }
              }}
              deleting={deletingId === event.id}
            />
          ))}
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">Delete this event?</h3>
            <p className="mt-2 text-sm text-slate-500">
              This removes the event and all of its RSVPs. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleDelete(confirmDeleteId)}
                disabled={deletingId !== null}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-60"
              >
                {deletingId ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
