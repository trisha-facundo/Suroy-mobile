import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, type PressableProps } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, clamp, interpolate, interpolateColor, ReduceMotion, useAnimatedStyle, useReducedMotion,
  useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';

import { introMotion as motion } from './intro-motion';

const pages = [
  {
    title: 'Discover Santo Tomas',
    description: 'Explore the beauty of Santo Tomas, discover hidden gems, and experience exciting destinations and local attractions.',
    image: require('@/assets/images/discover.png'),
    backdrop: require('@/assets/images/onboarding/discover-backdrop.svg'),
  },
  {
    title: 'Plan your trips',
    description: 'Create personalized itineraries, explore destinations, and organize your journey for a smooth and enjoyable travel experience.',
    image: require('@/assets/images/plan.png'),
    backdrop: require('@/assets/images/onboarding/plan-backdrop.svg'),
    titleAbove: true,
  },
  {
    title: 'Scenery that fits to your budget',
    description: 'Discover beautiful destinations that match your budget and enjoy memorable adventures without overspending.',
    image: require('@/assets/images/budget.png'),
    backdrop: require('@/assets/images/onboarding/budget-backdrop.svg'),
  },
] as const;

const splashOrange = '#F5A24C';
const primaryOrange = '#DD7649';
const softBeige = '#EBDECB';
const wordmarkWidth = 112;
const lastPage = pages.length - 1;
const MotionPressable = Animated.createAnimatedComponent(Pressable);

const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

