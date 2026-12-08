export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isPast(iso: string): boolean {
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
}

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function friendlyDbError(message: string): string {
  if (message.includes('Event full') || message.includes('already taken place')) return message;
  if (message.includes('duplicate key')) {
    return 'This email has already RSVPed to this event. To change an RSVP, please contact the organizer.';
  }
  if (message.includes('Failed to fetch') || message.includes('fetch')) {
    return 'Could not reach the server. Please check your connection and try again.';
  }
  return message;
}
