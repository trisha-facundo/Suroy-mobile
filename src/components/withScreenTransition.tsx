import { useIsFocused } from 'expo-router';
import type { ComponentType } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { ContentTransition } from '@/components/ContentTransition';

export function withScreenTransition(Screen: ComponentType, distance = 10) {
  // The native stack already animates. On web this sits inside the lazy route,
  // so the fade starts when the screen is ready to render.
  if (Platform.OS !== 'web') return Screen;

  return function WebTransitionScreen() {
    const focused = useIsFocused();
    return (
      <ContentTransition active={focused} distance={distance} style={styles.screen}>
        <Screen />
      </ContentTransition>
    );
  };
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
