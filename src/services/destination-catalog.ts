import { unavailable, type Destination, type DestinationCatalog, type TransportationOption } from '@/data/destinations';

import { supabase } from './supabase-auth';

type Numeric = string | number | null;
type TransportationRow = {
  transportation_type: string | null;
  fare_min_php: Numeric;
  fare_max_php: Numeric;
  estimated_minutes: Numeric;
  boarding_location: string | null;
};

export type DestinationCatalogRow = {
  id: string;
  name: string | null;
  category_name: string | null;
  barangay: string | null;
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

const pageSize = 200;

export const emptyCatalog: DestinationCatalog = { destinations: [], popularPlaces: [], tripPlaces: [] };

function clean(value: string | null | undefined) {
  return typeof value === 'string' ? value.trim() || undefined : undefined;
}

function nonnegative(value: Numeric) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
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
  };
}

export function mapDestinationCatalog(rows: readonly DestinationCatalogRow[]): DestinationCatalog {
  const destinations: Destination[] = [];
  const popularPlaces: Destination[] = [];
  let featuredDestination: Destination | undefined;

  for (const row of rows) {
    const id = clean(row.id);
    const name = clean(row.name);
    if (!id || !name) continue;

    const imageUrl = clean(row.image_url);
    const entranceFee = nonnegative(row.entrance_fee);
    const place: Destination = {
      id, name, entranceFee,
      category: clean(row.category_name) ?? unavailable,
      location: clean(row.barangay) ?? unavailable,
      description: clean(row.description) ?? unavailable,
      image: imageUrl && /^https:\/\/[^\s]+$/i.test(imageUrl) ? { uri: imageUrl } : undefined,
      tripEntranceFee: entranceFee,
      activity: names(row.activities),
      facilities: names(row.facilities),
      operatingHours: clean(row.operating_hours),
      contactInformation: clean(row.contact_information),
      transportation: Array.isArray(row.transportation) ? row.transportation.filter(Boolean).map(transportation) : [],
    };
    destinations.push(place);
    if (row.featured && !featuredDestination) featuredDestination = place;
    if (row.is_popular) popularPlaces.push(place);
  }

  return { destinations, featuredDestination, popularPlaces, tripPlaces: destinations };
}

export async function fetchDestinationCatalog(signal: AbortSignal): Promise<DestinationCatalog> {
  if (!supabase) throw new Error('Supabase catalog settings are missing.');

  const rows: DestinationCatalogRow[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from('mobile_destination_catalog')
      .select(`id, name, category_name, barangay, description, image_url, entrance_fee,
        operating_hours, contact_information, activities, facilities, transportation, featured, is_popular`)
      .order('destination_id').range(offset, offset + pageSize - 1).abortSignal(signal)
      .returns<DestinationCatalogRow[]>();

    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return mapDestinationCatalog(rows);
  }
}
