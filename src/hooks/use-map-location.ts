import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { Coordinates } from '@/data/destinations';

type LocationSession = {
  removeWatch?: () => void;
  firstFixTimeout?: ReturnType<typeof setTimeout>;
  watching?: boolean;
};

const locationUnavailable = 'Couldn’t get your location. Check your location settings and try again.';
const locationDenied = 'Allow location access in your settings to use this feature.';
const firstFixTimeoutMs = 20000;

export function useMapLocation() {
  const session = useRef<LocationSession | null>(null);
  const [tracking, setTracking] = useState(false);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [origin, setOrigin] = useState<Coordinates | null>(null);
  const [sessionKey, setSessionKey] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  const stop = useCallback(() => {
    const active = session.current;
    session.current = null;
    clearTimeout(active?.firstFixTimeout);
    active?.removeWatch?.();
    setTracking(false);
    setLocation(null);
    setOrigin(null);
    setSessionKey(undefined);
    setError(null);
  }, []);

  useFocusEffect(useCallback(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background' && session.current?.watching) stop();
    });
    return () => {
      appState.remove();
      stop();
    };
  }, [stop]));

  const start = useCallback(async (key?: string) => {
    if (session.current) return;
    const active: LocationSession = {};
    session.current = active;
    let firstFix = true;
    setError(null);
    setTracking(true);
    setSessionKey(key);

    function update({ coords: { longitude, latitude } }: { coords: { longitude: number; latitude: number } }) {
      if (session.current !== active) return;
      clearTimeout(active.firstFixTimeout);
      const point: Coordinates = [longitude, latitude];
      if (firstFix) {
        firstFix = false;
        setOrigin(point);
      }
      setLocation(point);
    }

    function fail(message: string) {
      if (session.current !== active) return;
      stop();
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
        }, { enableHighAccuracy: true, timeout: firstFixTimeoutMs, maximumAge: 5000 });
        active.removeWatch = () => geolocation.clearWatch(id);
        active.watching = true;
        return;
      }

      const { Accuracy, hasServicesEnabledAsync, requestForegroundPermissionsAsync, watchPositionAsync } = await import('expo-location');
      if (session.current !== active) return;
      const permission = await requestForegroundPermissionsAsync();
      if (session.current !== active) return;
      if (!permission.granted) {
        fail(locationDenied);
        return;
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
      const subscription = await watchPositionAsync(
        { accuracy: Accuracy.High, distanceInterval: 5, timeInterval: 3000 },
        update,
        () => fail(locationUnavailable),
      );
      if (session.current === active) active.removeWatch = () => subscription.remove();
      else subscription.remove();
    } catch {
      fail(locationUnavailable);
    }
  }, [stop]);

  return { tracking, location, origin, sessionKey, error, start, stop };
}
