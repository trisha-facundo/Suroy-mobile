import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { formatEntranceFee, formatFare, unavailable, type Destination } from '@/data/destinations';
import { useAuth } from '@/hooks/use-auth';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useFavorites } from '@/hooks/use-favorites';

const tabs = ['Description', 'Information', 'Transportation'] as const;

export default function DestinationDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { catalog: { destinations }, status } = useDestinationCatalog();
  const destination = destinations.find((place) => place.id === id);

  if (!destination) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.missing}>
          {status === 'loading' ? <ActivityIndicator color={colors.orange} /> : (
            <Text accessibilityRole="header" style={typography.sectionTitle}>Destination unavailable</Text>
          )}
          <Pressable accessibilityRole="button" onPress={goBack} style={SuroyPrimaryButton.container}>
            <Text style={SuroyPrimaryButton.label}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return <DestinationDetails key={destination.id} destination={destination} />;
}

function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

function DestinationDetails({ destination }: { destination: Destination }) {
  const [viewportHeight, setViewportHeight] = useState(800);
  const { bottom } = useSafeAreaInsets();
  const heroHeight = Math.min(460, Math.max(200, viewportHeight * 0.4));

  return (
    <View style={styles.screen} onLayout={({ nativeEvent }) => setViewportHeight(nativeEvent.layout.height)}>
      <StatusBar style="dark" />
      <ScrollView contentInsetAdjustmentBehavior="never">
        <DestinationHero destination={destination} height={heroHeight} />
        <SafeAreaView edges={['left', 'right']} style={styles.screen}>
          <View style={[styles.content, { paddingBottom: bottom + 28 }]}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>{destination.name}</Text>
              <Text style={styles.metadata}>{destination.category} | {destination.location}</Text>
            </View>
            <DestinationInfoTabs destination={destination} />
            <DestinationActionButtons destination={destination} />
          </View>
        </SafeAreaView>
      </ScrollView>
    </View>
  );
}

function DestinationHero({ destination, height }: { destination: Destination; height: number }) {
  const { favoriteIds, toggleFavorite } = useFavorites();
  const favorite = favoriteIds.includes(destination.id);

  return (
    <View style={[styles.hero, { height }]}>
      <Image source={destination.image} contentFit="cover" style={StyleSheet.absoluteFill} />
      <Image source={require('@/assets/images/destination-fade.svg')} contentFit="fill" style={styles.fade} />
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.heroSafeArea}>
        <View style={styles.heroActions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.iconButton}>
            <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
              size={25} tintColor={colors.orange} accessible={false} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? 'Remove favorite' : 'Add favorite'}
            accessibilityState={{ selected: favorite }}
            onPress={() => toggleFavorite(destination.id)}
            style={[styles.iconButton, styles.favorite, favorite && styles.favoriteSelected]}>
            <SymbolView
              name={{ ios: favorite ? 'heart.fill' : 'heart', android: 'favorite', web: 'favorite' }}
              size={22} tintColor={favorite ? colors.card : colors.orange} accessible={false}
            />
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function DestinationInfoTabs({ destination }: { destination: Destination }) {
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('Description');
  const information = [
    ['Entrance fee', formatEntranceFee(destination.entranceFee)],
    ['Opening hours', destination.operatingHours ?? unavailable],
    ['Activities', destination.activity ?? unavailable],
    ['Facilities', destination.facilities ?? unavailable],
    ['Contact information', destination.contactInformation ?? unavailable],
  ];
  const routes = destination.transportation ?? [];
  const transportation = [
    ['Available transportation', routes.map(({ type }) => type ?? unavailable).join('\n') || unavailable],
    ['Estimated fare', routes.map(formatFare).join('\n') || unavailable],
    ['Estimated travel time', routes.map(({ minutes }) => minutes === undefined ? unavailable : `${minutes} min`).join('\n') || unavailable],
    ['Boarding location', routes.map(({ boardingLocation }) => boardingLocation ?? unavailable).join('\n') || unavailable],
  ];
  const detailRows = activeTab === 'Information' ? information : transportation;


  return (
    <View>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {tabs.map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            aria-selected={tab === activeTab}
            onPress={() => setActiveTab(tab)}
            style={styles.tab}>
            <Text style={[styles.tabText, tab === activeTab && styles.activeTab]}>{tab}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.infoCard}>
        {activeTab === 'Description' ? (
          <Text style={styles.body}>{destination.description}</Text>
        ) : (
          detailRows.map(([label, value]) => (
            <View key={label} style={styles.infoRow}>
              <Text style={typography.cardTitle}>{label}</Text>
              <Text style={styles.metadata}>{value}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function DestinationActionButtons({ destination }: { destination: Destination }) {
  const { requireSession } = useAuth();
  const canDrive = Boolean(destination.drivingAccess || destination.coordinates);

  function addToTrip() {
    requireSession(() => {
      Alert.alert('Add to trip', `Saved trip selection for ${destination.name} is unavailable in this build.`);
    });
  }
  return (
    <View style={styles.actions}>
      <Pressable onPress={addToTrip} accessibilityRole="button" style={[SuroyPrimaryButton.container, styles.action]}>
        <Text style={styles.primaryLabel}>Add to trip</Text>
      </Pressable>
      <Pressable
        disabled={!canDrive}
        accessibilityRole="button"
        accessibilityHint={canDrive ? undefined : 'Map coordinates are unavailable for this destination.'}
        onPress={() => router.navigate({ pathname: '/map', params: { directionsTo: destination.id } })}
        style={[styles.action, styles.outline, !canDrive && styles.disabled]}>
        <Text style={styles.outlineLabel}>Get directions</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hero: { overflow: 'hidden', backgroundColor: colors.background },
  fade: { position: 'absolute', bottom: 0, width: '100%', height: '44%' },
  heroSafeArea: { alignSelf: 'stretch' },
  heroActions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 17, paddingTop: 12 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  favorite: { borderRadius: 22, backgroundColor: colors.background },
  favoriteSelected: { backgroundColor: colors.orange },
  content: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.gutter,
    paddingTop: 20,
    gap: 27,
  },
  heading: { gap: 15 },
  title: { ...typography.pageTitle, maxWidth: '78%' },
  metadata: { ...typography.label },
  tabs: { flexDirection: 'row', gap: 4 },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, minHeight: 44 },
  tabText: { ...typography.label, textAlign: 'center' },
  activeTab: { color: colors.orange },
  infoCard: {
    backgroundColor: colors.card,
    borderRadius: layout.cardRadius,
    paddingHorizontal: 17,
    paddingVertical: 18,
    minHeight: 128,
    justifyContent: 'center',
    gap: 12,
  },
  body: { ...typography.body, lineHeight: 20 },
  infoRow: { gap: 4 },
  actions: { gap: 10, marginTop: 13 },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: layout.cardRadius, padding: 8 },
  primaryLabel: { ...SuroyPrimaryButton.label, fontSize: 14, textAlign: 'center' },
  outline: { borderWidth: 1.5, borderColor: colors.orange },
  disabled: { opacity: 0.55 },
  outlineLabel: { ...typography.action, fontSize: 14, color: colors.orange, textAlign: 'center' },
  missing: { padding: layout.gutter, gap: 16, alignItems: 'flex-start' },
});
