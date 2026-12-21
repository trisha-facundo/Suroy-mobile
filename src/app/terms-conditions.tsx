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
    title: 'Using Suroy',
    text: 'Suroy is a guide to tourist destinations in Santo Tomas, Davao del Norte. In this version, you can browse destinations, mark favorites, set a budget, and preview a trip without an account.',
  },
  {
    title: 'Destination information',
    text: 'Opening hours, entrance fees, transportation fares, and travel times may be sample values or unavailable in Suroy. Please confirm the information with the destination or transportation provider before you travel.',
  },
] as const;

export default withScreenTransition(TermsConditionsScreen);

function TermsConditionsScreen() {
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
          <Text accessibilityRole="header" style={styles.title}>Terms &amp; Conditions</Text>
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
