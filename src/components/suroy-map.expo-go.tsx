import { openURL } from 'expo-linking';
import { useCallback, useEffect, useRef } from 'react';
import { WebView } from 'react-native-webview';

import {
  destinationMapPadding, destinationPinColor, getDestinationBounds, locationMarkerColor,
  mapLibreDistUrl, mapStyleUrl, santoTomasCamera, trackingZoom, type SuroyMapProps,
} from '@/constants/map';

const baseUrl = 'https://tiles.openfreemap.org/';
const source = {
  baseUrl,
  html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <base target="_blank">
    <title>Santo Tomas map</title>
    <link rel="stylesheet" href="${mapLibreDistUrl}/maplibre-gl.css">
    <style>
      html, body, #map { width: 100%; height: 100%; margin: 0; overflow: hidden; }
    </style>
  </head>
  <body>
    <div id="map" aria-label="Map of Santo Tomas"></div>
    <script type="module">
      const send = (message) => window.ReactNativeWebView.postMessage(message);
      const timeout = setTimeout(() => send('error'), 20000);

      try {
        const { Map, Marker, NavigationControl } = await import('${mapLibreDistUrl}/maplibre-gl.mjs');
        const map = new Map({
          container: 'map',
          style: ${JSON.stringify(mapStyleUrl)},
          ...${JSON.stringify(santoTomasCamera)},
        });

        let loaded = false;
        let marker;
        let destinationMarkers = [];
        let framedDestinations = false;
        window.showDestinationPins = (destinations, bounds) => {
          for (const pin of destinationMarkers) pin.remove();
          destinationMarkers = destinations.map(({ id, name, coordinates }) => {
            const pin = new Marker({ color: '${destinationPinColor}' }).setLngLat(coordinates).addTo(map);
            const element = pin.getElement();
            const open = () => send('destination:' + id);
            element.setAttribute('role', 'button');
            element.setAttribute('aria-label', name);
            element.tabIndex = 0;
            element.style.cursor = 'pointer';
            element.addEventListener('click', open);
            element.addEventListener('keydown', (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                open();
              }
            });
            return pin;
          });
          if (!framedDestinations && bounds && !marker) {
            map.fitBounds(bounds, { padding: ${destinationMapPadding}, duration: 0 });
            framedDestinations = true;
          }
        };
        window.followLocation = (position) => {
          if (!position) {
            marker?.remove();
            marker = undefined;
            return;
          }
          if (!marker) marker = new Marker({ color: '${locationMarkerColor}' }).setLngLat(position).addTo(map);
          else marker.setLngLat(position);
          map.easeTo({ center: position, zoom: ${trackingZoom}, duration: 350 });
        };
        map.addControl(new NavigationControl(), 'top-right');
        map.once('load', () => {
          loaded = true;
          clearTimeout(timeout);
          send('loaded');
        });
        map.on('error', () => {
          if (!loaded) send('error');
        });
      } catch {
        clearTimeout(timeout);
        send('error');
      }
    </script>
  </body>
</html>`,
};

export default function ExpoGoSuroyMap({ location, pins, onDestinationPress, onLoad, onLoadError }: SuroyMapProps) {
  const webView = useRef<WebView<object>>(null);
  const ready = useRef(false);
  const syncLocation = useCallback(() => {
    if (ready.current) {
      webView.current?.injectJavaScript(`window.followLocation?.(${JSON.stringify(location)}); true;`);
    }
  }, [location]);

  const syncPins = useCallback(() => {
    if (ready.current) {
      const payload = JSON.stringify([pins, getDestinationBounds(pins)]);
      webView.current?.injectJavaScript(`window.showDestinationPins?.(...JSON.parse(${JSON.stringify(payload)})); true;`);
    }
  }, [pins]);

  useEffect(syncLocation, [syncLocation]);
  useEffect(syncPins, [syncPins]);

  return (
    <WebView<object>
      ref={webView}
      source={source}
      onLoadStart={() => { ready.current = false; }}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({ url }) => url === 'about:blank' || url === baseUrl}
      onOpenWindow={({ nativeEvent: { targetUrl } }) => {
        if (targetUrl.startsWith('https://')) void openURL(targetUrl).catch(console.warn);
      }}
      onMessage={({ nativeEvent: { data } }) => {
        if (data === 'loaded') {
          ready.current = true;
          syncLocation();
          syncPins();
          onLoad();
        }
        if (data === 'error') onLoadError();
        if (data.startsWith('destination:')) {
          const id = data.slice('destination:'.length);
          if (pins.some((pin) => pin.id === id)) onDestinationPress(id);
        }
      }}
      onError={onLoadError}
      scrollEnabled={false}
      testID="suroy-map"
    />
  );
}
