import { Platform, StyleSheet } from 'react-native';

const softShadow = { boxShadow: '0px 1px 1px rgba(0, 0, 0, 0.25)' };
const glassBlur = Platform.OS === 'web' ? { backdropFilter: 'blur(12px)' } : {};

export const suroyVisuals = StyleSheet.create({
  title: {
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
    textShadowColor: 'rgba(255, 255, 255, 0.25)',
  },
  button: softShadow,
  container: softShadow,
  glass: {
    ...glassBlur,
    backgroundColor: 'rgba(255, 250, 246, 0.53)',
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderWidth: 1,
  },
});
