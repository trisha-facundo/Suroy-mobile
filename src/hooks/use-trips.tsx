import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { demoTrips } from '@/data/demo-trips';
import { estimateTripBudget, type NewTrip, type Trip } from '@/data/trips';
import {
  createTrip as persistTrip, deleteTrip, fetchTrips, fillMissingTripBudgets, saveTrip, saveTripDestination,
} from '@/services/personal-data';

import { useAccountRecords } from './use-account-records';
import { useAuth } from './use-auth';
import { isDemoCatalog, useDestinationCatalog } from './use-destination-catalog';

export type { Trip } from '@/data/trips';

type BudgetPreference = { amount: number; people: number };

type TripContextValue = {
  trips: Trip[];
  loading: boolean;
  budgetPreference: BudgetPreference | undefined;
  saveBudgetPreference: (budget: BudgetPreference) => Promise<void>;
  createTrip: (trip: NewTrip, requestId: string) => Promise<void>;
  addDestination: (tripId: string, destinationId: string) => Promise<void>;
  updateTrip: (trip: Trip) => Promise<void>;
  removeTrip: (tripId: string) => Promise<void>;
};

const TripContext = createContext<TripContextValue | null>(null);
const emptyTrips: Trip[] = [];

export function TripProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const { catalog: { destinations }, status: catalogStatus } = useDestinationCatalog();
  const userId = session?.user.id;
  const [budgetDraft, setBudgetDraft] = useState<{ ownerId?: string; preference?: BudgetPreference }>({ ownerId: userId });
  if (budgetDraft.ownerId !== userId) {
    // A guest can carry their budget into sign-in. Signing out clears the account's draft.
    setBudgetDraft({ ownerId: userId, preference: budgetDraft.ownerId ? undefined : budgetDraft.preference });
  }
  const records = useAccountRecords(userId, userId && isDemoCatalog ? demoTrips : emptyTrips,
    isDemoCatalog ? undefined : fetchTrips);

  async function saveBudgetPreference(preference: BudgetPreference) {
    if (userId) {
      if (catalogStatus !== 'ready') throw new Error('Destination prices are unavailable. Try again.');
      const destinationsById = new Map(destinations.map((place) => [place.id, place]));
      function estimateMissingBudgets(trips: readonly Trip[]) {
        const estimates = new Map<string, number>();
        for (const trip of trips) {
          if (trip.budget !== null) continue;
          const places = trip.destinationIds.flatMap((id) => {
            const place = destinationsById.get(id);
            return place ? [place] : [];
          });
          const { total } = estimateTripBudget(places, preference.people);
          if (total !== null) estimates.set(trip.id, total);
        }
        return estimates;
      }

      let updated = new Map<string, number>();
      await records.mutate(userId, (trips) => {
        const estimates = isDemoCatalog ? estimateMissingBudgets(trips) : updated;
        return trips.map((trip) => {
          const estimate = estimates.get(trip.id);
          return trip.budget === null && estimate !== undefined ? { ...trip, budget: estimate } : trip;
        });
      }, async (ownerId, signal) => {
        const trips = await fetchTrips(ownerId, signal);
        updated = await fillMissingTripBudgets(ownerId, estimateMissingBudgets(trips), signal);
      });
    }
    setBudgetDraft((current) => current.ownerId === userId ? { ownerId: userId, preference } : current);
  }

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

  return (
    <TripContext.Provider value={{ trips: records.value, loading: records.loading, budgetPreference: budgetDraft.preference,
      saveBudgetPreference, createTrip, addDestination, updateTrip, removeTrip }}>
      {children}
    </TripContext.Provider>
  );
}

export function useTrips() {
  const value = useContext(TripContext);
  if (!value) throw new Error('useTrips requires TripProvider');
  return value;
}
