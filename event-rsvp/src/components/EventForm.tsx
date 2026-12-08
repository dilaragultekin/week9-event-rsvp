import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { isValidEventInput } from '@/lib/validation';
import { toDatetimeLocalValue } from '@/lib/format';
import type { EventItem } from '@/lib/types';

export interface EventFormValues {
  title: string;
  description: string;
  startsAt: string;
  location: string;
  capacity: string;
}

interface Props {
  initial?: EventItem;
  onSubmit: (values: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  }) => Promise<void>;
  onCancel?: () => void;
  submitLabel: string;
}

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';

export default function EventForm({ initial, onSubmit, onCancel, submitLabel }: Props) {
  const [values, setValues] = useState<EventFormValues>({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    startsAt: initial ? toDatetimeLocalValue(initial.starts_at) : '',
    location: initial?.location ?? '',
    capacity: initial ? String(initial.capacity) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  function set<K extends keyof EventFormValues>(key: K, value: string) {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => {
      if (!e[key]) return e;
      const next = { ...e };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError('');
    const errs = isValidEventInput(values);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSaving(true);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        starts_at: new Date(values.startsAt).toISOString(),
        location: values.location.trim(),
        capacity: Number(values.capacity),
      });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const field = (key: keyof EventFormValues) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(key, e.target.value),
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {serverError && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {serverError}
        </div>
      )}

      <div>
        <label htmlFor="ef-title" className="mb-1.5 block text-sm font-medium text-slate-700">
          Title <span className="text-rose-500">*</span>
        </label>
        <input id="ef-title" type="text" placeholder="e.g. Summer Launch Party" className={inputClass} {...field('title')} />
        {errors.title && <p className="mt-1.5 text-xs text-rose-600">{errors.title}</p>}
      </div>

      <div>
        <label htmlFor="ef-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
          Description
        </label>
        <textarea
          id="ef-desc"
          rows={3}
          placeholder="What should attendees know?"
          className={`${inputClass} resize-y`}
          {...field('description')}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="ef-date" className="mb-1.5 block text-sm font-medium text-slate-700">
            Date & time <span className="text-rose-500">*</span>
          </label>
          <input id="ef-date" type="datetime-local" className={inputClass} {...field('startsAt')} />
          {errors.startsAt && <p className="mt-1.5 text-xs text-rose-600">{errors.startsAt}</p>}
        </div>
        <div>
          <label htmlFor="ef-capacity" className="mb-1.5 block text-sm font-medium text-slate-700">
            Capacity <span className="text-rose-500">*</span>
          </label>
          <input id="ef-capacity" type="number" min={1} step={1} placeholder="e.g. 50" className={inputClass} {...field('capacity')} />
          {errors.capacity && <p className="mt-1.5 text-xs text-rose-600">{errors.capacity}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="ef-location" className="mb-1.5 block text-sm font-medium text-slate-700">
          Location <span className="text-rose-500">*</span>
        </label>
        <input id="ef-location" type="text" placeholder="e.g. 123 Main St, Springfield" className={inputClass} {...field('location')} />
        {errors.location && <p className="mt-1.5 text-xs text-rose-600">{errors.location}</p>}
      </div>

      <div className="flex items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2.5 text-sm text-slate-600 transition hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
