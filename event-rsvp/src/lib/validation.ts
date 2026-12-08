export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function isValidEventInput(input: {
  title: string;
  location: string;
  startsAt: string;
  capacity: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.title.trim()) errors.title = 'Please give your event a title.';
  if (!input.location.trim()) errors.location = 'Please add a location.';
  if (!input.startsAt) {
    errors.startsAt = 'Please pick a date and time.';
  } else if (Number.isNaN(new Date(input.startsAt).getTime())) {
    errors.startsAt = 'That date and time could not be understood.';
  }
  const capacity = Number(input.capacity);
  if (!input.capacity.trim()) {
    errors.capacity = 'Please set a capacity.';
  } else if (!Number.isInteger(capacity) || capacity < 1) {
    errors.capacity = 'Capacity must be a whole number of 1 or more.';
  }
  return errors;
}
