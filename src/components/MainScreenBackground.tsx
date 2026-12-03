import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { SuroyColors as colors } from '@/constants/theme';

export function MainScreenBackground() {
  return (
    <View pointerEvents="none" accessibilityElementsHidden aria-hidden style={styles.background}>
      <Image
        source={require('@/assets/images/suroy-glow.svg')}
        contentFit="contain"
        style={styles.glow}
      />
      <Image
        source={require('@/assets/images/suroy-bg.png')}
        contentFit="contain"
        style={styles.artwork}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  background: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: colors.background },
  glow: { position: 'absolute', top: -185, left: -165, width: 440, height: 440 },
  artwork: {
    position: 'absolute', top: 16, right: '-34%', width: '100%', maxWidth: 570,
    aspectRatio: 3059 / 2735, opacity: 0.78,
  },
});
