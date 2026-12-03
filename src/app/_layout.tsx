import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';


import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { FavoritesProvider } from '@/hooks/use-favorites';
import { ProfileProvider } from '@/hooks/use-profile';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [fontsLoaded, fontError] = useFonts({
    'Montserrat-Regular': require('../../assets/fonts/MontserratAlternates-Regular.ttf'),
    'Montserrat-SemiBold': require('../../assets/fonts/MontserratAlternates-SemiBold.ttf'),
    'Montserrat-Bold': require('../../assets/fonts/MontserratAlternates-Bold.ttf'),
    'Montserrat-Medium': require('../../assets/fonts/MontserratAlternates-Medium.ttf'),
    'Monomakh' : require('../../assets/fonts/Monomakh-Regular.ttf'),
  })

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <FavoritesProvider>
        <ProfileProvider>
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
        </ProfileProvider>
      </FavoritesProvider>
    </ThemeProvider>
  );
}
