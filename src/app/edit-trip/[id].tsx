import { Image } from 'expo-image';
import { Link, router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { ContentTransition } from '@/components/ContentTransition';
import { DeleteTripConfirmationModal } from '@/components/DeleteTripConfirmationModal';
import { MotionPressable } from '@/components/MotionPressable';
import ExpoDatePicker from '@expo/ui/community/datetime-picker';
import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyPrimaryButton, SuroyType as type } from '@/constants/theme';
import { formatEntranceFee, type Destination } from '@/data/destinations';
import { budgetInputError, parsePesoAmount, estimateTripBudget, formatTripBudget, formatTripDate, hasMissingFares, localCalendarDate, nearestDestinationFirst, parseTravelDate, startOfToday } from '@/data/trips';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useTripLocation } from '@/hooks/use-trip-location';
import { useTrips, type Trip } from '@/hooks/use-trips';

const actionButtonHeight = 44;

export default withScreenTransition(EditTripScreen);

function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { trips, loading, updateTrip, removeTrip } = useTrips();
  const [tripToDelete, setTripToDelete] = useState<Trip | null>(null);
  const trip = trips.find((item) => item.id === id);

  async function confirmTripDeletion() {
    if (!tripToDelete) return;
    await removeTrip(tripToDelete.id);
    if (navigation.isFocused()) router.dismissTo('/(tabs)/trips');
  }

  return (
    <>
      {trip ? (
        <EditTripForm key={trip.id} trip={trip} onSave={updateTrip} onDelete={() => setTripToDelete(trip)} />
      ) : (
        <View style={styles.screen}>{!loading && !tripToDelete && <Text style={type.sectionTitle}>Trip unavailable</Text>}</View>
      )}
      <DeleteTripConfirmationModal
        visible={tripToDelete !== null}
        tripName={tripToDelete?.name ?? ''}
        onCancel={() => setTripToDelete(null)}
        onConfirm={confirmTripDeletion}
      />
    </>
  );
}

