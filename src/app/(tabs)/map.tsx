import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DestinationMap } from '@/components/destination-map';
import { getDestinationMapData, getRouteBounds } from '@/components/destination-map-shared';
import { ExternalLink } from '@/components/external-link';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';
import type { Coordinates } from '@/data/destinations';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useDrivingRoute } from '@/hooks/use-driving-route';
import { useMapLocation } from '@/hooks/use-map-location';
import { usesFossgisRouting } from '@/services/driving-directions';

function openDestination(id: string) {
  router.push({ pathname: '/destination/[id]', params: { id } });
}

export default function MapScreen() {
  const { directionsTo } = useLocalSearchParams<{ directionsTo?: string }>();
  const { catalog: { destinations }, status: catalogStatus } = useDestinationCatalog();
  const target = destinations.find(({ id }) => id === directionsTo);
  const destinationMap = useMemo(() => getDestinationMapData(destinations, target), [destinations, target]);
  const drivingCoordinates = target?.drivingAccess?.coordinates ?? target?.coordinates;
  const targetId = drivingCoordinates ? target?.id : undefined;
  const { tracking, location, locatedPosition, origin, sessionKey, error: locationError,
    canImproveAccuracy, start, stop } = useMapLocation();
  const [manualStart, setManualStart] = useState<{ destinationId: string; point?: Coordinates }>();
  const manual = manualStart?.destinationId === targetId ? manualStart : undefined;
  const usingManualStart = !!manual;
  const choosingStart = usingManualStart && !manual?.point;
  const isTrackingTarget = targetId !== undefined && sessionKey === targetId;
  const routeOrigin = usingManualStart ? manual?.point ?? null : (isTrackingTarget ? origin : null);
  const route = useDrivingRoute(routeOrigin, drivingCoordinates);
  const trackedPosition = isTrackingTarget ? location ?? undefined : undefined;
  const mapLocation = directionsTo ? (usingManualStart ? manual?.point : trackedPosition) : locatedPosition?.coordinates;
  const routeBounds = useMemo(() => getRouteBounds(route.line), [route.line]);
  const directionsError = (usingManualStart ? null : locationError) ?? route.error;
  const arrivalGap = route.arrivalGapMeters;
  const roadDestination = target?.drivingAccess?.name;
  const arrivalDistance = arrivalGap !== undefined && arrivalGap >= 25
    ? (arrivalGap < 1000 ? `${Math.round(arrivalGap)} m` : `${(arrivalGap / 1000).toFixed(1)} km`)
    : undefined;

  useFocusEffect(useCallback(() => {
    if (!targetId || usingManualStart) return;
    void start(targetId);
    return stop;
  }, [start, stop, targetId, usingManualStart]));

  function stopDirections() {
    stop();
    setManualStart(undefined);
    router.setParams({ directionsTo: undefined });
  }

  function retryDirections() {
    if (!targetId) return;
    if (manual?.point) {
      setManualStart({ destinationId: targetId, point: [...manual.point] });
      return;
    }
    stop();
    void start(targetId);
  }

  function selectStart(point: Coordinates) {
    if (targetId && choosingStart) setManualStart({ destinationId: targetId, point });
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Text accessibilityRole="header" style={typography.pageTitle}>Map</Text>
          {directionsTo ? (
            <Pressable accessibilityRole="button" onPress={stopDirections} style={styles.locationButton}>
              <Text style={typography.action}>Stop directions</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: tracking, disabled: tracking }}
              disabled={tracking}
              onPress={() => { void start(); }}
              style={({ pressed }) => [styles.locationButton, (pressed || tracking) && styles.dimmed]}>
              <Text style={typography.action}>{tracking ? 'Finding location…' : 'My location'}</Text>
            </Pressable>
          )}
        </View>
        {!directionsTo && locationError && <Text accessibilityRole="alert" style={typography.body}>{locationError}</Text>}
        {!usingManualStart && canImproveAccuracy && (
          <Pressable accessibilityRole="button" onPress={() => { void start(targetId, true); }} style={styles.retry}>
            <Text style={typography.action}>Improve Android location accuracy</Text>
          </Pressable>
        )}
        {!directionsTo && !locationError && locatedPosition?.notice && (
          <Text accessibilityLiveRegion="polite" style={typography.body}>{locatedPosition.notice}</Text>
        )}
        {!directionsTo && catalogStatus === 'ready' && destinationMap.pins.length === 0 && (
          <Text style={typography.body}>No destination pins to show.</Text>
        )}
        {!directionsTo && catalogStatus === 'error' && destinationMap.pins.length === 0 && (
          <Text accessibilityRole="alert" style={typography.body}>Destinations are unavailable right now.</Text>
        )}
        {directionsTo && (
          <View style={styles.directions}>
            <Text style={typography.cardTitle}>{target ? `Driving to ${target.name}` : 'Driving directions'}</Text>
            {roadDestination && <Text style={typography.body}>Drive to {roadDestination}.</Text>}
            {arrivalDistance && (
              <Text style={typography.body}>
                {`The road route ends about ${arrivalDistance} from ${roadDestination ?? 'the destination pin'}.`}
              </Text>
            )}
            {!targetId && (
              <Text style={typography.body}>{catalogStatus === 'loading' ? 'Loading destination…' : 'Destination coordinates are unavailable.'}</Text>
            )}
            {targetId && directionsError && (
              <View style={styles.directions}>
                <Text accessibilityRole="alert" style={typography.body}>{directionsError}</Text>
                <Pressable accessibilityRole="button" onPress={retryDirections} style={styles.retry}>
                  <Text style={typography.action}>Retry directions</Text>
                </Pressable>
              </View>
            )}
            {targetId && !choosingStart && !directionsError && !route.line && (
              <Text accessibilityLiveRegion="polite" style={typography.body}>
                {route.loading ? 'Drawing route…' : tracking ? 'Finding your location…' : 'Directions paused.'}
              </Text>
            )}
            {targetId && !usingManualStart && !tracking && !directionsError && (
              <Pressable accessibilityRole="button" onPress={retryDirections} style={styles.retry}>
                <Text style={typography.action}>Resume directions</Text>
              </Pressable>
            )}
            {targetId && (!route.line || usingManualStart) && !choosingStart && (
              <Pressable accessibilityRole="button" onPress={() => setManualStart({ destinationId: targetId })} style={styles.retry}>
                <Text style={typography.action}>{usingManualStart ? 'Change starting point' : 'Choose starting point on map'}</Text>
              </Pressable>
            )}
            {usingManualStart && (
              <View>
                <Text accessibilityLiveRegion="polite" style={typography.body}>
                  {choosingStart ? 'Tap the map where you want to start.' : 'Route starts at your selected point.'}
                </Text>
                <Pressable accessibilityRole="button" onPress={() => setManualStart(undefined)} style={styles.retry}>
                  <Text style={typography.action}>Use my location</Text>
                </Pressable>
              </View>
            )}
            {route.line && usesFossgisRouting && (
              <View style={styles.attribution}>
                <ExternalLink href="https://routing.openstreetmap.de/about.html" style={typography.caption}>Routing by FOSSGIS</ExternalLink>
                <ExternalLink href="https://www.openstreetmap.org/fixthemap" style={typography.caption}>Fix the map</ExternalLink>
              </View>
            )}
          </View>
        )}
      </View>
      <DestinationMap
        destinations={destinationMap}
        onSelectDestination={openDestination}
        onSelectStart={choosingStart ? selectStart : undefined}
        userLocation={mapLocation}
        locationLabel={manual?.point ? 'Selected starting point' : undefined}
        routeLine={route.line}
        routeBounds={routeBounds}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: layout.gutter,
    paddingTop: layout.topPadding,
    paddingBottom: 12,
    gap: 8,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  locationButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: layout.cardRadius,
    backgroundColor: colors.card,
  },
  dimmed: { opacity: 0.6 },
  directions: { gap: 4 },
  retry: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  attribution: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
