import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';


import { AppIntro } from '@/components/AppIntro';
import { FavoritesProvider } from '@/hooks/use-favorites';
import { ProfileProvider } from '@/hooks/use-profile';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const pathname = usePathname();
  const [introComplete, setIntroComplete] = useState(() => pathname !== '/');
  const completeIntro = useCallback(() => setIntroComplete(true), []);
  const [fontsLoaded, fontError] = useFonts({
    'Montserrat-Regular': require('../../assets/fonts/MontserratAlternates-Regular.ttf'),
    'Montserrat-SemiBold': require('../../assets/fonts/MontserratAlternates-SemiBold.ttf'),
    'Montserrat-Bold': require('../../assets/fonts/MontserratAlternates-Bold.ttf'),
    'Montserrat-Medium': require('../../assets/fonts/MontserratAlternates-Medium.ttf'),
    NicoMoji: require('../../assets/fonts/NicoMoji-Regular.ttf'),
    Pacifico: require('../../assets/fonts/Pacifico-Regular.ttf'),
    'Monomakh' : require('../../assets/fonts/Monomakh-Regular.ttf'),
  })

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hide();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <FavoritesProvider>
        <ProfileProvider>
          <View style={styles.screen}>
            <View {...(Platform.OS === 'web' ? { inert: !introComplete } : {})}
              style={styles.screen} pointerEvents={introComplete ? 'auto' : 'none'}
              accessibilityElementsHidden={!introComplete} aria-hidden={!introComplete}>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="destination/[id]" />
                <Stack.Screen name="new-trip" />
                <Stack.Screen name="favorites" />
                <Stack.Screen name="edit-profile" />
                <Stack.Screen name="about" />
                <Stack.Screen name="privacy-policy" />
                <Stack.Screen name="change-password" />
                <Stack.Screen name="terms-conditions" />
              </Stack>
            </View>
            {!introComplete && <AppIntro onComplete={completeIntro} />}
          </View>
        </ProfileProvider>
      </FavoritesProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
