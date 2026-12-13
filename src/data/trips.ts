export type Trip = {
  id: string;
  name: string;
  date: string;
  budget: number | null;
  destinationIds: string[];
};

export type NewTrip = Omit<Trip, 'id'>;

const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' });

export function localCalendarDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatTripDate(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const value = new Date(`${date}T00:00:00.000Z`);
  return Number.isNaN(value.getTime()) ? date : dateFormat.format(value);
}
