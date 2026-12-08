import { supabase } from './supabase';
import type { EventItem, EventWithCounts, Rsvp, RsvpStatus } from './types';

// Columns the public API may read from `rsvps`. `email` is write-only (see migration
// 20261208140100_hide_attendee_emails.sql), so never select it.
const PUBLIC_RSVP_COLUMNS = 'id, event_id, name, status, created_at';

function message(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return 'Something went wrong. Please try again.';
}

export async function fetchEvents(): Promise<EventWithCounts[]> {
  const { data, error } = await supabase
    .from('events')
    .select('*, rsvps(status)')
    .order('starts_at', { ascending: true });

  if (error) throw new Error(message(error));

  return (data ?? []).map((row) => {
    const event = row as EventItem & { rsvps: { status: RsvpStatus }[] };
    const rsvps = event.rsvps ?? [];
    return {
      ...event,
      rsvps: undefined,
      yesCount: rsvps.filter((r) => r.status === 'yes').length,
      noCount: rsvps.filter((r) => r.status === 'no').length,
    } as unknown as EventWithCounts;
  });
}

export async function fetchEvent(id: string): Promise<EventWithCounts> {
  const { data, error } = await supabase
    .from('events')
    .select('*, rsvps(status)')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(message(error));
  if (!data) throw new Error('Event not found. It may have been deleted.');

  const event = data as EventItem & { rsvps: { status: RsvpStatus }[] };
  const rsvps = event.rsvps ?? [];
  return {
    ...event,
    rsvps: undefined,
    yesCount: rsvps.filter((r) => r.status === 'yes').length,
    noCount: rsvps.filter((r) => r.status === 'no').length,
  } as unknown as EventWithCounts;
}

export async function createEvent(input: {
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
}): Promise<EventItem> {
  const { data, error } = await supabase
    .from('events')
    .insert(input)
    .select()
    .single();

  if (error) throw new Error(message(error));
  return data as EventItem;
}

export async function updateEvent(
  id: string,
  input: {
    title: string;
    description: string;
    starts_at: string;
    location: string;
    capacity: number;
  },
): Promise<EventItem> {
  const { data, error } = await supabase
    .from('events')
    .update(input)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(message(error));
  return data as EventItem;
}

export async function deleteEvent(id: string): Promise<void> {
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw new Error(message(error));
}

export async function fetchRsvps(eventId: string): Promise<Rsvp[]> {
  const { data, error } = await supabase
    .from('rsvps')
    .select(PUBLIC_RSVP_COLUMNS)
    .eq('event_id', eventId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(message(error));
  return (data ?? []) as Rsvp[];
}

/**
 * Create an RSVP. Insert-only: an upsert on (event_id, email) let anyone who knew an attendee's
 * email overwrite that attendee's RSVP. A repeat RSVP now fails with a duplicate-key error.
 */
export async function createRsvp(input: {
  event_id: string;
  name: string;
  email: string;
  status: RsvpStatus;
}): Promise<Rsvp> {
  const { data, error } = await supabase
    .from('rsvps')
    .insert(input)
    .select(PUBLIC_RSVP_COLUMNS)
    .single();

  if (error) throw new Error(message(error));
  return data as Rsvp;
}