function EditTripForm({ trip, onSave, onDelete }: {
  trip: Trip;
  onSave: (trip: Trip) => Promise<void>;
  onDelete: () => void;
}) {
  const { catalog: { destinations } } = useDestinationCatalog();
  const { budgetPreference } = useTrips();
  const [name, setName] = useState(trip.name);
  const [date, setDate] = useState(trip.date);
  const parsedDate = parseTravelDate(date);
  const today = startOfToday();
  const dateError = !parsedDate ? 'Enter a valid date in YYYY-MM-DD format.'
    : date !== trip.date && parsedDate < today ? 'Choose today or a future date.' : '';
  const [budgetOverride, setBudgetOverride] = useState<string | null>();
  const [selectedIds, setSelectedIds] = useState(trip.destinationIds);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(new Date());
  const saving = useRef(false);
  const focused = useRef(false);
  const search = query.trim().toLowerCase();
  const destinationsById = useMemo(() => new Map(destinations.map((place) => [place.id, place])), [destinations]);
  const canOrderStops = selectedIds.length > 1 && selectedIds.some((id) => {
    const destination = destinationsById.get(id);
    return destination?.coordinates || destination?.drivingAccess;
  });
  const location = useTripLocation(canOrderStops);
  const orderedIds = nearestDestinationFirst(selectedIds, destinationsById, location);
  const selectedPlaces = orderedIds.flatMap((id) => {
    const place = destinationsById.get(id);
    return place ? [place] : [];
  });
  const people = budgetPreference?.people ?? 1;
  const estimate = estimateTripBudget(selectedPlaces, people);
  // A null override follows the estimate, while an empty string clears the saved amount.
  const storedBudget = budgetOverride === null ? estimate.total : trip.budget ?? estimate.total;
  const budget = budgetOverride ?? String(storedBudget ?? '');
  const savedBudget = parsePesoAmount(budget);
  const invalidBudget = budget.trim() !== '' && savedBudget === null;
  const tripName = name.trim();
  const placeCount = selectedIds.length;
  const canSave = !!tripName && placeCount > 0 && !dateError && !invalidBudget;
  const availablePlaces = useMemo(() => destinations.filter((place) =>
    !selectedIds.includes(place.id) && (place.name.toLowerCase().includes(search) || place.location.toLowerCase().includes(search))
  ), [destinations, search, selectedIds]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  const closePicker = useCallback(() => {
    setAdding(false);
    setQuery('');
  }, []);

  useFocusEffect(useCallback(() => {
    if (!adding || Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closePicker();
      return true;
    });
    return () => subscription.remove();
  }, [adding, closePicker]));

  async function save() {
    if (saving.current || !canSave || (date !== trip.date && parsedDate && parsedDate < startOfToday())) return;
    saving.current = true;
    try {
      await onSave({ ...trip, name: tripName, date, budget: savedBudget, destinationIds: selectedIds });
      if (focused.current) router.back();
    } catch {
      if (focused.current) Alert.alert('Could not save changes. Please try again.');
    } finally {
      saving.current = false;
    }
  }

  function changeDate(value: Date) {
    setDate(localCalendarDate(value));
    setPickerOpen(false);
  }

  function togglePlace(placeId: string) {
    setSelectedIds((ids) => ids.includes(placeId) ? ids.filter((id) => id !== placeId) : [...ids, placeId]);
  }

  return (
    <View style={styles.screen}>
      <Image pointerEvents="none" accessible={false} source={require('@/assets/images/create-trip-background.svg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.column}>
            <ScrollView
              style={styles.fill}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled">
              <View style={styles.header}>
                <MotionPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={adding ? closePicker : () => router.back()} style={styles.back}>
                  <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} size={25} tintColor={colors.orange} accessible={false} />
                </MotionPressable>
                <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Edit Trips</Text>
                {!adding && (
                  <MotionPressable accessibilityRole="button" onPress={onDelete} style={styles.deleteTrip}>
                    <Text style={styles.deleteTripLabel}>Delete trip</Text>
                  </MotionPressable>
                )}
              </View>
              <Field label="Trip name">
                <TextInput accessibilityLabel="Trip name" value={name} onChangeText={setName} style={styles.input} />
                {!tripName && <Text accessibilityRole="alert" style={type.label}>Enter a trip name.</Text>}
              </Field>
              <Field label="When are you going?">
                <MotionPressable style={[styles.input, styles.date]} onPress={() => { Keyboard.dismiss(); setDraftDate(parsedDate && parsedDate >= today ? parsedDate : today); setPickerOpen(true); }}>
                  <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={20} tintColor={colors.secondary} />
                  <Text style={type.body}>{Platform.OS === 'web' ? date : formatTripDate(date)}</Text>
                </MotionPressable>
                {pickerOpen && Platform.OS !== 'web' && <ExpoDatePicker value={draftDate} minimumDate={today} mode="date" presentation="dialog" onValueChange={(_, value) => changeDate(value)} onDismiss={() => setPickerOpen(false)} />}
                {pickerOpen && Platform.OS === 'web' && (
                  <ContentTransition>
                    <TextInput accessibilityLabel="Date" value={date} placeholder="YYYY-MM-DD" style={styles.input} onChangeText={setDate} />
                  </ContentTransition>
                )}
                {dateError !== '' && <Text accessibilityRole="alert" style={type.label}>{dateError}</Text>}
              </Field>
              <Field label="Budget">
                <View style={[styles.input, styles.date]}>
                  <Text>₱</Text>
                  <TextInput
                    accessibilityLabel="Budget"
                    placeholder="Not set"
                    value={budget}
                    onChangeText={setBudgetOverride}
                    inputMode="decimal"
                    style={styles.budgetInput}
                  />
                </View>
                {invalidBudget && <Text accessibilityRole="alert" style={type.label}>{budgetInputError}</Text>}
                {estimate.total !== null && (
                  <>
                    <Text style={type.label}>
                      {`Estimated for ${people} ${people === 1 ? 'traveler' : 'travelers'} · ${formatTripBudget(estimate.total)}`}
                    </Text>
                    {(estimate.hasMissingCosts || selectedPlaces.length !== selectedIds.length) && (
                      <Text style={type.label}>{hasMissingFares(selectedPlaces) ? 'Missing fares are excluded from this estimate.' : 'The estimate includes known entrance fees and fares only.'}</Text>
                    )}
                    {savedBudget !== estimate.total && (
                      <MotionPressable accessibilityRole="button" style={styles.useEstimate}
                        onPress={() => setBudgetOverride(null)}>
                        <Text style={styles.orange}>Use estimate</Text>
                      </MotionPressable>
                    )}
                  </>
                )}
              </Field>
              <Text style={styles.heading}>Destinations</Text>
              {placeCount === 0 ? (
                <Text accessibilityRole="alert" style={styles.subtitle}>Add at least one destination.</Text>
              ) : (
                <Text style={styles.subtitle}>Tap a destination for details and directions.</Text>
              )}
              <View style={styles.list}>{selectedPlaces.map((place) => <DestinationCard key={place.id} place={place} action="remove" onPress={() => togglePlace(place.id)} />)}</View>
              {!adding ? (
                <MotionPressable style={styles.outline} onPress={() => setAdding(true)}><Text style={styles.orange}>+ Add Destination</Text></MotionPressable>
              ) : <ContentTransition style={styles.destinationPicker}>
                <Text style={styles.heading}>Choose your places</Text>
                <TextInput accessibilityLabel="Search places" placeholder="Search places..." placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery} style={styles.input} />
                <Text style={styles.count}>{placeCount} {placeCount === 1 ? 'place' : 'places'} selected</Text>
                {availablePlaces.length === 0 && (
                  <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
                    {search ? 'No matching places.' : 'No more places available.'}
                  </Text>
                )}
                <View style={styles.list}>{availablePlaces.map((place) => <DestinationCard key={place.id} place={place} action="add" onPress={() => togglePlace(place.id)} />)}</View>
              </ContentTransition>}
              <View style={styles.actions}>
                {!adding && (
                  <MotionPressable accessibilityRole="button" onPress={() => router.back()} style={styles.cancel}>
                    <Text style={styles.cancelText}>Cancel</Text>
                  </MotionPressable>
                )}
                <MotionPressable
                  accessibilityRole="button"
                  disabled={!canSave}
                  onPress={save}
                  style={[SuroyPrimaryButton.container, styles.save, adding && styles.saveExpanded]}>
                  <Text style={SuroyPrimaryButton.label}>Save Changes</Text>
                </MotionPressable>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>{children}</View>;
}

function DestinationCard({ place, action, onPress }: { place: Destination; action: 'remove' | 'add'; onPress: () => void }) {
  const selected = action === 'remove';
  const summary = (
    <>
      <Image source={place.image} contentFit="cover" style={styles.photo} />
      <View style={styles.details}>
        <Text style={type.cardTitle}>{place.name}</Text>
        <View style={styles.location}>
          <SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }}
            size={13} tintColor={colors.secondary} accessible={false} />
          <Text numberOfLines={1} style={type.caption}>{place.location}</Text>
        </View>
        <Text style={styles.fee}>{formatEntranceFee(place.tripEntranceFee)}</Text>
      </View>
    </>
  );

  return (
    <View style={[styles.card, suroyVisuals.container]}>
      {selected ? (
        <Link href={{ pathname: '/destination/[id]', params: { id: place.id } }} push asChild>
          <Pressable accessibilityLabel={`Open ${place.name} details`} style={styles.destinationSummary}>
            {summary}
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={16} tintColor={colors.secondary} accessible={false} />
          </Pressable>
        </Link>
      ) : (
        <View style={styles.destinationSummary}>{summary}</View>
      )}
      <MotionPressable accessibilityRole="button" accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${place.name}`}
        onPress={onPress} style={selected ? styles.remove : styles.add}>
        {selected ? (
          <SymbolView name={{ ios: 'trash', android: 'delete_outline', web: 'delete_outline' }}
            size={18} tintColor="#B44343" accessible={false} />
        ) : <Text style={styles.orange}>+ Add</Text>}
      </MotionPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, fill: { flex: 1 },
  column: {
    flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter,
  },
  content: { paddingTop: layout.topPadding, paddingBottom: 12, gap: 12 },
  header: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 12 },
  back: { width: 44, height: 44, justifyContent: 'center' },
  title: { ...type.pageTitle, fontSize: 20, flex: 1, minWidth: 0 },
  deleteTrip: { minHeight: 44, justifyContent: 'center', paddingLeft: 8 },
  deleteTripLabel: { ...type.action, color: '#AE2F2B' },
  field: { gap: 7 }, label: { ...type.cardTitle, fontSize: 15 },
  destinationPicker: { gap: 12 },
  input: { width: '100%', minHeight: 46, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: '#B9BDB8', borderRadius: 12, backgroundColor: 'transparent', ...type.body },
  date: { flexDirection: 'row', alignItems: 'center', gap: 10 }, budgetInput: { flex: 1, padding: 0, ...type.body },
  useEstimate: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  heading: { ...type.sectionTitle, marginTop: 4 }, subtitle: { ...type.body, color: colors.secondary, marginTop: -7 },
  list: { gap: 10 }, card: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, backgroundColor: colors.navigation },
  destinationSummary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  photo: { width: 58, height: 58, borderRadius: 10 }, details: { flex: 1, minWidth: 0, gap: 3 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 }, fee: { ...type.caption, color: colors.olive },
  remove: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FAE9E2', alignItems: 'center', justifyContent: 'center' },
  add: { width: 80, height: 40, borderRadius: 22, borderWidth: 1, borderColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  orange: { ...type.action, color: colors.orange }, count: { ...type.caption, color: colors.orange },
  outline: { minHeight: 46, borderWidth: 1, borderColor: colors.orange, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cancel: { minHeight: actionButtonHeight, justifyContent: 'center', paddingHorizontal: 10 },
  cancelText: { ...type.action, color: colors.secondary },
  save: { minHeight: actionButtonHeight, minWidth: 150, alignItems: 'center' },
  saveExpanded: { flex: 1 },
});
