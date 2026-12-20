import type { GeoJSONSource, Map as WebMap, Marker as WebMarker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';

import {
  destinationPinZoom, emptyRoute, initialMapView, MapFrame, mapStyleUrl, maxMapZoom, minMapZoom,
  routeLayerId, routeLineLayout, routeLinePaint, useRouteCamera, userLocationPinColor, userLocationZoom,
  type DestinationMapProps, type MapStatus,
} from '@/components/destination-map-shared';

export function DestinationMap({ destinations, onZoomChange, onSelectDestination, onSelectStart,
  routeLine, routeBounds, routeKey, userLocation, locationLabel = 'Your location' }: DestinationMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const mapView = useRef<{ map: WebMap; locationPin: WebMarker; Marker: typeof WebMarker; fittedDestinations: boolean } | null>(null);
  const [status, setStatus] = useState<MapStatus>('loading');
  const shouldFrameRoute = useRouteCamera(routeKey, status);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const element = container.current;
    if (!element) return;

    let active = true;
    let map: WebMap | undefined;
    let loaded = false;

    void Promise.resolve().then(() => {
      if (!active) return;

      // eslint-disable-next-line @typescript-eslint/no-require-imports -- This entry embeds its worker for Metro.
      const { Map, Marker, NavigationControl } = require('maplibre-gl/dist/maplibre-gl.js') as typeof import('maplibre-gl');

      map = new Map({
        container: element,
        style: mapStyleUrl,
        ...initialMapView,
        minZoom: minMapZoom,
        maxZoom: maxMapZoom,
        attributionControl: { compact: false },
      });
      map.addControl(new NavigationControl(), 'top-right');
      const locationPin = new Marker({ color: userLocationPinColor });
      locationPin.getElement().setAttribute('aria-label', 'Your location');
      mapView.current = { map, locationPin, Marker, fittedDestinations: false };
      map.once('load', () => {
        map?.addSource(routeLayerId, { type: 'geojson', data: emptyRoute });
        map?.addLayer({ id: routeLayerId, type: 'line', source: routeLayerId, layout: routeLineLayout, paint: routeLinePaint });
        loaded = true;
        setStatus('ready');
      });
      map.on('zoomend', () => { if (map) onZoomChange(map.getZoom()); });
      map.on('error', () => {
        if (!loaded) setStatus('failed');
      });
    }).catch((error: unknown) => {
      if (active) {
        if (__DEV__) console.warn('Could not start MapLibre.', error);
        setStatus('failed');
      }
    });

    return () => {
      active = false;
      mapView.current?.locationPin.remove();
      mapView.current = null;
      map?.remove();
    };
  }, [attempt, onZoomChange]);

  useEffect(() => {
    if (status !== 'ready') return;
    mapView.current?.map.getSource<GeoJSONSource>(routeLayerId)?.setData(routeLine ?? emptyRoute);
  }, [routeLine, status]);

  useEffect(() => {
    if (status !== 'ready' || !mapView.current) return;
    const { map, Marker } = mapView.current;
    const markers = destinations.pins.map(({ markerId, name, coordinates, color, count }) => {
      const badge = count ? document.createElement("div") : undefined;
      if (badge) {
        badge.textContent = String(count);
        badge.style.cssText = "width:36px;height:36px;border-radius:50%;border:2px solid white;color:white;text-align:center;font:bold 15px/36px sans-serif;background:" + color;
      }
      const marker = new Marker(badge ? { element: badge } : { color });
      const element = marker.getElement();
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', name);
      element.title = name;
      element.tabIndex = 0;
      element.style.cursor = 'pointer';
      const select = () => onSelectStart && !count ? onSelectStart(coordinates) : onSelectDestination(markerId);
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

    return () => markers.forEach((marker) => marker.remove());
  }, [destinations.pins, onSelectDestination, onSelectStart, status]);

  useEffect(() => {
    const map = status === 'ready' ? mapView.current?.map : undefined;
    if (!map || !onSelectStart) return;
    const subscription = map.on('click', ({ lngLat, originalEvent }) => {
      if (!(originalEvent.target instanceof Element) || !originalEvent.target.closest('.maplibregl-marker')) {
        onSelectStart([lngLat.lng, lngLat.lat]);
      }
    });
    return () => { subscription.unsubscribe(); };
  }, [onSelectStart, status]);

  useEffect(() => {
    const view = mapView.current;
    if (status !== 'ready' || !view || userLocation || !destinations.bounds || view.fittedDestinations) return;

    view.fittedDestinations = true;
    view.map.fitBounds(destinations.bounds, { padding: 48, maxZoom: destinationPinZoom, duration: 0 });
  }, [destinations.bounds, status, userLocation]);

  useEffect(() => {
    if (status !== 'ready' || !mapView.current) return;
    const { map, locationPin } = mapView.current;
    if (userLocation) {
      locationPin.getElement().setAttribute('aria-label', locationLabel);
      locationPin.setLngLat(userLocation);
      if (!locationPin.getElement().isConnected) locationPin.addTo(map);
      if (!routeKey) map.easeTo({ center: userLocation, zoom: userLocationZoom, duration: 450 });
    } else {
      locationPin.remove();
    }
  }, [locationLabel, routeKey, status, userLocation]);

  useEffect(() => {
    if (shouldFrameRoute(routeBounds) && routeBounds) {
      mapView.current?.map.fitBounds(routeBounds, { padding: 48, maxZoom: userLocationZoom, duration: 450 });
    }
  }, [routeBounds, shouldFrameRoute]);

  function retry() {
    setStatus('loading');
    setAttempt((current) => current + 1);
  }

  return (
    <MapFrame status={status} onRetry={retry}>
      <div key={attempt} ref={container} style={{ position: 'absolute', inset: 0 }} />
    </MapFrame>
  );
}
