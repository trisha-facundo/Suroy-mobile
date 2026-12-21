import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';

export default withScreenTransition(AboutScreen);

function AboutScreen() {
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
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>About</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
              <SymbolView
                name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                size={25}
                tintColor={colors.orange}
                accessible={false}
              />
            </Pressable>
          </View>
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>Suroy</Text>
            <Text style={styles.body}>
              Suroy helps you discover tourist destinations in Santo Tomas. Browse and search places, view them on the map, check how to get there, save your favorites, and plan trips and budgets.
            </Text>
          </View>
          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.heading}>Version</Text>
            <Text style={styles.body}>{Constants.expoConfig?.version ?? 'Unavailable'}</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: {
    width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28,
    gap: 28,
  },
  header: { minHeight: 54, alignItems: 'center', paddingHorizontal: 44, marginBottom: 2 },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
  back: { position: 'absolute', top: 0, left: 0, width: 44, height: 44, justifyContent: 'center' },
  section: { gap: 12 },
  heading: { ...typography.sectionTitle, fontSize: 17 },
  body: { ...typography.body, color: colors.secondary, lineHeight: 19, paddingLeft: 7 },
});
