import { createContext, useContext, useState, type PropsWithChildren } from 'react';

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
  const [trips, setTrips] = useState<Trip[]>([
    { id: '1', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['waterfall', 'mount-megatong'] },
    { id: '2', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['beach', 'forest'] },
  ]);

  function updateTrip(updatedTrip: Trip) {
    setTrips((currentTrips) => currentTrips.map((trip) =>
      trip.id === updatedTrip.id ? updatedTrip : trip
    ));
  }

  // Remove a trip from the current app state after the user confirms deletion.
  function removeTrip(tripId: string) {
    setTrips((currentTrips) => currentTrips.filter((trip) => trip.id !== tripId));
  }

  return <TripContext.Provider value={{ trips, updateTrip, removeTrip }}>{children}</TripContext.Provider>;
}

export function useTrips() {
  const value = useContext(TripContext);
  if (!value) throw new Error('useTrips requires TripProvider');
  return value;
}
