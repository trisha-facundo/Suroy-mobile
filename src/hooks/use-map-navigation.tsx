import { createContext, use, useEffect, useState, type PropsWithChildren } from 'react';

import type { Coordinates } from '@/data/destinations';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useDrivingRoute } from '@/hooks/use-driving-route';
import { useMapLocation } from '@/hooks/use-map-location';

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
  const [directionsTo, setDirectionsTo] = useState<string>();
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

  useEffect(() => {
    if (!targetId || usingManualStart) return;
    void start(targetId);
    return stop;
  }, [start, stop, targetId, usingManualStart]);

  function stopDirections() {
    stop();
    setManualStart(undefined);
    setDirectionsTo(undefined);
  }

  return {
    directionsTo, setDirectionsTo, destinations, catalogStatus, target, targetId, route, manual,
    setManualStart, usingManualStart, choosingStart, mapLocation, tracking, locatedPosition,
    locationError, canImproveAccuracy, start, stop, stopDirections,
  };
}
