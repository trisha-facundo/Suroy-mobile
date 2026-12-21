import type { ComponentProps, ComponentPropsWithRef } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const easing = Easing.out(Easing.cubic);

type MotionPressableProps = Omit<ComponentPropsWithRef<typeof Pressable>, 'style'> & {
  style?: ComponentProps<typeof Animated.View>['style'];
};

export function MotionPressable({ style, onPressIn, onPressOut, ...props }: MotionPressableProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      {...props}
      style={[style, pressStyle]}
      onPressIn={(event) => {
        if (!reducedMotion) scale.set(withTiming(0.97, { duration: 95, easing }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (!reducedMotion) scale.set(withTiming(1, { duration: 155, easing }));
        onPressOut?.(event);
      }}
    />
  );
}
