import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap, Marker as MapLibreMarker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

import {
  destinationMapPadding, destinationPinColor, getDestinationBounds, locationMarkerColor,
  mapLibreDistUrl, mapStyleUrl, santoTomasCamera, trackingZoom,
  type DestinationPin, type MapCoordinates, type SuroyMapProps,
} from '@/constants/map';

export function SuroyMap({ location, pins, onDestinationPress, onLoad, onLoadError }: SuroyMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const latestLocation = useRef(location);
  const followLocation = useRef<((location: MapCoordinates | null) => void) | null>(null);
  const latestPins = useRef(pins);
  const showDestinationPins = useRef<((pins: DestinationPin[]) => void) | null>(null);

  useEffect(() => {
    latestLocation.current = location;
    followLocation.current?.(location);
  }, [location]);

  useEffect(() => {
    latestPins.current = pins;
    showDestinationPins.current?.(pins);
  }, [pins]);

  useEffect(() => {
    const element = container.current;
    if (!element) return;

    let cancelled = false;
    let map: MapLibreMap | undefined;
    let marker: MapLibreMarker | undefined;
    let destinationMarkers: MapLibreMarker[] = [];
    let framedDestinations = false;

    async function mountMap(container: HTMLDivElement) {
      try {
        const { Map, Marker, NavigationControl, setWorkerUrl } = await import('maplibre-gl');
        if (cancelled) return;

        // Metro bundles the map UI without the separate MapLibre worker module.
        setWorkerUrl(`${mapLibreDistUrl}/maplibre-gl-worker.mjs`);
        const view = new Map({ container, style: mapStyleUrl, ...santoTomasCamera });
        map = view;
        view.addControl(new NavigationControl(), 'top-right');
        showDestinationPins.current = (destinations) => {
          for (const pin of destinationMarkers) pin.remove();
          destinationMarkers = destinations.map(({ id, name, coordinates }) => {
            const pin = new Marker({ color: destinationPinColor }).setLngLat(coordinates).addTo(view);
            const element = pin.getElement();
            element.setAttribute('role', 'button');
            element.setAttribute('aria-label', name);
            element.tabIndex = 0;
            element.style.cursor = 'pointer';
            element.addEventListener('click', () => onDestinationPress(id));
            element.addEventListener('keydown', (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onDestinationPress(id);
              }
            });
            return pin;
          });

          if (!framedDestinations && destinations.length > 0 && !latestLocation.current) {
            const bounds = getDestinationBounds(destinations);
            if (bounds) view.fitBounds(bounds, { padding: destinationMapPadding, duration: 0 });
            framedDestinations = true;
          }
        };
        followLocation.current = (position) => {
          if (!position) {
            marker?.remove();
            marker = undefined;
            return;
          }
          if (!marker) marker = new Marker({ color: locationMarkerColor }).setLngLat(position).addTo(view);
          else marker.setLngLat(position);
          view.easeTo({ center: position, zoom: trackingZoom, duration: 350 });
        };
        followLocation.current(latestLocation.current);
        let loaded = false;
        map.once('load', () => {
          loaded = true;
          showDestinationPins.current?.(latestPins.current);
          onLoad();
        });
        map.on('error', () => {
          if (!loaded) onLoadError();
        });
      } catch {
        if (!cancelled) onLoadError();
      }
    }

    void mountMap(element);
    return () => {
      cancelled = true;
      followLocation.current = null;
      showDestinationPins.current = null;
      marker?.remove();
      for (const pin of destinationMarkers) pin.remove();
      map?.remove();
    };
  }, [onDestinationPress, onLoad, onLoadError]);

  return <div ref={container} data-testid="suroy-map" style={{ position: 'absolute', inset: 0 }} />;
}
