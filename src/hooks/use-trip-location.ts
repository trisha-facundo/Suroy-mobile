import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useMapLocation } from './use-map-location';

export function useTripLocation(enabled: boolean) {
  const { locatedPosition, start, stop } = useMapLocation();

  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    void start();
    return stop;
  }, [enabled, start, stop]));

  return enabled ? locatedPosition?.coordinates : undefined;
}
