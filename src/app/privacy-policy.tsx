import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';

const sections = [
  {
    title: 'Your account',
    text: 'This version of Suroy uses a sample profile. It does not offer registration, password sign-in, or profile photo uploads.',
  },
  {
    title: 'What you save in the app',
    text: 'Favorites and budget settings are kept temporarily in the app. Trip details are used to show a preview. These changes are not saved after the app restarts.',
  },
  {
    title: 'Who can see it',
    text: 'Your favorites, budget settings, and trip preview are shown in your current app session. Suroy does not publish them for other users to see.',
  },
  {
    title: 'Your location',
    text: 'Suroy uses your device location to place a pin when you tap My location and to follow your position while directions are active on the Map tab. The routing provider receives the starting location and destination coordinates to calculate a route. FOSSGIS, the default routing provider, logs routing requests. OpenFreeMap receives requests for tiles covering the area displayed on the map.',
  },
  {
    title: 'Managing your information',
    text: 'You can change the displayed name in Edit Profile for the current session and remove destinations from Favorites. Password changes are not available in this version.',
  },
] as const;

export default withScreenTransition(PrivacyPolicyScreen);

function PrivacyPolicyScreen() {
  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  return (
    <View style={styles.background}>
      <StatusBar style="dark" />
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('@/assets/images/new-trip-background.svg')}
        contentFit="fill"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>Privacy Policy</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
            <SymbolView
              name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
              size={25}
              tintColor={colors.orange}
              accessible={false}
            />
          </Pressable>
        </View>
        <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
          {sections.map(({ title, text }) => (
            <View key={title} style={styles.section}>
              <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
              <Text style={styles.body}>{text}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  header: {
    width: '100%', maxWidth: layout.maxWidth, minHeight: 54, alignSelf: 'center',
    alignItems: 'center', paddingHorizontal: layout.gutter + 44,
    marginTop: layout.topPadding,
  },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
  back: { position: 'absolute', top: 0, left: layout.gutter, width: 44, height: 44, justifyContent: 'center' },
  content: {
    width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: 30, paddingBottom: 28, gap: 28,
  },
  section: { gap: 12 },
  heading: { ...typography.sectionTitle, fontSize: 17 },
  body: { ...typography.body, color: colors.secondary, lineHeight: 19, paddingLeft: 7 },
});
