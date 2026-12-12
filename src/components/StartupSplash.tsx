import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

type FontStatus = 'loading' | 'loaded' | 'failed';

const splashBackground = '#F9A34B';
const logo = require('../../assets/images/suroy-splash-logo.png');
const wordmarkWidth = 132;
const useNativeDriver = Platform.OS !== 'web';

export function StartupSplash({ fontStatus, destinationReady, onFinished }: {
  fontStatus: FontStatus;
  destinationReady: boolean;
  onFinished: () => void;
}) {
  const reducedMotion = useReducedMotion();
  const [logoReady, setLogoReady] = useState(false);
  const [animationComplete, setAnimationComplete] = useState(false);
  const [writing] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!logoReady || fontStatus === 'loading') return;
    SplashScreen.hide();

    const skipWriting = reducedMotion || fontStatus === 'failed';
    writing.setValue(skipWriting ? 1 : 0);
    const animation = Animated.sequence(skipWriting ? [Animated.delay(250)] : [
      Animated.delay(180),
      Animated.timing(writing, {
        toValue: 1,
        duration: 750,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver,
      }),
      Animated.delay(320),
    ]);

    animation.start(({ finished }) => { if (finished) setAnimationComplete(true); });
    return () => animation.stop();
  }, [fontStatus, logoReady, reducedMotion, writing]);

  useEffect(() => {
    if (!animationComplete || !destinationReady) return;
    if (reducedMotion) {
      onFinished();
      return;
    }

    const fade = Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver });
    fade.start(({ finished }) => { if (finished) onFinished(); });
    return () => fade.stop();
  }, [animationComplete, destinationReady, onFinished, opacity, reducedMotion]);

  // Move the clipping window while counter-moving the text to preserve the joined script.
  const windowOffset = writing.interpolate({ inputRange: [0, 1], outputRange: [-wordmarkWidth, 0] });
  const textOffset = writing.interpolate({ inputRange: [0, 1], outputRange: [wordmarkWidth, 0] });

  return (
    <Animated.View style={[styles.splash, { opacity }]} accessible accessibilityLabel="Suroy">
      <StatusBar style="dark" />
      <View aria-hidden style={styles.brand}>
        <Image source={logo} contentFit="contain" style={styles.logo} accessible={false}
          onDisplay={() => setLogoReady(true)} onError={() => setLogoReady(true)} />
        {fontStatus === 'loaded' && (
          <Animated.View style={[styles.wordmark, { transform: [{ translateX: windowOffset }] }]}>
            <Animated.Text allowFontScaling={false} style={[styles.script, { transform: [{ translateX: textOffset }] }]}>
              Suroy
            </Animated.Text>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  splash: { ...StyleSheet.absoluteFill, backgroundColor: splashBackground, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', overflow: 'hidden' },
  wordmark: { width: wordmarkWidth, overflow: 'hidden' },
  script: {
    color: '#E0784B', fontFamily: 'Pacifico', fontSize: 34, lineHeight: 56, textAlign: 'center',
    includeFontPadding: false,
  },
  logo: { width: 224, height: 224 },
});
