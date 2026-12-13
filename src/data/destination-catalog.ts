import type { SupabaseClient } from '@supabase/supabase-js';

import type { Destination } from './destinations';

export type DestinationCatalog = {
  destinations: Destination[];
  categories: string[];
};

const pageSize = 250;

export async function fetchDestinationCatalog(client: SupabaseClient): Promise<DestinationCatalog> {
  const destinations: Destination[] = [];
  const categoryNames = new Set<string>();
  const { data: categories, error: categoryError } = await client
    .from('categories')
    .select('category_name')
    .order('category_name');

  if (categoryError) throw categoryError;
  for (const { category_name } of categories) categoryNames.add(category_name);

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client
      .from('destinations')
      .select(`
        destination_id, name, barangay, description, featured, image_url,
        entrance_fee, operating_hours, contact_information, latitude, longitude,
        categories(category_name), destination_activities(activities(activity_name))
      `)
      .order('destination_id', { ascending: false })
      .range(offset, offset + pageSize - 1)
      .returns<DestinationRow[]>();

    if (error) throw error;

    for (const row of data) {
      const category = row.categories?.category_name;
      if (category) categoryNames.add(category);
      destinations.push({
        id: String(row.destination_id),
        name: row.name,
        category: category ?? 'Uncategorized',
        location: row.barangay?.trim() || 'Location not listed',
        description: row.description?.trim() || 'No description yet.',
        image: row.image_url?.trim() ? { uri: row.image_url.trim() } : undefined,
        activity: row.destination_activities.flatMap(({ activities }) =>
          activities ? [activities.activity_name] : []).join(', ') || undefined,
        featured: row.featured,
        entranceFee: row.entrance_fee ?? undefined,
        operatingHours: row.operating_hours?.trim() || undefined,
        contactInformation: row.contact_information?.trim() || undefined,
        coordinates: destinationCoordinates(row.longitude, row.latitude),
      });
    }

    if (data.length < pageSize) break;
  }

  return { destinations, categories: [...categoryNames] };
}

function destinationCoordinates(longitude: number | null, latitude: number | null): Destination['coordinates'] {
  if (longitude == null || latitude == null || !Number.isFinite(longitude) || !Number.isFinite(latitude)
    || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) return undefined;
  return [longitude, latitude];
}

type DestinationRow = {
  destination_id: number;
  name: string;
  barangay: string | null;
  description: string | null;
  featured: boolean;
  image_url: string | null;
  entrance_fee: number | null;
  operating_hours: string | null;
  contact_information: string | null;
  longitude: number | null;
  latitude: number | null;
  categories: { category_name: string } | null;
  destination_activities: { activities: { activity_name: string } | null }[];
};
