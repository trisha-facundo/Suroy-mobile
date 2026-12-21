import { unavailable, type Destination, type DestinationCatalog, type TransportationOption } from '@/data/destinations';

import { readSupabasePages } from './read-supabase-pages';
import { supabase } from './supabase-auth';

type Numeric = string | number | null;
type TransportationRow = {
  transportation_type: string | null;
  fare_min_php: Numeric;
  fare_max_php: Numeric;
  estimated_minutes: Numeric;
  boarding_location: string | null;
  instructions?: string | null;
};

export type DestinationCatalogRow = {
  id: string;
  name: string | null;
  category_name: string | null;
  barangay: string | null;
  latitude?: Numeric;
  longitude?: Numeric;
  description: string | null;
  image_url: string | null;
  entrance_fee: Numeric;
  operating_hours: string | null;
  contact_information: string | null;
  activities: string[] | null;
  facilities: string[] | null;
  transportation: TransportationRow[] | null;
  featured: boolean | null;
  is_popular: boolean | null;
};

export const emptyCatalog: DestinationCatalog = { destinations: [], featuredDestinations: [], popularPlaces: [], tripPlaces: [] };

function clean(value: string | null | undefined) {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function finiteNumber(value: Numeric | undefined) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function nonnegative(value: Numeric) {
  const number = finiteNumber(value);
  return number !== undefined && number >= 0 ? number : undefined;
}

function names(values: string[] | null) {
  return Array.isArray(values) ? values.map(clean).filter(Boolean).join(', ') || undefined : undefined;
}

function transportation(row: TransportationRow): TransportationOption {
  return {
    type: clean(row.transportation_type),
    fareMin: nonnegative(row.fare_min_php),
    fareMax: nonnegative(row.fare_max_php),
    minutes: nonnegative(row.estimated_minutes),
    boardingLocation: clean(row.boarding_location),
    instructions: clean(row.instructions),
  };
}

export function mapDestinationCatalog(rows: readonly DestinationCatalogRow[]): DestinationCatalog {
  const destinations: Destination[] = [];
  const popularPlaces: Destination[] = [];
  const featuredDestinations: Destination[] = [];

  for (const row of rows) {
    const id = clean(row.id);
    const name = clean(row.name);
    if (!id || !name) continue;

    const imageUrl = clean(row.image_url);
    const entranceFee = nonnegative(row.entrance_fee);
    const latitude = finiteNumber(row.latitude);
    const longitude = finiteNumber(row.longitude);
    const description = clean(row.description);
    const contact = clean(row.contact_information);
    const place: Destination = {
      id, name, entranceFee,
      category: clean(row.category_name) ?? unavailable,
      location: clean(row.barangay) ?? unavailable,
      coordinates: latitude !== undefined && Math.abs(latitude) <= 90 &&
        longitude !== undefined && Math.abs(longitude) <= 180 ? [longitude, latitude] : undefined,
      featured: row.featured ?? undefined,
      description: id === '1' && description === 'andamons peak overview' ? unavailable : description ?? unavailable,
      image: imageUrl && /^https:\/\/[^\s]+$/i.test(imageUrl) ? { uri: imageUrl } : undefined,
      tripEntranceFee: entranceFee,
      activity: names(row.activities),
      facilities: names(row.facilities),
      operatingHours: clean(row.operating_hours),
      contactInformation: id === '4' && contact === '012345698' ? undefined : contact,
      transportation: Array.isArray(row.transportation) ? row.transportation.filter(Boolean).map(transportation) : [],
    };
    destinations.push(place);
    if (row.featured) featuredDestinations.push(place);
    if (row.is_popular) popularPlaces.push(place);
  }

  return { destinations, featuredDestinations, popularPlaces, tripPlaces: destinations };
}

export async function fetchDestinationCatalog(signal: AbortSignal): Promise<DestinationCatalog> {
  if (!supabase) throw new Error('Supabase catalog settings are missing.');
  const db = supabase;

  const columns = `id, name, category_name, barangay, description, image_url, entrance_fee,
    operating_hours, contact_information, activities, facilities, transportation, featured, is_popular`;

  function readCatalog(fields: string) {
    return readSupabasePages(signal, (limit, after) => {
      const query = db.from('mobile_destination_catalog')
        .select(fields)
        .order('destination_id').limit(limit).abortSignal(signal);
      if (after !== undefined) query.gt('destination_id', after);
      return query.returns<DestinationCatalogRow[]>();
    });
  }

  try {
    return mapDestinationCatalog(await readCatalog(`${columns}, latitude, longitude`));
  } catch (error) {
    // Keep older deployments serving the rest of the catalog until the map migration is applied.
    if (!error || typeof error !== 'object' || !('code' in error) || error.code !== '42703') throw error;
    return mapDestinationCatalog(await readCatalog(columns));
  }
}
