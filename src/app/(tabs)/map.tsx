import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContentTransition } from '@/components/ContentTransition';
import { withScreenTransition } from '@/components/withScreenTransition';
import { MotionPressable } from '@/components/MotionPressable';
import { DestinationMap } from '@/components/destination-map';
import { getDestinationMapData, getRouteBounds, groupPins, initialMapView, type DestinationMapData } from '@/components/destination-map-shared';
import { ExternalLink } from '@/components/external-link';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';
import type { Coordinates } from '@/data/destinations';
import { useMapNavigation } from '@/hooks/use-map-navigation';
import { usesFossgisRouting } from '@/services/driving-directions';

function openDestination(id: string) {
  router.push({ pathname: '/destination/[id]', params: { id } });
}

export default withScreenTransition(MapScreen, 0);

function MapScreen() {
  const { directionsTo: requestedDestination, tripId: requestedTripId } =
    useLocalSearchParams<{ directionsTo?: string; tripId?: string }>();
  const {
    directionsTo, setDirectionsTo, destinations, catalogStatus, target, targetId, route, manual,
    setManualStart, usingManualStart, choosingStart, mapLocation, tracking, locatedPosition,
    locationError, canImproveAccuracy, start, stop, stopDirections, nearTripId,
  } = useMapNavigation();
  const destinationMap = useMemo(() => getDestinationMapData(destinations, target), [destinations, target]);
  const [zoom, setZoom] = useState(initialMapView.zoom);
  const [choices, setChoices] = useState<DestinationMapData['pins']>([]);
  const groups = useMemo(() => {
    // Anchor the destination's group at the route endpoint, including road access pins.
    const pins = targetId ? [
      ...destinationMap.pins.filter((pin) => pin.id === targetId).reverse(),
      ...destinationMap.pins.filter((pin) => pin.id !== targetId),
    ] : destinationMap.pins;
    return groupPins(pins, zoom);
  }, [destinationMap.pins, targetId, zoom]);
  const displayMap = useMemo(() => ({
    bounds: destinationMap.bounds,
    pins: groups.map(([first, ...others]) => others.length ? {
      ...first, count: others.length + 1, name: (others.length + 1) + ' nearby destinations',
    } : first),
  }), [destinationMap.bounds, groups]);
  const selectPin = useCallback((markerId: string) => {
    const group = groups.find(([first]) => first.markerId === markerId);
    if (!group) return;
    if (group.length > 1) setChoices(group);
    else openDestination(group[0].id);
  }, [groups]);
  const routeBounds = useMemo(() => getRouteBounds(route.line), [route.line]);
  const directionsError = (usingManualStart ? null : locationError) ?? route.error;
  const arrivalGap = route.arrivalGapMeters;
  const roadDestination = target?.drivingAccess?.name;
  const arrivalDistance = arrivalGap !== undefined && arrivalGap >= 25
    ? (arrivalGap < 1000 ? `${Math.round(arrivalGap)} m` : `${(arrivalGap / 1000).toFixed(1)} km`)
    : undefined;

  useFocusEffect(useCallback(() => {
    // A plain visit to the Map tab can omit the query param. Only a destination
    // link starts directions, and the tab layout keeps that session alive.
    if (typeof requestedDestination === 'string' && requestedDestination) {
      setDirectionsTo(requestedDestination, requestedTripId || undefined);
    }
  }, [requestedDestination, requestedTripId, setDirectionsTo]));

  function endDirections() {
    stopDirections();
    router.setParams({ directionsTo: undefined, tripId: undefined });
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
            <MotionPressable accessibilityRole="button" onPress={endDirections} style={styles.locationButton}>
              <Text style={typography.action}>Stop directions</Text>
            </MotionPressable>
          ) : (
            <MotionPressable
              accessibilityRole="button"
              accessibilityState={{ busy: tracking, disabled: tracking }}
              disabled={tracking}
              onPress={() => { void start(); }}
              style={[styles.locationButton, tracking && styles.dimmed]}>
              <Text style={typography.action}>{tracking ? 'Finding location…' : 'My location'}</Text>
            </MotionPressable>
          )}
        </View>
        {!directionsTo && locationError && <Text accessibilityRole="alert" style={typography.body}>{locationError}</Text>}
        {!usingManualStart && canImproveAccuracy && (
          <MotionPressable accessibilityRole="button" onPress={() => { void start(targetId, true); }} style={styles.retry}>
            <Text style={typography.action}>Improve Android location accuracy</Text>
          </MotionPressable>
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
          <ContentTransition transitionKey={directionsTo} style={styles.directions}>
            <Text style={typography.cardTitle}>{target ? `Driving to ${target.name}` : 'Driving directions'}</Text>
            {nearTripId && (
              <MotionPressable accessibilityRole="button" style={styles.retry}
                onPress={() => router.navigate({ pathname: '/edit-trip/[id]', params: { id: nearTripId } })}>
                <Text style={typography.action}>Near your stop · Open trip</Text>
              </MotionPressable>
            )}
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
                <MotionPressable accessibilityRole="button" onPress={retryDirections} style={styles.retry}>
                  <Text style={typography.action}>Retry directions</Text>
                </MotionPressable>
              </View>
            )}
            {targetId && !choosingStart && !directionsError && !route.line && (
              <Text accessibilityLiveRegion="polite" style={typography.body}>
                {route.loading ? 'Drawing route…' : tracking ? 'Finding your location…' : 'Directions paused.'}
              </Text>
            )}
            {targetId && !usingManualStart && !tracking && !directionsError && (
              <MotionPressable accessibilityRole="button" onPress={retryDirections} style={styles.retry}>
                <Text style={typography.action}>Resume directions</Text>
              </MotionPressable>
            )}
            {targetId && (!route.line || usingManualStart) && !choosingStart && (
              <MotionPressable accessibilityRole="button" onPress={() => setManualStart({ destinationId: targetId })} style={styles.retry}>
                <Text style={typography.action}>{usingManualStart ? 'Change starting point' : 'Choose starting point on map'}</Text>
              </MotionPressable>
            )}
            {usingManualStart && (
              <View>
                <Text accessibilityLiveRegion="polite" style={typography.body}>
                  {choosingStart ? 'Tap the map where you want to start.' : 'Route starts at your selected point.'}
                </Text>
                <MotionPressable accessibilityRole="button" onPress={() => setManualStart(undefined)} style={styles.retry}>
                  <Text style={typography.action}>Use my location</Text>
                </MotionPressable>
              </View>
            )}
            {route.line && usesFossgisRouting && (
              <View style={styles.attribution}>
                <ExternalLink href="https://routing.openstreetmap.de/about.html" style={typography.caption}>Routing by FOSSGIS</ExternalLink>
                <ExternalLink href="https://www.openstreetmap.org/fixthemap" style={typography.caption}>Fix the map</ExternalLink>
              </View>
            )}
          </ContentTransition>
        )}
      </View>
      <DestinationMap
        destinations={displayMap}
        onZoomChange={setZoom}
        onSelectDestination={selectPin}
        onSelectStart={choosingStart ? selectStart : undefined}
        userLocation={mapLocation}
        locationLabel={manual?.point ? 'Selected starting point' : undefined}
        routeLine={route.line}
        routeBounds={routeBounds}
        routeKey={directionsTo ? JSON.stringify([directionsTo, manual?.point]) : undefined}
      />
      <Modal transparent visible={choices.length > 0} onRequestClose={() => setChoices([])}>
        <View style={styles.overlay}>
          <View style={styles.chooser}>
            <Text accessibilityRole="header" style={typography.cardTitle}>Nearby destinations</Text>
            <ScrollView>
              {choices.map(({ id, markerId, name, coordinates }) => (
                <Pressable key={markerId} accessibilityRole="button" style={styles.choice}
                  onPress={() => { setChoices([]); if (choosingStart) selectStart(coordinates); else openDestination(id); }}>
                  <Text style={typography.body}>{name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Pressable accessibilityRole="button" style={styles.choice} onPress={() => setChoices([])}>
              <Text style={typography.action}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0006', padding: layout.gutter },
  chooser: { width: '100%', maxWidth: layout.maxWidth, maxHeight: '75%', padding: 16, backgroundColor: colors.card, borderRadius: layout.cardRadius },
  choice: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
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
