import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { formatEntranceFee, formatFare, unavailable, type Destination, type TransportationOption } from '@/data/destinations';
import { formatTripDate, type Trip } from '@/data/trips';
import { useAuth } from '@/hooks/use-auth';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useFavorites } from '@/hooks/use-favorites';
import { useTrips } from '@/hooks/use-trips';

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
      {activeTab === 'Transportation' ? (
        <TransportationDetails options={destination.transportation ?? []} />
      ) : (
        <View style={styles.infoCard}>
          {activeTab === 'Description'
            ? <Text style={styles.body}>{destination.description}</Text>
            : information.map(([label, value]) => <DetailRow key={label} label={label} value={value} />)}
        </View>
      )}
    </View>
  );
}

function TransportationDetails({ options }: { options: readonly TransportationOption[] }) {
  if (!options.length) {
    return <View style={styles.infoCard}><Text style={styles.body}>No transportation details have been added yet.</Text></View>;
  }

  return (
    <View style={styles.transportationOptions}>
      {options.map((option, index) => (
        <View key={index} style={styles.infoCard}>
          <Text accessibilityRole="header" style={typography.sectionTitle}>{option.type ?? 'Transportation option'}</Text>
          <DetailRow label="Estimated fare" value={formatFare(option)} />
          <DetailRow label="Estimated travel time" value={option.minutes === undefined ? unavailable : `${option.minutes} min`} />
          {option.boardingLocation && <DetailRow label="Boarding location" value={option.boardingLocation} />}
          {option.instructions && <DetailRow label="Instructions" value={option.instructions} />}
        </View>
      ))}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={typography.cardTitle}>{label}</Text>
      <Text style={styles.metadata}>{value}</Text>
    </View>
  );
}

function DestinationActionButtons({ destination }: { destination: Destination }) {
  const { session, requireSession } = useAuth();
  const { trips, loading, addDestination } = useTrips();
  const [pickingTrip, setPickingTrip] = useState(false);
  const [savingTripId, setSavingTripId] = useState<string>();
  const [saveError, setSaveError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const saving = useRef(false);
  const canDrive = Boolean(destination.drivingAccess || destination.coordinates);

  function addToTrip() {
    requireSession(() => {
      setSaveError('');
      setConfirmation('');
      setPickingTrip(true);
    });
  }

  function closePicker() {
    if (!saving.current) setPickingTrip(false);
  }

  function newTrip() {
    closePicker();
    router.push({ pathname: '/new-trip', params: { destinationId: destination.id } });
  }

  async function selectTrip(trip: Trip) {
    if (saving.current || trip.destinationIds.includes(destination.id)) return;
    saving.current = true;
    setSavingTripId(trip.id);
    setSaveError('');
    try {
      await addDestination(trip.id, destination.id);
      setConfirmation(`Added to ${trip.name || 'your trip'}.`);
      setPickingTrip(false);
    } catch {
      setSaveError('Couldn’t add this place. Try again.');
    } finally {
      saving.current = false;
      setSavingTripId(undefined);
    }
  }

  return (
    <View style={styles.actions}>
      <Pressable onPress={addToTrip} accessibilityRole="button" style={[SuroyPrimaryButton.container, styles.action]}>
        <Text style={styles.primaryLabel}>Add to trip</Text>
      </Pressable>
      {confirmation ? <Text accessibilityLiveRegion="polite" style={styles.body}>{confirmation}</Text> : null}
      <Pressable
        disabled={!canDrive}
        accessibilityRole="button"
        accessibilityHint={canDrive ? undefined : 'Map coordinates are unavailable for this destination.'}
        onPress={() => router.navigate({ pathname: '/map', params: { directionsTo: destination.id } })}
        style={[styles.action, styles.outline, !canDrive && styles.disabled]}>
        <Text style={styles.outlineLabel}>Get directions</Text>
      </Pressable>
      <Modal visible={pickingTrip && !!session} animationType="fade" transparent onRequestClose={closePicker}>
        <View style={styles.pickerOverlay}>
          <View accessibilityViewIsModal style={styles.picker}>
            <Text accessibilityRole="header" style={typography.sectionTitle}>Add to trip</Text>
            <Text style={typography.body}>{destination.name}</Text>
            {loading ? <ActivityIndicator accessibilityLabel="Loading trips" color={colors.orange} /> : (
              <ScrollView style={styles.tripChoices}>
                {trips.map((trip) => {
                  const added = trip.destinationIds.includes(destination.id);
                  const busy = savingTripId === trip.id;
                  const disabled = added || savingTripId !== undefined;
                  return (
                    <Pressable key={trip.id} accessibilityRole="button" disabled={disabled}
                      accessibilityState={{ busy, disabled }} style={styles.tripChoice}
                      onPress={() => { void selectTrip(trip); }}>
                      <Text style={typography.cardTitle}>{trip.name || 'Untitled trip'}</Text>
                      <Text style={styles.metadata}>{busy ? 'Adding…' : added ? 'Already added' : formatTripDate(trip.date)}</Text>
                    </Pressable>
                  );
                })}
                {!trips.length && <Text style={typography.body}>You don’t have any trips yet.</Text>}
              </ScrollView>
            )}
            {saveError ? <Text accessibilityRole="alert" style={styles.body}>{saveError}</Text> : null}
            <Pressable accessibilityRole="button" disabled={savingTripId !== undefined}
              onPress={newTrip} style={[SuroyPrimaryButton.container, styles.action]}>
              <Text style={styles.primaryLabel}>Create a new trip</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={savingTripId !== undefined}
              onPress={closePicker} style={styles.action}>
              <Text style={typography.action}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
  transportationOptions: { gap: 12 },
  infoRow: { gap: 4 },
  actions: { gap: 10, marginTop: 13 },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: layout.cardRadius, padding: 8 },
  primaryLabel: { ...SuroyPrimaryButton.label, fontSize: 14, textAlign: 'center' },
  outline: { borderWidth: 1.5, borderColor: colors.orange },
  disabled: { opacity: 0.55 },
  outlineLabel: { ...typography.action, fontSize: 14, color: colors.orange, textAlign: 'center' },
  missing: { padding: layout.gutter, gap: 16, alignItems: 'flex-start' },
  pickerOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: '#0006' },
  picker: { width: '100%', maxWidth: 440, maxHeight: '85%', padding: 20, gap: 10, borderRadius: 20, backgroundColor: colors.card },
  tripChoices: { flexGrow: 0 },
  tripChoice: { minHeight: 48, justifyContent: 'center', gap: 4, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.subtle },
});
