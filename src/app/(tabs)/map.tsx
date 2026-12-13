import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DestinationMap } from '@/components/destination-map';
import { getDestinationMapData } from '@/components/destination-map-shared';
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
  const { tracking, location, origin, sessionKey, error: trackingError, start, stop } = useMapLocation();
  const isTrackingTarget = targetId !== undefined && sessionKey === targetId;
  const route = useDrivingRoute(isTrackingTarget ? origin : null, drivingCoordinates);
  const directionsError = trackingError ?? route.error;
  const arrivalGap = route.arrivalGapMeters;
  const roadDestination = target?.drivingAccess?.name;
  const arrivalDistance = arrivalGap !== undefined && arrivalGap >= 25
    ? (arrivalGap < 1000 ? `${Math.round(arrivalGap)} m` : `${(arrivalGap / 1000).toFixed(1)} km`)
    : undefined;
  const [userLocation, setUserLocation] = useState<Coordinates>();
  const [findingLocation, setFindingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string>();

  useFocusEffect(useCallback(() => {
    if (!targetId) return;
    void start(targetId);
    return stop;
  }, [start, stop, targetId]));

  function stopDirections() {
    stop();
    router.setParams({ directionsTo: undefined });
  }

  function retryDirections() {
    if (!targetId) return;
    stop();
    void start(targetId);
  }

  async function locateUser() {
    if (findingLocation) return;
    setFindingLocation(true);
    setLocationError(undefined);

    try {
      const { Accuracy, getCurrentPositionAsync, requestForegroundPermissionsAsync } = await import('expo-location');
      const permission = await requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setUserLocation(undefined);
        setLocationError('Allow location access in your settings, then try again.');
        return;
      }

      const { coords } = await getCurrentPositionAsync({ accuracy: Accuracy.Balanced });
      setUserLocation([coords.longitude, coords.latitude]);
    } catch {
      setUserLocation(undefined);
      setLocationError('Couldn’t get your location. Check your location settings and try again.');
    } finally {
      setFindingLocation(false);
    }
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
              accessibilityState={{ busy: findingLocation, disabled: findingLocation }}
              disabled={findingLocation}
              onPress={locateUser}
              style={({ pressed }) => [styles.locationButton, (pressed || findingLocation) && styles.dimmed]}>
              <Text style={typography.action}>{findingLocation ? 'Finding location…' : 'My location'}</Text>
            </Pressable>
          )}
        </View>
        {!directionsTo && locationError && <Text accessibilityRole="alert" style={typography.body}>{locationError}</Text>}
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
            {targetId && !directionsError && !route.line && (
              <Text accessibilityLiveRegion="polite" style={typography.body}>
                {route.loading ? 'Drawing route…' : tracking ? 'Finding your location…' : 'Directions paused.'}
              </Text>
            )}
            {targetId && !tracking && !directionsError && (
              <Pressable accessibilityRole="button" onPress={retryDirections} style={styles.retry}>
                <Text style={typography.action}>Resume directions</Text>
              </Pressable>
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
        userLocation={directionsTo ? (isTrackingTarget ? location ?? undefined : undefined) : userLocation}
        routeLine={route.line}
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
