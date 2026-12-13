import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';

export const splashBackground = '#F9A34B';

const logo = require('../../assets/images/suroy-splash-logo.png');
const logoCanvasSize = 224;
const wordmark = 'Suroy';
const initialDelay = 300;
const letterDelay = 150;
const holdDuration = 600;

export function StartupSplash({ fontsReady, destinationReady, onFinished }: {
  fontsReady: boolean;
  destinationReady: boolean;
  onFinished: () => void;
}) {
  const [logoReady, setLogoReady] = useState(false);
  const [letterCount, setLetterCount] = useState(0);
  const [animationComplete, setAnimationComplete] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (logoReady) return;
    const fallback = setTimeout(() => setLogoReady(true), 1500);
    return () => clearTimeout(fallback);
  }, [logoReady]);

  useEffect(() => {
    if (!fontsReady || !logoReady) return;
    SplashScreen.hide();

    let count = 0;
    const revealNextLetter = () => {
      count++;
      setLetterCount(count);
      timer = count < wordmark.length
        ? setTimeout(revealNextLetter, letterDelay)
        : setTimeout(() => setAnimationComplete(true), holdDuration);
    };
    let timer = setTimeout(revealNextLetter, initialDelay);

    return () => clearTimeout(timer);
  }, [fontsReady, logoReady]);

  useEffect(() => {
    if (!animationComplete || !destinationReady) return;
    const fade = Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== 'web' });
    fade.start(({ finished }) => { if (finished) onFinished(); });
    return () => fade.stop();
  }, [animationComplete, destinationReady, onFinished, opacity]);

  return (
    <Animated.View style={[styles.splash, { opacity }]} accessible accessibilityLabel={wordmark}>
      <StatusBar style="dark" />
      <Image source={logo} contentFit="contain" style={styles.logo}
        onDisplay={() => setLogoReady(true)} onError={() => setLogoReady(true)} />
      {fontsReady && (
        <View aria-hidden style={styles.wordmark}>
          <Text allowFontScaling={false} style={[styles.text, styles.measure]}>{wordmark}</Text>
          <Text allowFontScaling={false} style={[styles.text, styles.typed]}>{wordmark.slice(0, letterCount)}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  splash: { ...StyleSheet.absoluteFill, backgroundColor: splashBackground, alignItems: 'center', justifyContent: 'center' },
  logo: { width: logoCanvasSize, height: logoCanvasSize },
  wordmark: { position: 'absolute', top: '50%', marginTop: -17 },
  text: { color: '#E0784B', fontFamily: 'Pacifico', fontSize: 33, lineHeight: 51 },
  measure: { opacity: 0 },
  typed: { position: 'absolute', left: 0, top: 0 },
});
