import type { Coordinates, Destination } from './destinations';

export type Trip = {
  id: string;
  name: string;
  date: string;
  budget: number | null;
  destinationIds: string[];
  visitedDestinationIds: string[];
  completedAt: string | null;
};

export type NewTrip = Omit<Trip, 'id' | 'visitedDestinationIds' | 'completedAt'>;

export type TripProgressAction =
  | { type: 'visit' | 'undo'; destinationId: string }
  | { type: 'finish' | 'reopen' };

export function applyTripProgress(trip: Trip, action: TripProgressAction, completedAt: string | null): Trip {
  if (!('destinationId' in action)) return { ...trip, completedAt };
  const visited = new Set(trip.visitedDestinationIds);
  if (action.type === 'visit') visited.add(action.destinationId);
  else visited.delete(action.destinationId);
  return { ...trip, visitedDestinationIds: trip.destinationIds.filter((id) => visited.has(id)) };
}

const tripDateFormats = {
  medium: new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeZone: 'UTC' }),
  long: new Intl.DateTimeFormat('en-PH', { dateStyle: 'long', timeZone: 'UTC' }),
};
const budgetFormat = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });

export function formatTripBudget(amount: number) {
  return budgetFormat.format(amount);
}

export function nearestDestinationFirst(
  destinationIds: readonly string[],
  destinations: ReadonlyMap<string, Pick<Destination, 'coordinates' | 'drivingAccess'>>,
  origin?: Coordinates,
): readonly string[] {
  if (!origin || destinationIds.length < 2) return destinationIds;

  const radians = Math.PI / 180;
  const [originLongitude, originLatitude] = origin;
  const originLatitudeCosine = Math.cos(originLatitude * radians);
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  for (const [index, id] of destinationIds.entries()) {
    const destination = destinations.get(id);
    const coordinates = destination?.coordinates ?? destination?.drivingAccess?.coordinates;
    if (!coordinates) continue;

    const [longitude, latitude] = coordinates;
    // The haversine term orders great-circle distances without converting them to kilometers.
    const distance = Math.sin((latitude - originLatitude) * radians / 2) ** 2
      + originLatitudeCosine * Math.cos(latitude * radians) * Math.sin((longitude - originLongitude) * radians / 2) ** 2;
    if (distance < nearestDistance) {
      nearestIndex = index;
      nearestDistance = distance;
    }
  }

  if (nearestIndex === 0) return destinationIds;
  return [destinationIds[nearestIndex], ...destinationIds.slice(0, nearestIndex), ...destinationIds.slice(nearestIndex + 1)];
}

function toCentavos(amount?: number) {
  return amount !== undefined && Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
}

function listedFaresFor(place: Destination) {
  const options = place.transportation ?? [];
  return options.flatMap(({ fareMin, fareMax }) => {
    const fare = toCentavos(fareMin) ?? toCentavos(fareMax);
    return fare === null ? [] : [fare];
  });
}

export function hasMissingFares(places: readonly Destination[]) {
  return places.some((place) => listedFaresFor(place).length === 0);
}

export function estimateTripBudget(places: readonly Destination[], people: number) {
  let entrance = 0;
  let fares = 0;
  let hasKnownCosts = false;
  let hasMissingCosts = false;
  for (const place of places) {
    const fee = toCentavos(place.tripEntranceFee ?? place.entranceFee);
    const listedFares = listedFaresFor(place);
    hasKnownCosts ||= fee !== null || listedFares.length > 0;
    hasMissingCosts ||= fee === null || listedFares.length === 0;
    entrance += fee ?? 0;
    fares += listedFares.length ? Math.min(...listedFares) : 0;
  }
  return {
    total: hasKnownCosts ? (entrance + fares) * people / 100 : null,
    entrance: entrance * people / 100,
    fares: fares * people / 100,
    hasMissingCosts,
  };
}

// Keep separators intact during editing so 1,500 never loses its last digit.
export function parsePesoAmount(input: string): number | null {
  const text = input.trim().replace(/^\u20B1\s*/, '');
  const grouped = /^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(text);
  const normalized = grouped ? text.replaceAll(',', '') : text.replace(',', '.');
  if (!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(normalized)) return null;
  return Number(normalized);
}

export const budgetInputError = 'Enter a non-negative amount, such as 1,500.00.';

export function localCalendarDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function parseTravelDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  // JavaScript rolls invalid dates into the next month. Reject those rollovers.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

export function startOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function formatTripDate(date: string, style: keyof typeof tripDateFormats = 'medium') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const value = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== date) return date;
  return tripDateFormats[style].format(value);
}
