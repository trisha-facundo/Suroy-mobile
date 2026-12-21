import { lazy, Suspense, type ComponentType } from 'react';
import { StyleSheet, Text, TurboModuleRegistry, View } from 'react-native';

import { MapFrame, type DestinationMapProps } from '@/components/destination-map-shared';
import { SuroyType as typography } from '@/constants/theme';

function loadEmbeddedMap() {
  return TurboModuleRegistry.get('RNCWebViewModule')
    ? import('@/components/destination-map-embedded')
    : Promise.resolve({ default: MapRequiresRebuild });
}

const MapRenderer = lazy<ComponentType<DestinationMapProps>>(() => {
  // MapLibre's entry point eagerly looks up these modules when it is imported.
  if (TurboModuleRegistry.get('MLRNCameraModule') && TurboModuleRegistry.get('MLRNMapViewModule')) {
    return import('@/components/destination-map-native').catch(loadEmbeddedMap);
  }

  return loadEmbeddedMap();
});

export function DestinationMap(props: DestinationMapProps) {
  return (
    <Suspense fallback={<MapFrame status="loading" />}>
      <MapRenderer {...props} />
    </Suspense>
  );
}

function MapRequiresRebuild() {
  return (
    <MapFrame status="ready">
      <View style={styles.rebuild}>
        <Text style={typography.body}>Install a new development build to open the map in this app.</Text>
      </View>
    </MapFrame>
  );
}

const styles = StyleSheet.create({
  rebuild: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
});
