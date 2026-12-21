import { useEffect, useState } from 'react';

import type { Coordinates } from '@/data/destinations';
import { fetchDrivingRoute, type DirectionsLine } from '@/services/driving-directions';

type Result = {
  origin: Coordinates;
  longitude: number;
  latitude: number;
  line?: DirectionsLine;
  arrivalGapMeters?: number;
  error?: string;
};

export function useDrivingRoute(origin: Coordinates | null, destination?: Coordinates) {
  const [result, setResult] = useState<Result>();
  const [longitude, latitude] = destination ?? [];

  useEffect(() => {
    if (!origin || longitude === undefined || latitude === undefined) return;

    let active = true;
    const request = new AbortController();
    const timeout = setTimeout(() => request.abort(), 12000);
    const identity = { origin, longitude, latitude };
    void fetchDrivingRoute(origin, [longitude, latitude], request.signal)
      .then((route) => {
        if (!active) return;
        setResult(route ? { ...identity, ...route } : { ...identity, error: 'No driving route found for this destination.' });
      })
      .catch(() => {
        if (active) setResult({ ...identity, error: 'Couldn’t load directions. Try again.' });
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      active = false;
      clearTimeout(timeout);
      request.abort();
    };
  }, [latitude, longitude, origin]);

  const current = result && result.origin === origin &&
    result.longitude === longitude && result.latitude === latitude ? result : undefined;

  return {
    line: current?.line,
    arrivalGapMeters: current?.arrivalGapMeters,
    error: current?.error,
    loading: !!origin && !!destination && !current,
  };
}
