import type { Coordinates } from '@/data/destinations';

const fossgisRouteEndpoint = 'https://routing.openstreetmap.de/routed-car/route/v1/driving';
const routeEndpoint = process.env.EXPO_PUBLIC_SUROY_ROUTING_URL?.trim().replace(/\/+$/, '') || fossgisRouteEndpoint;
export const usesFossgisRouting = routeEndpoint === fossgisRouteEndpoint;

export type DirectionsLine = {
  type: 'Feature';
  geometry: { type: 'LineString'; coordinates: Coordinates[] };
  properties: Record<string, never>;
};

let nextRequestAt = 0;

function isCoordinates(value: unknown): value is Coordinates {
  return Array.isArray(value) && value.length === 2 &&
    typeof value[0] === 'number' && Math.abs(value[0]) <= 180 &&
    typeof value[1] === 'number' && Math.abs(value[1]) <= 90;
}

export async function fetchDrivingRoute(origin: Coordinates, destination: Coordinates, signal: AbortSignal) {
  const requestAt = Math.max(Date.now(), nextRequestAt);
  nextRequestAt = requestAt + 1000;
  const delay = requestAt - Date.now();
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  if (signal.aborted) throw new Error('Directions request cancelled.');

  const points = [origin, destination].map((point) => point.map((number) => number.toFixed(5)).join(','));
  const url = `${routeEndpoint}/${points.join(';')}?overview=full&geometries=geojson&steps=false`;
  const response = await fetch(url, {
    signal,
    headers: process.env.EXPO_OS === 'web' ? undefined : { 'User-Agent': 'SuroyMobile/1.0' },
  });
  const result = await response.json() as {
    code?: string;
    routes?: { geometry?: { coordinates?: unknown } }[];
    waypoints?: { distance?: number }[];
  } | null;
  if (result?.code === 'NoRoute' || result?.code === 'NoSegment') return undefined;

  const coordinates = result?.routes?.[0]?.geometry?.coordinates;
  if (!response.ok || result?.code !== 'Ok' || !Array.isArray(coordinates) ||
    coordinates.length < 2 || !coordinates.every(isCoordinates)) {
    throw new Error('Invalid directions response.');
  }

  const line: DirectionsLine = { type: 'Feature', geometry: { type: 'LineString', coordinates }, properties: {} };
  const distance = Array.isArray(result.waypoints) ? result.waypoints.at(-1)?.distance : undefined;
  const arrivalGapMeters = typeof distance === 'number' && Number.isFinite(distance) && distance >= 0 ? distance : undefined;
  return { line, arrivalGapMeters };
}
