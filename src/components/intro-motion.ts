import { Easing } from 'react-native-reanimated';

export const introMotion = {
  background: 350,
  logo: 420,
  signature: 950,
  hold: 230,
  crossfade: 320,
  page: 390,
  illustration: 590,
  backdrop: 480,
  copy: 390,
  stagger: 100,
  floatHalfCycle: 1750,
  press: 115,
  exit: 220,
  reduced: 100,
  settle: Easing.out(Easing.cubic),
  glide: Easing.inOut(Easing.cubic),
  float: Easing.inOut(Easing.sin),
  spring: { damping: 21, stiffness: 185, mass: 0.8, overshootClamping: true },
} as const;
