import { isRunningInExpoGo } from 'expo';
import { lazy, Suspense } from 'react';

import type { SuroyMapProps } from '@/constants/map';

// Evaluating MapLibre Native in Expo Go throws before the map can render.
const MobileMap = isRunningInExpoGo()
  ? lazy(() => import('./suroy-map.expo-go'))
  : lazy(() => import('./suroy-map-native'));

export function SuroyMap(props: SuroyMapProps) {
  return (
    <Suspense fallback={null}>
      <MobileMap {...props} />
    </Suspense>
  );
}
