import type { NewTrip, Trip, TripProgressAction } from '@/data/trips';

import { readSupabasePages } from './read-supabase-pages';
import { supabase } from './supabase-auth';

type TripRow = {
  id: string;
  trip_name: string | null;
  travel_date: string | null;
  budget_php: number | string | null;
  destination_ids: string[];
  visited_destination_ids: string[];
  completed_at: string | null;
};

const numericId = /^[1-9]\d{0,18}$/;

function client() {
  if (!supabase) throw new Error('Supabase is unavailable.');
  return supabase;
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
  const rows = await readSupabasePages(signal, (limit, after) => {
    const query = db.from('favorites').select('id:destination_id::text')
      .eq('user_id', userId).order('destination_id').limit(limit).abortSignal(signal);
    if (after !== undefined) query.gt('destination_id', after);
    return query.returns<{ id: string }[]>();
  });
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
  const rows = await readSupabasePages(signal, (limit, after) => {
    const query = db.from('mobile_personal_trips')
      .select('id, trip_name, travel_date, budget_php, destination_ids, visited_destination_ids, completed_at')
      .eq('user_id', userId).order('trip_id').limit(limit).abortSignal(signal);
    if (after !== undefined) query.gt('trip_id', after);
    return query.returns<TripRow[]>();
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.trip_name ?? '',
    date: row.travel_date ?? '',
    budget: row.budget_php === null || !Number.isFinite(Number(row.budget_php)) ? null : Number(row.budget_php),
    destinationIds: row.destination_ids,
    visitedDestinationIds: row.visited_destination_ids,
    completedAt: row.completed_at,
  }));
}

export async function saveTripProgress(tripId: string, action: TripProgressAction, signal: AbortSignal): Promise<string | null> {
  const destinationId = 'destinationId' in action ? action.destinationId : undefined;
  if (destinationId !== undefined && !numericId.test(destinationId)) throw new Error('A real destination ID is required.');
  const { data, error } = await client().rpc('suroy_mobile_set_trip_progress', {
    p_trip_id: tripId, p_action: action.type, p_destination_id: destinationId ?? null,
  }).abortSignal(signal);
  if (error) throw error;
  return typeof data === 'string' ? data : null;
}

export async function fillMissingTripBudgets(userId: string, estimates: ReadonlyMap<string, number>, signal: AbortSignal) {
  const tripsByEstimate = new Map<number, string[]>();
  for (const [id, amount] of estimates) {
    if (!Number.isFinite(amount) || amount < 0) throw new Error('Invalid trip budget.');
    const ids = tripsByEstimate.get(amount);
    if (ids) ids.push(id);
    else tripsByEstimate.set(amount, [id]);
  }

  const updatedBudgets = new Map<string, number>();
  for (const [amount, ids] of tripsByEstimate) {
    // Keep ID filters small enough for PostgREST request URLs.
    for (let start = 0; start < ids.length; start += 50) {
      if (signal.aborted) throw new Error('Budget update interrupted.');
      const { data, error } = await client().from('trips').update({ budget_php: amount })
        .eq('user_id', userId).is('budget_php', null).in('id', ids.slice(start, start + 50))
        .select('id').abortSignal(signal).returns<{ id: string }[]>();
      if (error) throw error;
      for (const { id } of data) updatedBudgets.set(id, amount);
    }
  }
  return updatedBudgets;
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

export async function createTrip(userId: string, trip: NewTrip, requestId: string, signal: AbortSignal): Promise<string> {
  if (!trip.destinationIds.length || trip.destinationIds.some((id) => !numericId.test(id))) {
    throw new Error('Select at least one published destination.');
  }
  const { data, error } = await client().rpc('suroy_mobile_create_trip', {
    p_user_id: userId, p_trip_name: trip.name, p_travel_date: trip.date,
    p_budget_php: trip.budget, p_destination_ids: trip.destinationIds, p_request_id: requestId,
  }).abortSignal(signal);
  if (error) throw error;
  if (typeof data !== 'string' || !data) throw new Error('No trip ID was returned.');
  return data;
}

export async function saveTripDestination(tripId: string, destinationId: string, signal: AbortSignal) {
  if (!numericId.test(destinationId)) throw new Error('A real destination ID is required.');
  const { error } = await client().rpc('suroy_mobile_add_trip_destination', {
    p_trip_id: tripId, p_destination_id: destinationId,
  }).abortSignal(signal);
  if (error) throw error;
}

export async function deleteTrip(userId: string, id: string, signal: AbortSignal) {
  const { error } = await client().rpc('suroy_mobile_delete_trip', { p_user_id: userId, p_trip_id: id }).abortSignal(signal);
  if (error) throw error;
}
