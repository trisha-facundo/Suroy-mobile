import { Image, type ImageSource } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { MotionPressable } from '@/components/MotionPressable';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { suroyVisuals } from '@/constants/suroy-visuals';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';

import { useAuth } from '@/hooks/use-auth';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useTrips, type Trip } from '@/hooks/trip-context';
import { formatTripDate } from '@/data/trips';

export default withScreenTransition(TripsScreen, 0);

function TripsScreen() {
  const { session, requireSession } = useAuth();
  const { trips } = useTrips();
  const { catalog: { destinations } } = useDestinationCatalog();
  const destinationsById = useMemo(
    () => new Map(destinations.map((destination) => [destination.id, destination])),
    [destinations],
  );
  const activeTrips = trips.filter(({ completedAt }) => !completedAt);
  const completedTrips = trips.filter(({ completedAt }) => completedAt)
    .sort((first, second) => (second.completedAt ?? '').localeCompare(first.completedAt ?? ''));
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <MainScreenBackground />
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Trips</Text>
            <MotionPressable onPress={() => requireSession(() => router.push('/new-trip'))} accessibilityRole="button" style={StyleSheet.flatten([SuroyPrimaryButton.container, suroyVisuals.button])}>
              <Text style={SuroyPrimaryButton.label}>+ New Trip</Text>
            </MotionPressable>
          </View>
          <Text style={[styles.mutedBody, suroyVisuals.title]}>Plan your next adventure!</Text>
        </View>
        <View style={styles.tripList}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Your trips</Text>
          {session && activeTrips.map((trip, index) => {
            const [firstDestinationId] = trip.destinationIds;
            return <TripCard key={trip.id} trip={trip} position={index + 1} image={destinationsById.get(firstDestinationId)?.image} />;
          })}
        </View>
        {session && completedTrips.length > 0 && (
          <View style={styles.tripList}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Completed trips</Text>
            {completedTrips.map((trip, index) => (
              <TripCard key={trip.id} trip={trip} position={index + 1} image={destinationsById.get(trip.destinationIds[0])?.image} />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TripCard({ trip, position, image }: {
  trip: Trip;
  position: number;
  image?: ImageSource | number;
}) {
  const { requireSession } = useAuth();
  const placeCount = trip.destinationIds.length;
  const date = formatTripDate(trip.date, 'long');
  const places = `${placeCount} ${placeCount === 1 ? 'Place' : 'Places'}`;
  const visitSummary = `${trip.visitedDestinationIds.length} of ${placeCount} visited`;
  const summary = trip.completedAt || trip.visitedDestinationIds.length ? visitSummary : places;

  return (
    <MotionPressable
      onPress={() => requireSession(() => router.push({ pathname: '/edit-trip/[id]', params: { id: trip.id } }))}
      accessibilityRole="button"
      accessibilityLabel={`${trip.completedAt ? 'View completed trip' : 'Edit'} ${trip.name}, ${date}, ${summary}`}
      style={[styles.card, suroyVisuals.container]}
    >
      <View style={styles.thumbnail}>
        <SymbolView
          name={{ ios: 'suitcase', android: 'luggage', web: 'luggage' }}
          size={24}
          tintColor={colors.secondary}
          accessible={false}
        />
        {image && <Image source={image} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />}
        <View style={styles.tripNumber}>
          <Text style={styles.tripNumberText}>{String(position).padStart(2, '0')}</Text>
        </View>
      </View>
      <View style={styles.tripDetails}>
        <Text numberOfLines={2} style={styles.tripName}>{trip.name}</Text>
        <Text numberOfLines={2} style={styles.tripMeta}>{date} | {summary}</Text>
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={22}
        tintColor="#171C35"
        accessible={false}
      />
    </MotionPressable>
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
  card: {
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  thumbnail: {
    width: 77,
    height: 67,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripNumber: {
    position: 'absolute',
    top: 4,
    left: 4,
    minWidth: 30,
    minHeight: 30,
    paddingHorizontal: 6,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 250, 240, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripNumberText: { ...typography.cardTitle, color: '#9E3819' },
  tripDetails: { flex: 1, minWidth: 0, gap: 6 },
  tripName: { ...typography.cardTitle, fontFamily: 'Montserrat-Bold', fontSize: 16 },
  tripMeta: { ...typography.body, color: colors.secondary },
});

