import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  destinationMapPadding, destinationPinColor, getDestinationBounds, locationMarkerColor,
  mapStyleUrl, santoTomasCamera, trackingZoom, type SuroyMapProps,
} from '@/constants/map';

export default function NativeSuroyMap({ location, pins, onDestinationPress, onLoad, onLoadError }: SuroyMapProps) {
  const camera = useRef<CameraRef>(null);
  const framedDestinations = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const follow = location ? { center: location, zoom: trackingZoom, duration: 350 } : {};

  useEffect(() => {
    if (!loaded || location || framedDestinations.current || !camera.current) return;
    const bounds = getDestinationBounds(pins);
    if (!bounds) return;
    camera.current.fitBounds(bounds, { padding: {
      top: destinationMapPadding, right: destinationMapPadding,
      bottom: destinationMapPadding, left: destinationMapPadding,
    }, duration: 0 });
    framedDestinations.current = true;
  }, [loaded, location, pins]);

  return (
    <Map
      mapStyle={mapStyleUrl}
      attribution
      onDidFinishLoadingMap={() => {
        setLoaded(true);
        onLoad();
      }}
      onDidFailLoadingMap={onLoadError}
      testID="suroy-map">
      <Camera ref={camera} initialViewState={santoTomasCamera} {...follow} />
      {pins.map(({ id, name, coordinates }) => (
        <Marker
          key={id}
          id={`destination-${id}`}
          lngLat={coordinates}
          anchor="bottom"
          accessible
          accessibilityRole="button"
          accessibilityLabel={name}
          onPress={() => onDestinationPress(id)}>
          <View style={styles.touchTarget}>
            <View style={styles.pin}>
              <View style={styles.pinCenter} />
            </View>
          </View>
        </Marker>
      ))}
      {location && (
        <GeoJSONSource id="current-location" data={{ type: 'Point', coordinates: location }}>
          <Layer
            id="current-location-dot"
            type="circle"
            paint={{
              'circle-color': locationMarkerColor,
              'circle-radius': 7,
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            }}
          />
        </GeoJSONSource>
      )}
    </Map>
  );
}

const styles = StyleSheet.create({
  touchTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 5 },
  pin: {
    width: 24, height: 24, borderRadius: 12, borderBottomRightRadius: 0,
    borderColor: '#fff', borderWidth: 2, backgroundColor: destinationPinColor,
    alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }],
  },
  pinCenter: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
});
