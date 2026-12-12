import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useState } from 'react';
import { DeleteTripConfirmationModal } from '@/components/DeleteTripConfirmationModal';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { suroyVisuals } from '@/constants/suroy-visuals';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';

import { useAuth } from '@/hooks/use-auth';
import { useTrips, type Trip } from '@/hooks/use-trips';
import { formatTripDate } from '@/data/trips';

const peach = '#F9EFE7';

export default function TripsScreen() {
  const { session, requireSession } = useAuth();
  const { trips, removeTrip } = useTrips();
  const [tripToDelete, setTripToDelete] = useState<Trip | null>(null);

  async function confirmTripDeletion() {
    if (!tripToDelete) return;
    await removeTrip(tripToDelete.id);
  }
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <MainScreenBackground />
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Trips</Text>
            <Pressable onPress={() => requireSession(() => router.push('/new-trip'))} accessibilityRole="button" style={StyleSheet.flatten([SuroyPrimaryButton.container, suroyVisuals.button])}>
              <Text style={SuroyPrimaryButton.label}>+ New Trip</Text>
            </Pressable>
          </View>
          <Text style={[styles.mutedBody, suroyVisuals.title]}>Plan your next adventure!</Text>
        </View>
        <View style={styles.tripList}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Your trips</Text>
          {session && trips.map((trip, index) => <TripCard key={trip.id} trip={trip}
            number={String(index + 1).padStart(2, '0')} onDelete={setTripToDelete} />)}
        </View>
      </ScrollView>
      <DeleteTripConfirmationModal
        visible={tripToDelete !== null}
        tripName={tripToDelete?.name ?? ''}
        onCancel={() => setTripToDelete(null)}
        onConfirm={confirmTripDeletion}
      />
    </SafeAreaView>
  );
}

function TripCard({ trip, number, onDelete }: {
  trip: Trip;
  number: string;
  onDelete: (trip: Trip) => void;
}) {
  const { requireSession } = useAuth();

  function openAction(action: 'Edit' | 'Delete') {
    requireSession(() => {
      if (action === 'Edit') router.push(('/edit-trip/' + trip.id) as Href);
      else onDelete(trip);
    });
  }

  return (
    <View style={[styles.card, suroyVisuals.container]}>
      <View style={styles.tripSummary}>
        <View style={styles.numberBadge}>
          <Text style={styles.numberText}>{number}</Text>
        </View>
        <View style={styles.tripDetails}>
          <Text style={styles.tripName}>{trip.name}</Text>
          <Text style={styles.mutedBody}>{Platform.OS === 'web' ? trip.date : formatTripDate(trip.date)} | {trip.destinationIds.length} Places</Text>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.actions}>
        <Pressable onPress={() => openAction('Edit')} accessibilityRole="button" style={[styles.action, suroyVisuals.button, styles.edit]}>
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
        <Pressable onPress={() => openAction('Delete')} accessibilityRole="button" style={[styles.action, suroyVisuals.button, styles.delete]}>
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.gutter,
    paddingTop: layout.topPadding,
    paddingBottom: 28,
    gap: 28,
  },
  header: { gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { ...typography.pageTitle, flexShrink: 1 },
  mutedBody: { ...typography.body, color: colors.secondary },
  tripList: { gap: 10 },
  sectionTitle: { ...typography.cardTitle, marginBottom: 4 },
  card: { backgroundColor: colors.card, borderRadius: layout.cardRadius, padding: 16, gap: 14 },
  tripSummary: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  numberBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: { ...typography.cardTitle, color: '#AC4322' },
  tripDetails: { flex: 1, gap: 7 },
  tripName: typography.cardTitle,
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#EBE3DC' },
  actions: { flexDirection: 'row', gap: 12 },
  action: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: layout.cardRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  edit: { backgroundColor: peach },
  delete: { backgroundColor: '#FDF1F1' },
  editText: { ...typography.action, color: '#AC4322' },
  deleteText: { ...typography.action, color: '#AE2F2B' },
});

