import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';
import type { Coordinates, Destination } from '@/data/destinations';
import type { DirectionsLine } from '@/services/driving-directions';

export const mapStyleUrl = 'https://tiles.openfreemap.org/styles/liberty';
// Mount Megatong, the featured destination in the bundled catalog.
export const initialMapView: { center: Coordinates; zoom: number } = {
  center: [125.5494, 7.5886],
  zoom: 11,
};
export const minMapZoom = 3;
export const maxMapZoom = 18;
export const userLocationZoom = 15;
export const userLocationPinColor = colors.orange;
const destinationPinColor = '#47733A';
export const destinationPinZoom = 14;
export const routeLayerId = 'driving-route';
export const routeLinePaint = { 'line-color': '#245BC8', 'line-width': 5 };
export const routeLineLayout = { 'line-cap': 'round', 'line-join': 'round' } as const;
export const emptyRoute: { type: 'FeatureCollection'; features: DirectionsLine[] } = { type: 'FeatureCollection', features: [] };

type DestinationPin = Pick<Destination, 'id' | 'name'> & { markerId: string; coordinates: Coordinates; color: string };
type DestinationBounds = [west: number, south: number, east: number, north: number];
export type DestinationMapData = { pins: DestinationPin[]; bounds?: DestinationBounds };
export type DestinationMapProps = {
  destinations: DestinationMapData;
  onSelectDestination: (id: string) => void;
  onSelectStart?: (coordinates: Coordinates) => void;
  userLocation?: Coordinates;
  locationLabel?: string;
  routeLine?: DirectionsLine;
  routeBounds?: DestinationBounds;
};
export type MapStatus = 'loading' | 'ready' | 'failed';

export function getRouteBounds(line?: DirectionsLine): DestinationBounds | undefined {
  if (!line) return;
  const points = line.geometry.coordinates;
  if (!points.length) return;
  let [west, south] = points[0];
  let east = west;
  let north = south;
  for (const [longitude, latitude] of points) {
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  }
  return west !== east || south !== north ? [west, south, east, north] : undefined;
}

export function getDestinationMapData(destinations: readonly Destination[], directionsDestination?: Destination): DestinationMapData {
  const pins: DestinationPin[] = destinations.flatMap(({ id, name, coordinates }) => coordinates
    ? [{ id, name, coordinates, markerId: `destination-${id}`, color: destinationPinColor }]
    : []);
  if (directionsDestination?.drivingAccess) {
    const { id, drivingAccess } = directionsDestination;
    pins.push({ ...drivingAccess, id, markerId: `driving-access-${id}`, color: routeLinePaint['line-color'] });
  }
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  for (const { coordinates: [longitude, latitude] } of pins) {
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  }

  return { pins, bounds: pins.length ? [west, south, east, north] : undefined };
}

export function MapFrame({ children, status, onRetry }: {
  children?: ReactNode;
  status: MapStatus;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.frame}>
      {children}
      {status === 'loading' && (
        <View pointerEvents="none" style={styles.overlay}>
          <ActivityIndicator accessibilityLabel="Loading map" color={colors.olive} />
        </View>
      )}
      {status === 'failed' && onRetry && (
        <View pointerEvents="box-none" style={styles.overlay}>
          <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
            <Text style={typography.action}>Map unavailable. Retry</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden', backgroundColor: colors.subtle },
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center' },
  retry: { padding: 12, borderRadius: layout.cardRadius, backgroundColor: colors.card },
});
