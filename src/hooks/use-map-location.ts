import type { LocationObject } from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { Coordinates } from '@/data/destinations';

type LocationSession = {
  key?: string;
  removeWatch?: () => void;
  firstFixTimeout?: ReturnType<typeof setTimeout>;
  watching?: boolean;
};

type LocatedPosition = { coordinates: Coordinates; notice?: string };
type LocateResult = { position: LocatedPosition } | { error: string };

const locationUnavailable = 'No location fix was available.';
const locationDenied = 'Allow location access in your settings to use this feature.';
const firstFixTimeoutMs = 20000;
const recentPositionMs = 120000;
const lastKnownNotice = 'Showing your last known location.';

export function useMapLocation() {
  const session = useRef<LocationSession | null>(null);
  const [tracking, setTracking] = useState(false);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locatedPosition, setLocatedPosition] = useState<LocatedPosition>();
  const [origin, setOrigin] = useState<Coordinates | null>(null);
  const [sessionKey, setSessionKey] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  const finishSession = useCallback(() => {
    const active = session.current;
    session.current = null;
    clearTimeout(active?.firstFixTimeout);
    active?.removeWatch?.();
    setTracking(false);
  }, []);

  const stop = useCallback(() => {
    finishSession();
    setLocation(null);
    setOrigin(null);
    setSessionKey(undefined);
    setError(null);
  }, [finishSession]);

  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background' && session.current?.watching) stop();
    });
    return () => {
      appState.remove();
      stop();
    };
  }, [stop]);

  const start = useCallback(async (key?: string, improveAccuracy = false, onLocate?: (result: LocateResult) => void) => {
    if (session.current && session.current.key === key) return;
    if (session.current) finishSession();
    const active: LocationSession = { key };
    session.current = active;
    let firstFix = true;
    let lastKnown: LocationObject | null = null;
    setError(null);
    setTracking(true);
    setSessionKey(key);

    function update({ coords: { longitude, latitude, accuracy }, timestamp }: {
      coords: { longitude: number; latitude: number; accuracy?: number | null };
      timestamp?: number;
    }, notice?: string) {
      if (session.current !== active) return;
      if (!Number.isFinite(longitude) || Math.abs(longitude) > 180 ||
          !Number.isFinite(latitude) || Math.abs(latitude) > 90) return;
      const point: Coordinates = [longitude, latitude];
      if (key === undefined) {
        const age = timestamp === undefined ? 0 : Date.now() - timestamp;
        if (!Number.isFinite(age) || age > recentPositionMs) return;
        const position = {
          coordinates: point,
          notice: notice ?? (age > 10000 ? lastKnownNotice
            : accuracy != null && accuracy > 100 ? 'Showing your approximate location.' : undefined),
        };
        setLocatedPosition(position);
        finishSession();
        onLocate?.({ position });
        return;
      }
      clearTimeout(active.firstFixTimeout);
      if (firstFix) {
        firstFix = false;
        setOrigin(point);
      }
      setLocation(point);
    }

    function fail(message: string) {
      if (session.current !== active) return;
      if (key === undefined) {
        if (lastKnown) {
          update(lastKnown, lastKnownNotice);
          if (session.current !== active) return;
        }
        setLocatedPosition(undefined);
        finishSession();
        onLocate?.({ error: message });
      } else {
        stop();
      }
      setError(message);
    }

    try {
      if (Platform.OS === 'web') {
        const geolocation = navigator.geolocation;
        if (!globalThis.isSecureContext || !geolocation) {
          fail('Location requires HTTPS or localhost and a browser with location support.');
          return;
        }
        const id = geolocation.watchPosition(update, (error) => {
          if (error.code === error.PERMISSION_DENIED) fail(locationDenied);
          else if (firstFix) fail(locationUnavailable);
        }, { enableHighAccuracy: true, timeout: firstFixTimeoutMs, maximumAge: key === undefined ? 0 : 5000 });
        active.removeWatch = () => geolocation.clearWatch(id);
        active.watching = true;
        return;
      }

      const { Accuracy, enableNetworkProviderAsync, getCurrentPositionAsync, getLastKnownPositionAsync, hasServicesEnabledAsync,
        requestForegroundPermissionsAsync, watchPositionAsync } = await import('expo-location');
      if (session.current !== active) return;
      const permission = await requestForegroundPermissionsAsync();
      if (session.current !== active) return;
      if (!permission.granted) {
        fail(locationDenied);
        return;
      }

      if (improveAccuracy && Platform.OS === 'android') {
        await enableNetworkProviderAsync().catch(() => {});
        if (session.current !== active) return;
      }

      const enabled = await hasServicesEnabledAsync();
      if (session.current !== active) return;
      if (!enabled) {
        fail('Turn on your device’s location services and try again.');
        return;
      }
      if (AppState.currentState === 'background') {
        stop();
        return;
      }

      active.watching = true;
      active.firstFixTimeout = setTimeout(() => fail(locationUnavailable), firstFixTimeoutMs);

      if (key === undefined) {
        // Retain a recent fix in case the device cannot provide a new one.
        void getLastKnownPositionAsync({ maxAge: recentPositionMs, requiredAccuracy: 250 }).then((position) => {
          lastKnown = position;
        }).catch(() => {});
      }

      function applyInitialFix(position: Pick<LocationObject, 'timestamp'> & {
        coords: Pick<LocationObject['coords'], 'longitude' | 'latitude' | 'accuracy'>;
      }) {
        if (!firstFix) return;
        if (key !== undefined && (!Number.isFinite(position.timestamp) ||
            Date.now() - position.timestamp > 15000 || (position.coords.accuracy ?? Infinity) > 500)) return;
        update(position);
      }

      // Ask for a fix directly as well as subscribing to live updates.
      const fusedFix = Platform.OS === 'android'
        ? getCurrentPositionAsync({ accuracy: Accuracy.Balanced, mayShowUserSettingsDialog: false })
          .then(applyInitialFix).catch(() => {})
        : Promise.resolve();
     const systemFix = getCurrentPositionAsync({
  accuracy: Accuracy.High,
  mayShowUserSettingsDialog: false,
})
  .then(applyInitialFix)
  .catch(() => {});

      function handleWatchFailure() {
        void Promise.all([fusedFix, systemFix]).then(() => {
          if (session.current !== active) return;
          if (firstFix) fail(locationUnavailable);
          else finishSession(); // Keep the route available when live tracking stops.
        });
      }

      const subscription = await watchPositionAsync(
        key === undefined
          ? { accuracy: Accuracy.Balanced, mayShowUserSettingsDialog: false }
          : { accuracy: Accuracy.High, distanceInterval: 5, timeInterval: 3000 },
        update,
        handleWatchFailure,
      ).catch(() => {
        handleWatchFailure();
        return undefined;
      });
      if (!subscription) return;
      if (session.current === active) active.removeWatch = () => subscription.remove();
      else subscription.remove();
    } catch {
      fail(locationUnavailable);
    }
  }, [finishSession, stop]);

  const canImproveAccuracy = Platform.OS === 'android' && error === locationUnavailable;
  return { tracking, location, locatedPosition, origin, sessionKey, error, canImproveAccuracy, start, stop };
}
