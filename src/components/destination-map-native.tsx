import { Camera, GeoJSONSource, Layer, Map, Marker, ViewAnnotation, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  destinationPinZoom, initialMapView, MapFrame, mapStyleUrl, maxMapZoom, minMapZoom,
  routeLayerId, routeLineLayout, routeLinePaint, useRouteCamera, userLocationPinColor, userLocationZoom,
  type DestinationMapProps, type MapStatus,
} from '@/components/destination-map-shared';
import { SuroyColors as colors } from '@/constants/theme';

const zoomButtons = [
  { label: 'Zoom in', symbol: '+', step: 1, limit: maxMapZoom },
  { label: 'Zoom out', symbol: '−', step: -1, limit: minMapZoom },
] as const;

export default function NativeDestinationMap({ destinations, onZoomChange, onSelectDestination, onSelectStart,
  routeLine, routeBounds, routeKey, userLocation, locationLabel = 'Your location' }: DestinationMapProps) {
  const camera = useRef<CameraRef>(null);
  const fittedAttempt = useRef<number>(-1);
  const [status, setStatus] = useState<MapStatus>('loading');
  const shouldFrameRoute = useRouteCamera(routeKey, status);
  const [zoom, setZoom] = useState(initialMapView.zoom);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status === 'ready' && userLocation && !routeKey) {
      camera.current?.easeTo({ center: userLocation, zoom: userLocationZoom, duration: 450 });
    }
  }, [routeKey, status, userLocation]);

  useEffect(() => {
    if (status !== 'ready' || userLocation || !destinations.bounds || fittedAttempt.current === attempt) return;
    fittedAttempt.current = attempt;
    const [west, south, east, north] = destinations.bounds;

    if (west === east && south === north) {
      camera.current?.easeTo({ center: [west, south], zoom: destinationPinZoom, duration: 0 });
    } else {
      camera.current?.fitBounds(destinations.bounds, { padding: { top: 48, right: 58, bottom: 48, left: 48 }, duration: 0 });
    }
  }, [attempt, destinations.bounds, status, userLocation]);

  useEffect(() => {
    if (shouldFrameRoute(routeBounds) && routeBounds) {
      camera.current?.fitBounds(routeBounds, { padding: { top: 56, right: 62, bottom: 56, left: 48 }, duration: 450 });
    }
  }, [routeBounds, shouldFrameRoute]);

  function changeZoom(step: number) {
    const nextZoom = Math.max(minMapZoom, Math.min(maxMapZoom, zoom + step));
    camera.current?.zoomTo(nextZoom, { duration: 0 });
    setZoom(nextZoom);
  }

  function retry() {
    setStatus('loading');
    setZoom(initialMapView.zoom);
    setAttempt((current) => current + 1);
  }

  return (
    <MapFrame status={status} onRetry={retry}>
      <Map
        key={attempt}
        style={StyleSheet.absoluteFill}
        androidView="texture"
        mapStyle={mapStyleUrl}
        attribution
        onPress={onSelectStart && (({ nativeEvent }) => onSelectStart(nativeEvent.lngLat))}
        onRegionDidChange={({ nativeEvent }) => { setZoom(nativeEvent.zoom); onZoomChange(nativeEvent.zoom); }}
        onDidFinishLoadingMap={() => setStatus('ready')}
        onDidFailLoadingMap={() => setStatus('failed')}>
        <Camera ref={camera} initialViewState={initialMapView} minZoom={minMapZoom} maxZoom={maxMapZoom} />
        {routeLine && (
          <GeoJSONSource id={routeLayerId} data={routeLine}>
            <Layer type="line" paint={routeLinePaint} layout={routeLineLayout} />
          </GeoJSONSource>
        )}
        {destinations.pins.map(({ markerId, name, coordinates, color, count }) => (
          <Marker
            key={markerId}
            id={markerId}
            lngLat={coordinates}
            anchor="bottom"
            accessible
            accessibilityRole="button"
            accessibilityLabel={name}
            onPress={() => onSelectStart && !count ? onSelectStart(coordinates) : onSelectDestination(markerId)}>
            <View style={styles.destinationPinHitArea}>
              {count ? <Text style={[styles.badge, { backgroundColor: color }]}>{count}</Text> : <Pin color={color} />}
            </View>
          </Marker>
        ))}
        {userLocation && (
          <ViewAnnotation id="user-location" lngLat={userLocation} anchor="bottom" title={locationLabel}>
            <View accessible accessibilityLabel={locationLabel}>
              <Pin color={userLocationPinColor} />
            </View>
          </ViewAnnotation>
        )}
      </Map>
      {status === 'ready' && (
        <View style={styles.controls}>
          {zoomButtons.map(({ label, symbol, step, limit }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              disabled={zoom === limit}
              onPress={() => changeZoom(step)}
              style={({ pressed }) => [styles.button, (pressed || zoom === limit) && styles.dimmed]}>
              <Text style={styles.symbol}>{symbol}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </MapFrame>
  );
}

function Pin({ color }: { color: string }) {
  return (
    <View style={styles.pin}>
      <View style={[styles.pinTip, { borderTopColor: color }]} />
      <View style={[styles.pinHead, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { position: 'absolute', top: 10, right: 10, gap: 4 },
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.card,
  },
  symbol: { fontSize: 24, color: colors.text },
  dimmed: { opacity: 0.55 },
  badge: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden', color: 'white', textAlign: 'center', lineHeight: 34, fontWeight: 'bold' },
  destinationPinHitArea: { paddingHorizontal: 9, paddingTop: 12 },
  pin: { width: 26, height: 32, alignItems: 'center' },
  pinHead: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 6,
    backgroundColor: colors.card,
  },
  pinTip: {
    position: 'absolute',
    bottom: 0,
    borderTopWidth: 12,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
