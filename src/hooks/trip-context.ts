import { createContext, useContext } from 'react';

import type { NewTrip, Trip, TripProgressAction } from '@/data/trips';

export type BudgetPreference = { amount: number; people: number };
export type { Trip } from '@/data/trips';

type TripContextValue = {
  trips: Trip[];
  loading: boolean;
  budgetPreference: BudgetPreference | undefined;
  saveBudgetPreference: (budget: BudgetPreference) => Promise<void>;
  createTrip: (trip: NewTrip, requestId: string) => Promise<void>;
  addDestination: (tripId: string, destinationId: string) => Promise<void>;
  updateTrip: (trip: Trip) => Promise<void>;
  setTripProgress: (tripId: string, action: TripProgressAction) => Promise<void>;
  removeTrip: (tripId: string) => Promise<void>;
};

// Keep the context shared when Fast Refresh reloads the provider or a lazy route.
export const TripContext = createContext<TripContextValue | null>(null);

export function useTrips() {
  const value = useContext(TripContext);
  if (!value) throw new Error('useTrips requires TripProvider');
  return value;
}
