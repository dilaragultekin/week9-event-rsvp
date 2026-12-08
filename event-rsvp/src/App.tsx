import { useEffect, useState } from 'react';
import EventsPage from '@/pages/EventsPage';
import EventDetailPage from '@/pages/EventDetailPage';

function currentEventId(): string | null {
  const match = window.location.pathname.match(/^\/event\/(.+)$/);
  return match ? match[1] : null;
}

export default function App() {
  const [eventId, setEventId] = useState<string | null>(currentEventId());

  useEffect(() => {
    const onPop = () => setEventId(currentEventId());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(path: string) {
    window.history.pushState(null, '', path);
    setEventId(currentEventId());
    window.scrollTo(0, 0);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-40">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
                <path d="M9 16l2 2 4-4" />
              </svg>
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              Event RSVP
            </span>
          </button>
          <span className="text-xs text-slate-400 hidden sm:block">
            Plan events · collect RSVPs · track capacity
          </span>
        </div>
      </header>

      {eventId ? (
        <EventDetailPage eventId={eventId} onBack={() => navigate('/')} />
      ) : (
        <EventsPage onCreated={(id) => navigate(`/event/${id}`)} />
      )}

      <footer className="border-t border-slate-200 py-8">
        <p className="text-center text-xs text-slate-400">
          Built with React, Tailwind CSS, and Supabase
        </p>
      </footer>
    </div>
  );
}