function subscribeToWebMotion(onChange: () => void) {
  if (Platform.OS !== 'web') return () => {};
  const media = window.matchMedia(reducedMotionQuery);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

function readWebMotion() {
  return Platform.OS === 'web' && window.matchMedia(reducedMotionQuery).matches;
}

function readInitialWebMotion() {
  return false;
}

export function AppIntro({ onComplete, skipSplash = false }: { onComplete: () => void; skipSplash?: boolean }) {
  const nativeReduced = useReducedMotion();
  const webReduced = useSyncExternalStore(subscribeToWebMotion, readWebMotion, readInitialWebMotion);
  const reduced = Platform.OS === 'web' ? webReduced : nativeReduced;
  const [showPages, setShowPages] = useState(skipSplash);
  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [page, setPage] = useState(0);
  // React tracks the accessible page. Shared values drive swipes and transitions on the UI thread.
  const width = useSharedValue(0);
  const position = useSharedValue(0);
  const selected = useSharedValue(0);
  const locked = useSharedValue(false);
  const dragging = useSharedValue(false);
  const exitOpacity = useSharedValue(1);
  const splashOpacity = useSharedValue(1);

  const startPages = useCallback(() => setShowPages(true), []);
  const finishSplash = useCallback(() => setShowSplash(false), []);

  useEffect(() => {
    void Promise.allSettled(pages.flatMap(({ image, backdrop }) => [Image.loadAsync(image), Image.loadAsync(backdrop)]));
  }, []);

  useEffect(() => () => {
    cancelAnimation(position);
    cancelAnimation(exitOpacity);
    cancelAnimation(splashOpacity);
  }, [exitOpacity, position, splashOpacity]);

  const moveTo = useCallback((target: number) => {
    'worklet';
    const next = clamp(target, 0, lastPage);
    const previous = selected.get();
    locked.set(true);

    if (next !== previous) {
      selected.set(next);
      scheduleOnRN(setPage, next);
    }

    if (reduced) {
      // Snap into place and briefly retain the lock to ignore repeated taps.
      position.set(next);
      position.set(withDelay(motion.reduced, withTiming(next, { duration: 0 }, (finished) => {
        if (finished) locked.set(false);
      }), ReduceMotion.Never));
      return;
    }

    position.set(withTiming(next, { duration: motion.page, easing: motion.glide }, (finished) => {
      if (finished) locked.set(false);
    }));
  }, [locked, position, reduced, selected]);

  const finish = useCallback(() => {
    'worklet';
    if (locked.get() || dragging.get()) return;
    locked.set(true);
    exitOpacity.set(withTiming(0, { duration: reduced ? motion.reduced : motion.exit }, (finished) => {
      if (finished) scheduleOnRN(onComplete);
    }));
  }, [dragging, exitOpacity, locked, onComplete, reduced]);

  const step = useCallback((direction: number) => {
    'worklet';
    if (locked.get() || dragging.get()) return;
    if (direction > 0 && selected.get() === lastPage) finish();
    else moveTo(selected.get() + direction);
  }, [dragging, finish, locked, moveTo, selected]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showPages && page > 0) scheduleOnUI(step, -1);
      return true;
    });
    return () => subscription.remove();
  }, [page, showPages, step]);

  const pan = useMemo(() => Gesture.Pan()
    .enabled(showPages)
    .activeOffsetX([-14, 14])
    .failOffsetY([-17, 17])
    .onStart(() => {
      'worklet';
      if (!locked.get() && width.get() > 0) dragging.set(true);
    })
    .onUpdate((event) => {
      'worklet';
      if (!dragging.get() || reduced) return;
      const index = selected.get();
      position.set(clamp(index - event.translationX / width.get(),
        Math.max(0, index - 1), Math.min(lastPage, index + 1)));
    })
    .onEnd((event) => {
      'worklet';
      if (!dragging.get()) return;
      dragging.set(false);
      // A quick flick can move the page even if the finger travels a short distance.
      const distance = event.translationX + event.velocityX * 0.13;
      const threshold = Math.min(width.get() * 0.25, 92);
      const direction = Math.abs(distance) > threshold ? -Math.sign(distance) : 0;
      moveTo(selected.get() + direction);
    })
    .onFinalize(() => {
      'worklet';
      if (!dragging.get()) return;
      dragging.set(false);
      moveTo(selected.get());
    }), [dragging, locked, moveTo, position, reduced, selected, showPages, width]);

  const introStyle = useAnimatedStyle(() => ({ opacity: exitOpacity.get() }));
  const splashStyle = useAnimatedStyle(() => ({ opacity: splashOpacity.get() }));

  return (
    <Animated.View style={[styles.intro, introStyle]}>
      <StatusBar style="dark" />
      <GestureHandlerRootView style={styles.fill}>
        <GestureDetector gesture={pan} touchAction="pan-y" userSelect="none">
          <View style={styles.viewport} onLayout={({ nativeEvent }) => width.set(nativeEvent.layout.width)}>
            {pages.map((item, index) => (
              <OnboardingPage
                key={item.title}
                index={index}
                active={showPages && index === page}
                reduced={reduced}
                position={position}
                width={width}
                onBack={() => scheduleOnUI(step, -1)}
                onNext={() => scheduleOnUI(step, 1)}
                onSkip={() => scheduleOnUI(finish)}
              />
            ))}
          </View>
        </GestureDetector>
      </GestureHandlerRootView>
      {showSplash && (
        <Animated.View pointerEvents={showPages ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, splashStyle]}>
          <AnimatedSplashLogo reduced={reduced} opacity={splashOpacity} onReveal={startPages} onFinished={finishSplash} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

function AnimatedSplashLogo({ reduced, opacity, onReveal, onFinished }: {
  reduced: boolean;
  opacity: SharedValue<number>;
  onReveal: () => void;
  onFinished: () => void;
}) {
  const background = useSharedValue(0);
  const logo = useSharedValue(0);
  const logoScale = useSharedValue(reduced ? 1 : 0.85);
  const signature = useSharedValue(0);
  const signatureDuration = reduced ? motion.reduced : motion.signature;

  useEffect(() => {
    const logoDelay = reduced ? 0 : 140;
    const signatureDelay = reduced ? motion.reduced : motion.background + 150;
    background.set(withTiming(1, { duration: reduced ? motion.reduced : motion.background }));
    logo.set(withDelay(logoDelay, withTiming(1, { duration: reduced ? motion.reduced : motion.logo })));
    if (!reduced) logoScale.set(withDelay(logoDelay, withSpring(1, motion.spring)));

    signature.set(withDelay(signatureDelay, withSequence(
      withTiming(1, { duration: signatureDuration, easing: motion.settle }),
      withDelay(reduced ? 60 : motion.hold, withTiming(1, { duration: 0 }, (finished) => {
        if (!finished) return;
        scheduleOnRN(onReveal);
        opacity.set(withTiming(0, { duration: reduced ? motion.reduced : motion.crossfade }, (faded) => {
          if (faded) scheduleOnRN(onFinished);
        }));
      }))
    )));

    return () => {
      cancelAnimation(background);
      cancelAnimation(logo);
      cancelAnimation(logoScale);
      cancelAnimation(signature);
    };
  }, [background, logo, logoScale, onFinished, onReveal, opacity, reduced, signature, signatureDuration]);

  const backdrop = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(background.get(), [0, 1], ['#F29E49', splashOrange]),
  }));
  const logoStyle = useAnimatedStyle(() => ({
    opacity: logo.get(), transform: [{ scale: logoScale.get() }],
  }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: reduced ? signature.get() : 1,
    transform: [{ translateY: reduced ? 0 : interpolate(signature.get(), [0, 1], [7, 0]) }],
  }));
  const mask = useAnimatedStyle(() => ({ transform: [{ translateX: signature.get() * wordmarkWidth }] }));

  return (
    <Animated.View style={[styles.splash, backdrop]}>
      <SafeAreaView style={styles.splashCenter}>
        <View accessible accessibilityLabel="Suroy" style={styles.brand}>
          <Animated.Text accessible={false} allowFontScaling={false} style={[styles.monogram, logoStyle]}>S</Animated.Text>
          <Animated.View style={[styles.wordmark, wordStyle]}>
            <Text accessible={false} allowFontScaling={false} style={styles.script}>Suroy</Text>
            {!reduced && <Animated.View style={[styles.reveal, mask]} />}
          </Animated.View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

// Restart the entrance when a page becomes active so revisits animate consistently.
function useEntrance(active: boolean, reduced: boolean, delay: number, duration: number) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active) return;
    progress.set(0);
    progress.set(withDelay(reduced ? 0 : delay, withTiming(1, {
      duration: reduced ? motion.reduced : duration,
      easing: motion.settle,
    })));
    return () => cancelAnimation(progress);
  }, [active, delay, duration, progress, reduced]);

  return progress;
}

