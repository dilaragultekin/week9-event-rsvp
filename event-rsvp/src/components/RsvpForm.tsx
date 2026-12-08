import { useState } from 'react';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { isValidEmail } from '@/lib/validation';
import { friendlyDbError } from '@/lib/format';
import type { EventWithCounts, RsvpStatus } from '@/lib/types';

interface Props {
  event: EventWithCounts;
  existing: { name: string; email: string; status: RsvpStatus } | null;
  onSubmit: (input: { name: string; email: string; status: RsvpStatus }) => Promise<void>;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';

export default function RsvpForm({ event, existing, onSubmit }: Props) {
  const [name, setName] = useState(existing?.name ?? '');
  const [email, setEmail] = useState(existing?.email ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');
  const [savingStatus, setSavingStatus] = useState<RsvpStatus | null>(null);

  const full = event.yesCount >= event.capacity;
  const isUpdate = Boolean(existing);

  async function submit(status: RsvpStatus) {
    setServerError('');
    setSuccess('');
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Please enter your name.';
    if (!email.trim()) errs.email = 'Please enter your email.';
    else if (!isValidEmail(email)) errs.email = 'Please enter a valid email address (e.g. you@example.com).';
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingStatus(status);
    try {
      await onSubmit({ name: name.trim(), email: email.trim(), status });
      setSuccess(
        status === 'yes'
          ? isUpdate
            ? "Your RSVP has been updated — you're going!"
            : "You're on the list! See you there."
          : isUpdate
            ? 'Your RSVP has been updated — maybe next time.'
            : 'Thanks for letting us know — maybe next time.',
      );
    } catch (err) {
      setServerError(friendlyDbError(err instanceof Error ? err.message : ''));
    } finally {
      setSavingStatus(null);
    }
  }

  const yesDisabled = full && existing?.status !== 'yes';

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit('yes');
      }}
      className="space-y-4"
      noValidate
    >
      {full && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          Event full — this event has reached its capacity of {event.capacity} attendees. You can
          still RSVP "No" or join the waitlist if one exists.
        </div>
      )}

      {serverError && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {serverError}
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rsvp-name" className="mb-1.5 block text-sm font-medium text-slate-700">
            Your name <span className="text-rose-500">*</span>
          </label>
          <input
            id="rsvp-name"
            type="text"
            placeholder="Jane Doe"
            className={inputClass}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrors((prev) => ({ ...prev, name: '' }));
            }}
          />
          {errors.name && <p className="mt-1.5 text-xs text-rose-600">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="rsvp-email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Email <span className="text-rose-500">*</span>
          </label>
          <input
            id="rsvp-email"
            type="email"
            placeholder="you@example.com"
            className={inputClass}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((prev) => ({ ...prev, email: '' }));
            }}
          />
          {errors.email && <p className="mt-1.5 text-xs text-rose-600">{errors.email}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={savingStatus !== null || yesDisabled}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
        >
          {savingStatus === 'yes' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {yesDisabled ? 'Event full' : "Yes, I'll be there"}
        </button>
        <button
          type="button"
          disabled={savingStatus !== null}
          onClick={() => submit('no')}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {savingStatus === 'no' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <XCircle className="h-4 w-4" />
          )}
          No, I can't make it
        </button>
      </div>
      {isUpdate && (
        <p className="text-xs text-slate-500">
          Submitting again with the same email updates your existing RSVP.
        </p>
      )}
    </form>
  );
}
