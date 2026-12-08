import { CalendarDays, Loader2, MapPin, Users } from 'lucide-react';
import type { EventWithCounts } from '@/lib/types';
import { formatDateTime, isPast } from '@/lib/format';

interface Props {
  event: EventWithCounts;
  onDelete?: () => void;
  deleting?: boolean;
}

export default function EventCard({ event, onDelete, deleting }: Props) {
  const full = event.yesCount >= event.capacity;
  const past = isPast(event.starts_at);
  const pct = Math.min(100, Math.round((event.yesCount / event.capacity) * 100));

  return (
    <div className="group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-3 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
            past
              ? 'bg-slate-100 text-slate-500'
              : full
                ? 'bg-rose-50 text-rose-700'
                : 'bg-emerald-50 text-emerald-700'
          }`}
        >
          {past ? 'Past event' : full ? 'Event full' : 'Open'}
        </span>
      </div>

      <h3 className="text-lg font-semibold text-slate-900 leading-snug">
        {event.title}
      </h3>

      {event.description && (
        <p className="mt-1.5 line-clamp-2 text-sm text-slate-500 leading-relaxed">
          {event.description}
        </p>
      )}

      <div className="mt-4 space-y-1.5 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-slate-400 shrink-0" />
          {formatDateTime(event.starts_at)}
        </p>
        <p className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
          {event.location}
        </p>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
          <span className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            {event.yesCount} going / {event.capacity} spots
          </span>
          <span className="font-medium">{pct}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              full ? 'bg-rose-500' : pct > 75 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2">
        <a
          href={`/event/${event.id}`}
          className="inline-flex flex-1 items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
        >
          View & RSVP
        </a>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            aria-label="Delete event"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              'Delete'
            )}
          </button>
        )}
      </div>
    </div>
  );
}