function OnboardingPage({ index, active, reduced, position, width, onBack, onNext, onSkip }: {
  index: number;
  active: boolean;
  reduced: boolean;
  position: SharedValue<number>;
  width: SharedValue<number>;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const item = pages[index];
  const illustration = useEntrance(active, reduced, 0, motion.illustration);
  const backdrop = useEntrance(active, reduced, 0, motion.backdrop);
  const heading = useEntrance(active, reduced, motion.stagger, motion.copy);
  const description = useEntrance(active, reduced, motion.stagger * 2, motion.copy);
  const controls = useEntrance(active, reduced, motion.stagger * 3, motion.copy);
  const float = useSharedValue(0);

  useEffect(() => {
    if (!active || reduced) return;
    float.set(0);
    float.set(withDelay(motion.illustration, withRepeat(withTiming(-6, {
      duration: motion.floatHalfCycle, easing: motion.float,
    }), -1, true)));
    return () => cancelAnimation(float);
  }, [active, float, reduced]);

  const slideStyle = useAnimatedStyle(() => {
    const distance = index - position.get();
    return {
      opacity: reduced ? (distance === 0 ? 1 : 0) : clamp(1 - Math.abs(distance) * 0.18, 0, 1),
      transform: [{ translateX: distance * width.get() }],
    };
  });
  const backdropStyle = useAnimatedStyle(() => {
    const progress = backdrop.get();
    const offset = reduced ? 0 : clamp((position.get() - index) * width.get() * 0.045, -12, 12);

    return {
      opacity: progress,
      transform: [{ translateX: offset }, { scale: reduced ? 1 : 0.98 + progress * 0.02 }],
    };
  });
  const imageStyle = useAnimatedStyle(() => {
    const progress = illustration.get();
    const depth = reduced ? 0 : clamp((position.get() - index) * width.get() * 0.12, -44, 44);
    return {
      opacity: progress,
      transform: [
        { translateX: depth },
        { translateY: reduced ? 0 : (1 - progress) * 20 + float.get() },
        { scale: reduced ? 1 : 0.95 + progress * 0.05 },
      ],
    };
  });
  const headingStyle = useAnimatedStyle(() => entranceStyle(heading.get(), reduced));
  const descriptionStyle = useAnimatedStyle(() => entranceStyle(description.get(), reduced));
  const controlsStyle = useAnimatedStyle(() => entranceStyle(controls.get(), reduced));
  const title = <Animated.Text accessibilityRole="header" style={[styles.title, headingStyle]}>{item.title}</Animated.Text>;

  return (
    <Animated.View
      {...(Platform.OS === 'web' ? { inert: !active } : {})}
      accessibilityElementsHidden={!active}
      aria-hidden={!active}
      pointerEvents={active ? 'auto' : 'none'}
      style={[styles.page, slideStyle]}>
      <SafeAreaView style={styles.fill}>
        <ScrollView style={styles.fill} contentContainerStyle={styles.scrollContent}>
          <View style={styles.top}>
            {index > 0 && (
              <MotionButton reduced={reduced} accessibilityLabel="Go back" onPress={onBack} style={styles.back}>
                <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={24} tintColor={primaryOrange} accessible={false} />
              </MotionButton>
            )}
          </View>
          <View style={styles.presentation}>
            {'titleAbove' in item && title}
            <View style={styles.artwork}>
              <Animated.View
                aria-hidden
                pointerEvents="none"
                style={[styles.artworkBackdrop, backdropStyle]}>
                <Image source={item.backdrop} contentFit="fill" accessible={false} style={StyleSheet.absoluteFill} />
              </Animated.View>
              <Animated.View style={[styles.illustration, imageStyle]}>
                <Image source={item.image} contentFit="contain" accessible={false} pointerEvents="none" style={StyleSheet.absoluteFill} />
              </Animated.View>
            </View>
            {!('titleAbove' in item) && title}
            <Animated.Text style={[styles.description, descriptionStyle]}>{item.description}</Animated.Text>
          </View>
          <Animated.View style={[styles.actions, controlsStyle]}>
            <MotionButton reduced={reduced} onPress={onSkip} style={styles.skip}>
              <Text style={styles.skipText}>Skip</Text>
            </MotionButton>
            <MotionButton reduced={reduced} onPress={onNext} style={styles.next}>
              <Text style={styles.nextText}>Next</Text>
            </MotionButton>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </Animated.View>
  );
}

function entranceStyle(progress: number, reduced: boolean) {
  'worklet';
  return { opacity: progress, transform: [{ translateY: reduced ? 0 : (1 - progress) * 14 }] };
}

function MotionButton({ reduced, style, ...props }: Omit<PressableProps, 'style'> & {
  reduced: boolean;
  style: PressableProps['style'] & object;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <MotionPressable {...props} accessibilityRole="button" style={[style, animatedStyle]}
      onPressIn={() => { if (!reduced) scale.set(withTiming(0.965, { duration: motion.press })); }}
      onPressOut={() => { if (!reduced) scale.set(withSpring(1, motion.spring)); }}
    />
  );
}

const styles = StyleSheet.create({
  intro: { ...StyleSheet.absoluteFill, backgroundColor: softBeige },
  fill: { flex: 1 },
  viewport: { flex: 1, overflow: 'hidden', backgroundColor: colors.card },
  page: { ...StyleSheet.absoluteFill, backgroundColor: colors.card },
  splash: { flex: 1, backgroundColor: splashOrange },
  splashCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: 65 },
  monogram: { color: colors.card, fontFamily: 'NicoMoji', fontSize: 105, lineHeight: 105 },
  wordmark: { width: wordmarkWidth, overflow: 'hidden' },
  script: { color: primaryOrange, fontFamily: 'Pacifico', fontSize: 34, lineHeight: 56, textAlign: 'center' },
  reveal: { ...StyleSheet.absoluteFill, backgroundColor: splashOrange },
  scrollContent: { flexGrow: 1, alignItems: 'center', paddingBottom: 40 },
  top: { width: '100%', maxWidth: layout.maxWidth, paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' },
  back: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  presentation: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: layout.maxWidth, gap: 14 },
  artwork: { width: '100%', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  illustration: { width: '63%', maxWidth: 260, aspectRatio: 2 / 3 },
  artworkBackdrop: { position: 'absolute', top: 0, bottom: 0, left: '-5%', right: '-5%' },
  title: {
    ...typography.pageTitle, fontSize: 25, textAlign: 'center', paddingHorizontal: layout.gutter,
    textShadowOffset: { width: 0, height: 1 }, textShadowColor: 'rgba(0, 0, 0, 0.16)', textShadowRadius: 2,
  },
  description: { ...typography.body, fontSize: 13, lineHeight: 17, textAlign: 'center', paddingHorizontal: 34 },
  actions: {
    width: '100%', maxWidth: layout.maxWidth, paddingHorizontal: 32, marginTop: 28,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  skip: { minWidth: 78, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  skipText: { ...typography.action, fontSize: 14, color: primaryOrange },
  next: {
    minWidth: 78, minHeight: 44, paddingHorizontal: 15, justifyContent: 'center',
    alignItems: 'center', backgroundColor: primaryOrange, borderRadius: layout.cardRadius,
    boxShadow: '0px 1px 1px rgba(0, 0, 0, 0.25)',
  },
  nextText: { ...typography.action, fontSize: 14, color: colors.card },
});
