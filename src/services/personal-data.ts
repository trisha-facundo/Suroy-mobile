import type { Trip } from '@/data/trips';

import { supabase } from './supabase-auth';

type TripRow = {
  id: string;
  trip_name: string | null;
  travel_date: string | null;
  budget_php: number | string | null;
  destination_ids: string[];
};

const pageSize = 200;
const numericId = /^[1-9]\d{0,18}$/;

function client() {
  if (!supabase) throw new Error('Supabase is unavailable.');
  return supabase;
}

async function readPages<T>(read: (start: number, end: number) => PromiseLike<{
  data: T[] | null;
  error: unknown;
}>) {
  const rows: T[] = [];
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await read(start, start + pageSize - 1);
    if (error) throw error;
    if (!data) throw new Error('Personal data was unavailable.');
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function fetchProfileName(userId: string, signal: AbortSignal) {
  const { data, error } = await client().from('profiles').select('full_name')
    .eq('user_id', userId).abortSignal(signal).maybeSingle<{ full_name: string | null }>();
  if (error) throw error;
  return data?.full_name?.trim() || undefined;
}

export async function saveProfileName(userId: string, name: string, signal: AbortSignal) {
  const { data, error } = await client().from('profiles').update({ full_name: name })
    .eq('user_id', userId).select('user_id').abortSignal(signal).maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('No profile was updated.');
}

export async function fetchFavoriteIds(userId: string, signal: AbortSignal) {
  const db = client();
  const rows = await readPages((start, end) => db.from('favorites').select('id:destination_id::text')
    .eq('user_id', userId).order('destination_id').range(start, end).abortSignal(signal).returns<{ id: string }[]>());
  return rows.map(({ id }) => id);
}

export async function saveFavorite(userId: string, id: string, saved: boolean, signal: AbortSignal) {
  if (!numericId.test(id)) throw new Error('A real destination ID is required.');
  const table = client().from('favorites');
  const { error } = saved
    ? await table.upsert({ user_id: userId, destination_id: id }, {
      onConflict: 'user_id,destination_id', ignoreDuplicates: true,
    }).abortSignal(signal)
    : await table.delete().eq('user_id', userId).eq('destination_id', id).abortSignal(signal);
  if (error) throw error;
}

export async function fetchTrips(userId: string, signal: AbortSignal): Promise<Trip[]> {
  const db = client();
  const rows = await readPages((start, end) => db.from('mobile_personal_trips')
    .select('id, trip_name, travel_date, budget_php, destination_ids')
    .eq('user_id', userId).order('trip_id').range(start, end).abortSignal(signal).returns<TripRow[]>());
  return rows.map((row) => ({
    id: row.id,
    name: row.trip_name ?? '',
    date: row.travel_date ?? '',
    budget: row.budget_php === null || !Number.isFinite(Number(row.budget_php)) ? null : Number(row.budget_php),
    destinationIds: row.destination_ids,
  }));
}

export async function saveTrip(userId: string, trip: Trip, signal: AbortSignal) {
  if (trip.destinationIds.some((id) => !numericId.test(id))) throw new Error('A real destination ID is required.');
  if (trip.date && !/^\d{4}-\d{2}-\d{2}$/.test(trip.date)) throw new Error('A calendar date is required.');
  if (trip.budget !== null && (!Number.isFinite(trip.budget) || trip.budget < 0)) throw new Error('Invalid trip budget.');
  const { error } = await client().rpc('suroy_mobile_update_trip', {
    p_user_id: userId, p_trip_id: trip.id, p_trip_name: trip.name,
    p_travel_date: trip.date || null, p_budget_php: trip.budget, p_destination_ids: trip.destinationIds,
  }).abortSignal(signal);
  if (error) throw error;
}

export async function deleteTrip(userId: string, id: string, signal: AbortSignal) {
  const { error } = await client().rpc('suroy_mobile_delete_trip', { p_user_id: userId, p_trip_id: id }).abortSignal(signal);
  if (error) throw error;
}
