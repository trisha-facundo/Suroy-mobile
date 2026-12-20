import type { Coordinates, Destination } from './destinations';

export type Trip = {
  id: string;
  name: string;
  date: string;
  budget: number | null;
  destinationIds: string[];
};

export type NewTrip = Omit<Trip, 'id'>;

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

export function estimateTripBudget(places: readonly Destination[], people: number) {
  let entrance = 0;
  let fares = 0;
  let hasKnownCosts = false;
  let hasMissingCosts = false;
  for (const place of places) {
    const fee = toCentavos(place.tripEntranceFee ?? place.entranceFee);
    const options = place.transportation ?? [];
    const listedFares = options.flatMap(({ fareMin, fareMax }) => {
      const fare = toCentavos(fareMin) ?? toCentavos(fareMax);
      return fare === null ? [] : [fare];
    });
    hasKnownCosts ||= fee !== null || listedFares.length > 0;
    hasMissingCosts ||= fee === null || (options.length > 0 && listedFares.length === 0);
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

export function localCalendarDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatTripDate(date: string, style: keyof typeof tripDateFormats = 'medium') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const value = new Date(`${date}T00:00:00.000Z`);
  return Number.isNaN(value.getTime()) ? date : tripDateFormats[style].format(value);
}
