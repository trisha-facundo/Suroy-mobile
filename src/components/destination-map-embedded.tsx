import { useEffect, useRef, useState } from 'react';
import { Linking } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';

import {
  destinationPinZoom, emptyRoute, initialMapView, MapFrame, mapStyleUrl, maxMapZoom, minMapZoom,
  routeLayerId, routeLineLayout, routeLinePaint, userLocationPinColor, userLocationZoom,
  type DestinationMapProps, type MapStatus,
} from '@/components/destination-map-shared';

const mapDocumentUrl = 'https://map.suroy.invalid/';
const attributionOrigins = [
  'https://www.openstreetmap.org',
  'https://openfreemap.org',
  'https://openmaptiles.org',
];

const mapLibreAssets = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist';
const mapOptions = {
  container: 'map',
  style: mapStyleUrl,
  ...initialMapView,
  minZoom: minMapZoom,
  maxZoom: maxMapZoom,
  attributionControl: { compact: false },
};

const mapDocument = {
  baseUrl: mapDocumentUrl,
  html: `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="${mapLibreAssets}/maplibre-gl.css" crossorigin="anonymous"
    integrity="sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK">
  <style>
    html, body, #map { width: 100%; height: 100%; margin: 0; }
    body { overflow: hidden; background: #EEEFEB; }
    .maplibregl-ctrl-group button { width: 44px; height: 44px; }
  </style>
  <script src="${mapLibreAssets}/maplibre-gl.js" crossorigin="anonymous"
    integrity="sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL"></script>
</head>
<body>
  <div id="map" aria-label="Destination map"></div>
  <script>
    const sendStatus = (status) => window.ReactNativeWebView?.postMessage(status);

    try {
      const map = new maplibregl.Map(${JSON.stringify(mapOptions)});
      const routeLayerId = ${JSON.stringify(routeLayerId)};
      window.setRouteLine = (line) => map.getSource(routeLayerId)?.setData(line ?? ${JSON.stringify(emptyRoute)});
      const locationPin = new maplibregl.Marker({ color: ${JSON.stringify(userLocationPinColor)} });
      locationPin.getElement().setAttribute('aria-label', 'Your location');
      window.setUserLocation = (center) => {
        if (center) {
          locationPin.setLngLat(center);
          if (!locationPin.getElement().isConnected) locationPin.addTo(map);
          map.easeTo({ center, zoom: ${userLocationZoom}, duration: 450 });
        } else {
          locationPin.remove();
        }
      };
      let destinationMarkers = [];
      let fittedDestinations = false;
      window.setDestinations = ({ pins, bounds }, shouldFit) => {
        destinationMarkers.forEach((marker) => marker.remove());
        destinationMarkers = pins.map(({ id, name, coordinates, color }) => {
          const marker = new maplibregl.Marker({ color });
          const element = marker.getElement();
          const select = () => window.ReactNativeWebView?.postMessage('destination:' + id);
          element.setAttribute('role', 'button');
          element.setAttribute('aria-label', name);
          element.title = name;
          element.tabIndex = 0;
          element.addEventListener('click', select);
          element.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              event.stopPropagation();
              select();
            }
          });
          return marker.setLngLat(coordinates).addTo(map);
        });
        if (shouldFit && bounds && !fittedDestinations) {
          fittedDestinations = true;
          map.fitBounds(bounds, { padding: 48, maxZoom: ${destinationPinZoom}, duration: 0 });
        }
      };
      let loaded = false;
      map.addControl(new maplibregl.NavigationControl(), 'top-right');
      map.once('load', () => {
        map.addSource(routeLayerId, { type: 'geojson', data: ${JSON.stringify(emptyRoute)} });
        map.addLayer({ id: routeLayerId, type: 'line', source: routeLayerId,
          layout: ${JSON.stringify(routeLineLayout)}, paint: ${JSON.stringify(routeLinePaint)} });
        loaded = true;
        sendStatus('ready');
      });
      map.on('error', () => {
        if (!loaded) sendStatus('failed');
      });
    } catch {
      sendStatus('failed');
    }
  </script>
</body>
</html>`,
};

function handleNavigation({ url }: WebViewNavigation) {
  if (url === mapDocumentUrl || url === 'about:blank') return true;

  if (attributionOrigins.some((origin) => url.startsWith(`${origin}/`))) {
    void Linking.openURL(url).catch(() => {});
  }

  return false;
}

export default function EmbeddedDestinationMap({ destinations, onSelectDestination, routeLine, userLocation }: DestinationMapProps) {
  const webView = useRef<WebView<object>>(null);
  const [status, setStatus] = useState<MapStatus>('loading');
  const [attempt, setAttempt] = useState(0);
  const fitDestinations = !userLocation;

  useEffect(() => {
    if (status !== 'ready') return;

    webView.current?.injectJavaScript(`window.setUserLocation?.(${JSON.stringify(userLocation ?? null)}); true;`);
  }, [status, userLocation]);

  useEffect(() => {
    if (status !== 'ready') return;

    webView.current?.injectJavaScript(`window.setRouteLine?.(${JSON.stringify(routeLine ?? null)}); true;`);
  }, [routeLine, status]);

  useEffect(() => {
    if (status !== 'ready') return;

    webView.current?.injectJavaScript(`window.setDestinations?.(${JSON.stringify(destinations)}, ${fitDestinations}); true;`);
  }, [destinations, fitDestinations, status]);

  function retry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  return (
    <MapFrame status={status} onRetry={retry}>
      <WebView<object>
        key={attempt}
        ref={webView}
        source={mapDocument}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={handleNavigation}
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        allowFileAccess={false}
        mixedContentMode="never"
        onError={() => setStatus('failed')}
        onRenderProcessGone={() => setStatus('failed')}
        onContentProcessDidTerminate={() => setStatus('failed')}
        onMessage={({ nativeEvent: { data } }) => {
          if (data === 'ready' || data === 'failed') setStatus(data);
          if (data.startsWith('destination:')) {
            const id = data.slice('destination:'.length);
            if (destinations.pins.some((pin) => pin.id === id)) onSelectDestination(id);
          }
        }}
      />
    </MapFrame>
  );
}
