export type RsvpStatus = 'yes' | 'no';

export interface EventItem {
  id: string;
  title: string;
  description: string;
  starts_at: string;
  location: string;
  capacity: number;
  created_at: string;
}

/** An RSVP as the public API returns it: the attendee's email is never readable. */
export interface Rsvp {
  id: string;
  event_id: string;
  name: string;
  status: RsvpStatus;
  created_at: string;
}

export interface EventWithCounts extends EventItem {
  yesCount: number;
  noCount: number;
}
