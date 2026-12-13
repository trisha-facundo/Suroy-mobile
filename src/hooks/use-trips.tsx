import { createContext, useContext, type PropsWithChildren } from 'react';

import { demoTrips } from '@/data/demo-trips';
import type { NewTrip, Trip } from '@/data/trips';
import { createTrip as persistTrip, deleteTrip, fetchTrips, saveTrip, saveTripDestination } from '@/services/personal-data';

import { useAccountRecords } from './use-account-records';
import { useAuth } from './use-auth';
import { isDemoCatalog } from './use-destination-catalog';

export type { Trip } from '@/data/trips';

type TripContextValue = {
  trips: Trip[];
  loading: boolean;
  createTrip: (trip: NewTrip, requestId: string) => Promise<void>;
  addDestination: (tripId: string, destinationId: string) => Promise<void>;
  updateTrip: (trip: Trip) => Promise<void>;
  removeTrip: (tripId: string) => Promise<void>;
};

const TripContext = createContext<TripContextValue | null>(null);
const emptyTrips: Trip[] = [];

export function TripProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const records = useAccountRecords(userId, userId && isDemoCatalog ? demoTrips : emptyTrips,
    isDemoCatalog ? undefined : fetchTrips);

  async function createTrip(draft: NewTrip, requestId: string) {
    if (!userId) throw new Error('Account changed.');
    let id = `demo-${requestId}`;
    await records.mutate(userId, (trips) => trips.some((trip) => trip.id === id) ? trips : [...trips, { ...draft, id }],
      async (ownerId, signal) => {
        id = await persistTrip(ownerId, draft, requestId, signal);
      });
  }

  async function updateTrip(updatedTrip: Trip) {
    if (!userId) throw new Error('Account changed.');
    await records.mutate(userId, (trips) => trips.map((trip) => trip.id === updatedTrip.id ? updatedTrip : trip),
      (ownerId, signal) => saveTrip(ownerId, updatedTrip, signal));
  }

  async function addDestination(tripId: string, destinationId: string) {
    if (!userId || !records.currentValue(userId).some(({ id }) => id === tripId)) {
      throw new Error('Trip unavailable.');
    }
    await records.mutate(userId, (trips) => trips.map((trip) =>
      trip.id === tripId && !trip.destinationIds.includes(destinationId)
        ? { ...trip, destinationIds: [...trip.destinationIds, destinationId] }
        : trip),
    (_ownerId, signal) => saveTripDestination(tripId, destinationId, signal));
  }

  async function removeTrip(tripId: string) {
    if (!userId) throw new Error('Account changed.');
    await records.mutate(userId, (trips) => trips.filter((trip) => trip.id !== tripId),
      (ownerId, signal) => deleteTrip(ownerId, tripId, signal));
  }

  return <TripContext.Provider value={{ trips: records.value, loading: records.loading, createTrip, addDestination, updateTrip, removeTrip }}>{children}</TripContext.Provider>;
}

export function useTrips() {
  const value = useContext(TripContext);
  if (!value) throw new Error('useTrips requires TripProvider');
  return value;
}
