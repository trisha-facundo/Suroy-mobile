import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { StartupSplash } from '@/components/StartupSplash';
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { DestinationCatalogProvider } from '@/hooks/use-destination-catalog';
import { supabaseAuthService } from '@/services/supabase-auth';
import { FavoritesProvider } from '@/hooks/use-favorites';
import { ProfileProvider } from '@/hooks/use-profile';
import { TripProvider } from '@/hooks/use-trips';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    'Montserrat-Regular': require('../../assets/fonts/MontserratAlternates-Regular.ttf'),
    'Montserrat-SemiBold': require('../../assets/fonts/MontserratAlternates-SemiBold.ttf'),
    'Montserrat-Bold': require('../../assets/fonts/MontserratAlternates-Bold.ttf'),
    'Montserrat-Medium': require('../../assets/fonts/MontserratAlternates-Medium.ttf'),
    NicoMoji: require('../../assets/fonts/NicoMoji-Regular.ttf'),
    Pacifico: require('../../assets/fonts/Pacifico-Regular.ttf'),
    'Monomakh' : require('../../assets/fonts/Monomakh-Regular.ttf'),
  })

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider service={supabaseAuthService}>
        <StartupNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
      </AuthProvider>
    </ThemeProvider>
  );
}

function StartupNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { loading, session, guestOnboardingComplete } = useAuth();
  const canBrowse = session !== null || guestOnboardingComplete;
  const [destinationReady, setDestinationReady] = useState(false);
  const [splashFinished, setSplashFinished] = useState(false);
  const reducedMotion = useReducedMotion();
  const finishSplash = useCallback(() => setSplashFinished(true), []);

  return (
    <View style={styles.screen}>
      {fontsReady && !loading && (
        <View style={styles.screen} onLayout={() => setDestinationReady(true)}
          {...(Platform.OS === 'web' ? { inert: !splashFinished } : {})}
          accessibilityElementsHidden={!splashFinished} aria-hidden={!splashFinished}
          pointerEvents={splashFinished ? 'auto' : 'none'}>
          <AccountProviders>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: reducedMotion ? 'none' : 'fade_from_bottom',
                animationDuration: 280,
              }}>
              <Stack.Protected guard={canBrowse} redirectTo="/onboarding">
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="destination/[id]" />
                <Stack.Screen name="about" />
                <Stack.Screen name="privacy-policy" />
                <Stack.Screen name="terms-conditions" />
              </Stack.Protected>
              <Stack.Protected guard={session !== null} redirectTo={guestOnboardingComplete ? '/sign-in' : '/onboarding'}>
                <Stack.Screen name="new-trip" />
                <Stack.Screen name="edit-trip/[id]" />
                <Stack.Screen name="favorites" />
                <Stack.Screen name="edit-profile" />
                <Stack.Screen name="change-password" />
              </Stack.Protected>
              <Stack.Protected guard={!canBrowse} redirectTo="/">
                <Stack.Screen name="onboarding" options={{ animation: 'none' }} />
              </Stack.Protected>
              <Stack.Protected guard={session === null} redirectTo="/">
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="sign-up" />
              </Stack.Protected>
            </Stack>
          </AccountProviders>
        </View>
      )}
      {!splashFinished && (
        <StartupSplash fontsReady={fontsReady} destinationReady={!loading && destinationReady} onFinished={finishSplash} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });

function AccountProviders({ children }: { children: React.ReactNode }) {
  return (
    <DestinationCatalogProvider>
      <FavoritesProvider>
        <TripProvider>
          <ProfileProvider>{children}</ProfileProvider>
        </TripProvider>
      </FavoritesProvider>
    </DestinationCatalogProvider>
  );
}
