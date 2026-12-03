import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const subscribe = () => () => {};
const readClient = () => true;
const readServer = () => false;

export function useColorScheme() {
  // Use light mode for static HTML and the first hydration render to avoid a mismatch.
  const hasHydrated = useSyncExternalStore(subscribe, readClient, readServer);
  const colorScheme = useRNColorScheme();
  return hasHydrated ? colorScheme : 'light';
}
