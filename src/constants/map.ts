import { version as mapLibreVersion } from 'maplibre-gl/package.json';

export const mapStyleUrl = 'https://tiles.openfreemap.org/styles/liberty';
export const mapLibreDistUrl = `https://cdn.jsdelivr.net/npm/maplibre-gl@${mapLibreVersion}/dist`;
export const locationMarkerColor = '#2874db';
export const destinationPinColor = '#bd572c';
export const destinationMapPadding = 48;
export const trackingZoom = 15;

export type MapCoordinates = [longitude: number, latitude: number];
export type DestinationPin = { id: string; name: string; coordinates: MapCoordinates };
export type DestinationBounds = [west: number, south: number, east: number, north: number];

export const santoTomasCamera = {
  center: [125.62247, 7.53283] as MapCoordinates,
  zoom: 12,
};

export type SuroyMapProps = {
  location: MapCoordinates | null;
  pins: DestinationPin[];
  onDestinationPress: (id: string) => void;
  onLoad: () => void;
  onLoadError: () => void;
};

export function getDestinationBounds([first, ...pins]: DestinationPin[]): DestinationBounds | undefined {
  if (!first) return;
  let [west, south] = first.coordinates;
  let east = west;
  let north = south;

  for (const { coordinates: [longitude, latitude] } of pins) {
    west = Math.min(west, longitude);
    south = Math.min(south, latitude);
    east = Math.max(east, longitude);
    north = Math.max(north, latitude);
  }

  // Keep some geographic context for a single pin or pins that share coordinates.
  return [Math.max(-180, west - 0.004), Math.max(-90, south - 0.004),
    Math.min(180, east + 0.004), Math.min(90, north + 0.004)];
}
