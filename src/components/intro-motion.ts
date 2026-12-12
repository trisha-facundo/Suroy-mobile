import { Easing } from 'react-native-reanimated';

export const introMotion = {
  page: 390,
  illustration: 590,
  backdrop: 480,
  copy: 390,
  stagger: 100,
  floatHalfCycle: 1750,
  press: 115,
  reduced: 100,
  settle: Easing.out(Easing.cubic),
  glide: Easing.inOut(Easing.cubic),
  float: Easing.inOut(Easing.sin),
  spring: { damping: 21, stiffness: 185, mass: 0.8, overshootClamping: true },
} as const;
