import { useLayoutEffect, type PropsWithChildren } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

type ContentTransitionProps = PropsWithChildren<{
  active?: boolean;
  distance?: number;
  style?: StyleProp<ViewStyle>;
  transitionKey?: string | boolean;
}>;

export function ContentTransition({ active = true, children, distance = 8, style, transitionKey }: ContentTransitionProps) {
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(1);
  const transitionStyle = useAnimatedStyle(() => ({
    opacity: 0.72 + 0.28 * progress.get(),
    transform: distance ? [{ translateY: distance * (1 - progress.get()) }] : undefined,
  }));

  useLayoutEffect(() => {
    if (!active || reducedMotion) {
      progress.set(1);
      return;
    }

    progress.set(0);
    progress.set(withTiming(1, { duration: 260, easing: Easing.bezier(0.2, 0.75, 0.2, 1) }));
  }, [active, progress, reducedMotion, transitionKey]);

  return <Animated.View style={[style, transitionStyle]}>{children}</Animated.View>;
}
