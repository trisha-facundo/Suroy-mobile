import { createContext, use, useCallback, useEffect, useState, type PropsWithChildren } from 'react';

import type { Coordinates } from '@/data/destinations';
import { useAuth } from '@/hooks/use-auth';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useDrivingRoute } from '@/hooks/use-driving-route';
import { useMapLocation } from '@/hooks/use-map-location';
import { useTrips } from '@/hooks/trip-context';
import { isNearTripStop, scheduleVisitReminder } from '@/services/trip-visit-reminders';

const MapNavigationContext = createContext<ReturnType<typeof useNavigationSession> | null>(null);

export function MapNavigationProvider({ children }: PropsWithChildren) {
  const navigation = useNavigationSession();
  return <MapNavigationContext value={navigation}>{children}</MapNavigationContext>;
}

export function useMapNavigation() {
  const navigation = use(MapNavigationContext);
  if (!navigation) throw new Error('Map navigation requires MapNavigationProvider.');
  return navigation;
}

function useNavigationSession() {
  const [directions, setDirections] = useState<{ destinationId: string; tripId?: string }>();
  const directionsTo = directions?.destinationId;
  const tripId = directions?.tripId;
  const setDirectionsTo = useCallback((destinationId: string, forTripId?: string) => {
    setDirections((previous) => previous?.destinationId === destinationId && previous.tripId === forTripId
      ? previous : { destinationId, tripId: forTripId });
  }, []);
  const { session } = useAuth();
  const ownerId = session?.user.id;
  const { trips } = useTrips();
  const [manualStart, setManualStart] = useState<{ destinationId: string; point?: Coordinates }>();
  const { catalog: { destinations }, status: catalogStatus } = useDestinationCatalog();
  const target = destinations.find(({ id }) => id === directionsTo);
  const drivingCoordinates = target?.drivingAccess?.coordinates ?? target?.coordinates;
  const targetId = drivingCoordinates ? target?.id : undefined;
  const { tracking, location, locatedPosition, origin, sessionKey, error: locationError,
    canImproveAccuracy, start, stop } = useMapLocation();
  const manual = manualStart?.destinationId === targetId ? manualStart : undefined;
  const usingManualStart = !!manual;
  const choosingStart = usingManualStart && !manual.point;
  const isTrackingTarget = targetId !== undefined && sessionKey === targetId;
  const routeOrigin = usingManualStart ? manual.point ?? null : (isTrackingTarget ? origin : null);
  const route = useDrivingRoute(routeOrigin, drivingCoordinates);
  const mapLocation = directionsTo
    ? usingManualStart ? manual.point : isTrackingTarget ? location ?? undefined : undefined
    : locatedPosition?.coordinates;
  const trip = tripId ? trips.find(({ id }) => id === tripId) : undefined;
  const stopCoordinates = target?.coordinates ?? drivingCoordinates;
  const stopName = target?.name;
  const nearTripStop = !!(trip && !trip.completedAt && targetId && trip.destinationIds.includes(targetId)
    && !trip.visitedDestinationIds.includes(targetId) && isTrackingTarget && !usingManualStart && location
    && stopCoordinates && isNearTripStop(location, stopCoordinates));

  useEffect(() => {
    if (!targetId || usingManualStart) return;
    void start(targetId);
    return stop;
  }, [start, stop, targetId, usingManualStart]);

  useEffect(() => {
    if (!nearTripStop || !ownerId || !tripId || !targetId || !stopName) return;
    scheduleVisitReminder({ ownerId, tripId, destinationId: targetId }, stopName);
  }, [nearTripStop, ownerId, stopName, targetId, tripId]);

  function stopDirections() {
    stop();
    setManualStart(undefined);
    setDirections(undefined);
  }

  return {
    directionsTo, setDirectionsTo, destinations, catalogStatus, target, targetId, route, manual,
    setManualStart, usingManualStart, choosingStart, mapLocation, tracking, locatedPosition,
    locationError, canImproveAccuracy, start, stop, stopDirections, nearTripId: nearTripStop ? tripId : undefined,
  };
}
