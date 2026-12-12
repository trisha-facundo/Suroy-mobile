import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { demoTrips } from '@/data/demo-trips';

import { useAuth } from './use-auth';
import { isDemoCatalog } from './use-destination-catalog';

export type Trip = {
  id: string;
  name: string;
  date: string;
  budget: number;
  destinationIds: string[];
};

type TripContextValue = {
  trips: Trip[];
  updateTrip: (trip: Trip) => void;
  removeTrip: (tripId: string) => void;
};

const TripContext = createContext<TripContextValue | null>(null);

// Local trip data keeps the existing UI usable until persistent trip storage is connected.
export function TripProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [state, setState] = useState<{ userId?: string; trips: Trip[] }>({ trips: [] });
  const trips = state.userId === userId ? state.trips : userId && isDemoCatalog ? demoTrips : [];
  if (state.userId !== userId) setState({ userId, trips });

  function updateTrip(updatedTrip: Trip) {
    setState((current) => current.userId === userId && userId
      ? { userId, trips: current.trips.map((trip) => trip.id === updatedTrip.id ? updatedTrip : trip) }
      : current);
  }

  // Remove a trip from the current app state after the user confirms deletion.
  function removeTrip(tripId: string) {
    setState((current) => current.userId === userId && userId
      ? { userId, trips: current.trips.filter((trip) => trip.id !== tripId) }
      : current);
  }

  return <TripContext.Provider value={{ trips, updateTrip, removeTrip }}>{children}</TripContext.Provider>;
}

export function useTrips() {
  const value = useContext(TripContext);
  if (!value) throw new Error('useTrips requires TripProvider');
  return value;
}
