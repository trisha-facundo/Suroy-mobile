import { Image } from 'expo-image';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Swipeable, { SwipeDirection, type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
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
import { formatEntranceFee, type Coordinates, type Destination } from '@/data/destinations';
import { budgetInputError, parsePesoAmount, estimateTripBudget, formatTripBudget, formatTripDate, hasMissingFares, localCalendarDate, parseTravelDate, startOfToday, type TripProgressAction } from '@/data/trips';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useMapLocation } from '@/hooks/use-map-location';
import { useTrips, type Trip } from '@/hooks/trip-context';

const actionButtonHeight = 44;

function leaveTrip() {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/trips');
}

export default withScreenTransition(EditTripScreen);

function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const { trips, loading, updateTrip, removeTrip, setTripProgress } = useTrips();
  const [tripToDelete, setTripToDelete] = useState<Trip | null>(null);
  const trip = trips.find((item) => item.id === id);

  async function confirmTripDeletion() {
    if (!tripToDelete) return;
    await removeTrip(tripToDelete.id);
    if (navigation.isFocused()) router.dismissTo('/(tabs)/trips');
  }

  return (
    <>
      {!trip ? (
        <View style={styles.screen}>{!loading && !tripToDelete && <Text style={type.sectionTitle}>Trip unavailable</Text>}</View>
      ) : trip.completedAt ? (
        <CompletedTrip trip={trip} onReopen={() => setTripProgress(trip.id, { type: 'reopen' })} onDelete={() => setTripToDelete(trip)} />
      ) : (
        <EditTripForm key={trip.id} trip={trip} onSave={updateTrip} onDelete={() => setTripToDelete(trip)}
          onProgress={(action) => setTripProgress(trip.id, action)} />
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

function EditTripForm({ trip, onSave, onDelete, onProgress }: {
  trip: Trip;
  onSave: (trip: Trip) => Promise<void>;
  onDelete: () => void;
  onProgress: (action: TripProgressAction) => Promise<void>;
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
  const {
    tracking, canImproveAccuracy,
    start: startLocation, stop: stopLocation,
  } = useMapLocation();
  const [updatingProgress, setUpdatingProgress] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [adding, setAdding] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<Destination | null>(null);
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(new Date());
  const saving = useRef(false);
  const focused = useRef(false);
  const search = query.trim().toLowerCase();
  const destinationsById = useMemo(() => new Map(destinations.map((place) => [place.id, place])), [destinations]);
  const selectedPlaces = selectedIds.flatMap((id) => {
    const place = destinationsById.get(id);
    return place ? [place] : [];
  });
  const visited = new Set(trip.visitedDestinationIds);
  const remainingPlaces = selectedPlaces.filter((place) => !visited.has(place.id));
  const sortDisabled = tracking || remainingPlaces.length < 2;
  const visitedPlaces = selectedPlaces.filter((place) => visited.has(place.id));
  const visitedCount = selectedIds.filter((id) => visited.has(id)).length;
  const people = budgetPreference?.people ?? 1;
  const estimate = estimateTripBudget(selectedPlaces, people);
  // A null override follows the estimate, while an empty string clears the saved amount.
  const storedBudget = budgetOverride === null ? estimate.total : trip.budget ?? estimate.total;
  const budget = budgetOverride ?? String(storedBudget ?? '');
  const savedBudget = parsePesoAmount(budget);
  const invalidBudget = budget.trim() !== '' && savedBudget === null;
  const tripName = name.trim();
  const placeCount = selectedIds.length;
  const canSave = !!tripName && placeCount > 0 && !dateError && !invalidBudget && !tracking && !updatingProgress;
  const planEdited = tripName !== trip.name || date !== trip.date || invalidBudget
    || (budgetOverride !== undefined && savedBudget !== trip.budget)
    || placeCount !== trip.destinationIds.length || selectedIds.some((id, index) => id !== trip.destinationIds[index]);
  const availablePlaces = useMemo(() => destinations.filter((place) =>
    !selectedIds.includes(place.id) && (place.name.toLowerCase().includes(search) || place.location.toLowerCase().includes(search))
  ), [destinations, search, selectedIds]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => {
      focused.current = false;
      stopLocation();
    };
  }, [stopLocation]));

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

  function cancelChanges() {
    if (saving.current && !updatingProgress) return;
    stopLocation();
    setName(trip.name);
    setDate(trip.date);
    setBudgetOverride(undefined);
    setSelectedIds(trip.destinationIds);
    setConfirmFinish(false);
    setPickerOpen(false);
    closePicker();
  }

  async function save() {
    if (saving.current || !canSave || (date !== trip.date && parsedDate && parsedDate < startOfToday())) return;
    saving.current = true;
    try {
      await onSave({ ...trip, name: tripName, date, budget: savedBudget, destinationIds: selectedIds });
      if (focused.current) closePicker();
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

  function sortStops() {
    if (tracking || remainingPlaces.length < 2 || saving.current) return;
    if (!remainingPlaces.some((place) => place.coordinates || place.drivingAccess?.coordinates)) {
      Alert.alert('Unable to sort stops', 'Your destinations need map locations before they can be sorted.');
      return;
    }

    void startLocation(undefined, canImproveAccuracy, (result) => {
      if (!focused.current) return;
      if ('error' in result) {
        Alert.alert('Unable to sort stops', result.error);
        return;
      }

      const { coordinates } = result.position;
      setSelectedIds((ids) => {
        const sorted = sortDestinationsByDistance(ids.filter((id) => !visited.has(id)), destinationsById, coordinates);
        let next = 0;
        return ids.map((id) => visited.has(id) ? id : sorted[next++]);
      });
    });
  }

  function togglePlace(placeId: string) {
    setSelectedIds((ids) => ids.includes(placeId) ? ids.filter((id) => id !== placeId) : [...ids, placeId]);
  }


  async function updateProgress(action: TripProgressAction) {
    if (saving.current || tracking || (action.type === 'finish' && planEdited)) return;
    saving.current = true;
    setUpdatingProgress(true);
    try {
      await onProgress(action);
    } catch {
      if (focused.current) Alert.alert('Could not save your trip progress. Please try again.');
    } finally {
      saving.current = false;
      setUpdatingProgress(false);
    }
  }

  return (
    <GestureHandlerRootView style={styles.screen}>
      <Image pointerEvents="none" accessible={false} source={require('@/assets/images/create-trip-background.svg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.column}>
            <View style={styles.editHeader}>
              <View style={styles.header}>
                <MotionPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={adding ? closePicker : leaveTrip} style={styles.back}>
                  <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} size={25} tintColor={colors.orange} accessible={false} />
                </MotionPressable>
                <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Edit Trips</Text>
                {!adding && (
                  <MotionPressable accessibilityRole="button" onPress={onDelete} style={styles.deleteTrip}>
                    <Text style={styles.deleteTripLabel}>Delete trip</Text>
                  </MotionPressable>
                )}
              </View>
            </View>
            <View style={styles.fill}>
              <ScrollView
                style={styles.fill}
                contentContainerStyle={styles.editContent}
                keyboardShouldPersistTaps="handled">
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
                <View style={styles.progressRow}>
                  {placeCount === 0 ? (
                    <Text accessibilityRole="alert" style={styles.stopCount}>Add at least one destination.</Text>
                  ) : (
                    <Text accessibilityLiveRegion="polite" style={styles.stopCount}>{visitedCount} of {placeCount} stops visited</Text>
                  )}
                  <MotionPressable
                    accessibilityRole="button"
                    accessibilityHint="Orders destinations by distance from your current location"
                    accessibilityState={{ busy: tracking, disabled: sortDisabled }}
                    disabled={sortDisabled}
                    onPress={sortStops}
                    hitSlop={6}
                    style={styles.compactStopButton}>
                    <Text style={styles.compactStopLabel}>{tracking ? 'Finding your location…' : 'Sort by distance'}</Text>
                  </MotionPressable>
                </View>
                <View style={styles.list}>
                  {remainingPlaces.map((place) => (
                    <DestinationCard
                      key={place.id}
                      place={place}
                      action="remove"
                      onPress={() => setPendingRemoval(place)}
                      visitDisabled={updatingProgress || tracking}
                      onVisitPress={trip.destinationIds.includes(place.id)
                        ? () => { void updateProgress({ type: 'visit', destinationId: place.id }); }
                        : undefined}
                    />
                  ))}
                </View>
                {visitedPlaces.length > 0 && (
                  <View style={styles.list}>
                    {visitedPlaces.map((place) => (
                      <DestinationCard
                        key={place.id}
                        place={place}
                        action="remove"
                        onPress={() => setPendingRemoval(place)}
                        visited
                        visitDisabled={updatingProgress || tracking}
                        onVisitPress={() => { void updateProgress({ type: 'undo', destinationId: place.id }); }}
                      />
                    ))}
                  </View>
                )}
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
                {!adding && trip.destinationIds.length > 0 && (
                  confirmFinish ? (
                    <ContentTransition style={styles.list}>
                      <Text style={type.cardTitle}>Finish this trip?</Text>
                      <Text style={type.body}>
                        {planEdited ? 'Save Changes before finishing to keep your itinerary edits.'
                          : `${visitedCount} of ${placeCount} stops visited. You can reopen this trip later.`}
                      </Text>
                      <View style={styles.stopActions}>
                        <MotionPressable accessibilityRole="button" onPress={() => setConfirmFinish(false)} style={styles.stopAction}>
                          <Text style={styles.cancelText}>Keep travelling</Text>
                        </MotionPressable>
                        <MotionPressable accessibilityRole="button" disabled={planEdited || updatingProgress || tracking}
                          onPress={() => { void updateProgress({ type: 'finish' }); }} style={[styles.outline, styles.sortButton]}>
                          <Text style={planEdited ? styles.cancelText : styles.orange}>Finish trip</Text>
                        </MotionPressable>
                      </View>
                    </ContentTransition>
                  ) : (
                    <MotionPressable accessibilityRole="button" onPress={() => setConfirmFinish(true)} style={styles.outline}>
                      <Text style={styles.orange}>Finish trip</Text>
                    </MotionPressable>
                  )
                )}
                {planEdited && (
                  <View style={styles.actions}>
                    <MotionPressable accessibilityRole="button" onPress={cancelChanges} style={styles.cancel}>
                      <Text style={styles.cancelText}>Cancel</Text>
                    </MotionPressable>
                    <MotionPressable
                      accessibilityRole="button"
                      disabled={!canSave}
                      onPress={save}
                      style={[SuroyPrimaryButton.container, styles.save]}>
                      <Text style={SuroyPrimaryButton.label}>Save Changes</Text>
                    </MotionPressable>
                  </View>
                )}
              </ScrollView>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {pendingRemoval && (
        <DeleteTripConfirmationModal
          visible
          tripName={tripName || trip.name}
          destinationName={pendingRemoval.name}
          onCancel={() => setPendingRemoval(null)}
          onConfirm={() => togglePlace(pendingRemoval.id)}
        />
      )}
    </GestureHandlerRootView>
  );
}

function CompletedTrip({ trip, onReopen, onDelete }: {
  trip: Trip;
  onReopen: () => Promise<void>;
  onDelete: () => void;
}) {
  const { catalog: { destinations } } = useDestinationCatalog();
  const [reopening, setReopening] = useState(false);
  const [error, setError] = useState('');
  const places = new Map(destinations.map((place) => [place.id, place]));
  const visited = new Set(trip.visitedDestinationIds);
  const visitedCount = trip.destinationIds.filter((id) => visited.has(id)).length;

  async function reopen() {
    if (reopening) return;
    setReopening(true);
    setError('');
    try {
      await onReopen();
    } catch {
      setError('Could not reopen this trip. Try again.');
    } finally {
      setReopening(false);
    }
  }

  return (
    <View style={styles.screen}>
      <Image pointerEvents="none" accessible={false} source={require('@/assets/images/create-trip-background.svg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        <ScrollView style={styles.column} contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={leaveTrip} style={styles.back}>
              <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} size={25} tintColor={colors.orange} accessible={false} />
            </MotionPressable>
            <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>{trip.name}</Text>
            <MotionPressable accessibilityRole="button" onPress={onDelete} style={styles.deleteTrip}>
              <Text style={styles.deleteTripLabel}>Delete trip</Text>
            </MotionPressable>
          </View>
          <Text style={styles.heading}>Trip complete</Text>
          <Text style={type.body}>{visitedCount} of {trip.destinationIds.length} stops visited</Text>
          <View style={styles.list}>{trip.destinationIds.map((id) => {
            const place = places.get(id);
            const status = visited.has(id) ? 'Visited' : 'Not visited';
            return place
              ? <DestinationCard key={id} place={place} status={status} />
              : <Text key={id} style={type.caption}>Destination unavailable · {status}</Text>;
          })}</View>
          {error !== '' && <Text accessibilityRole="alert" style={type.caption}>{error}</Text>}
          <MotionPressable accessibilityRole="button" accessibilityState={{ busy: reopening }} disabled={reopening}
            onPress={reopen} style={styles.outline}>
            <Text style={styles.orange}>{reopening ? 'Reopening…' : 'Reopen trip'}</Text>
          </MotionPressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

function sortDestinationsByDistance(
  destinationIds: readonly string[],
  destinations: ReadonlyMap<string, Pick<Destination, 'coordinates' | 'drivingAccess'>>,
  origin: Coordinates,
): string[] {

  const radians = Math.PI / 180;
  const [originLongitude, originLatitude] = origin;
  const originLatitudeCosine = Math.cos(originLatitude * radians);
  const stops = destinationIds.map((id) => {
    const destination = destinations.get(id);
    const coordinates = destination?.coordinates ?? destination?.drivingAccess?.coordinates;
    if (!coordinates?.every(Number.isFinite)) return { id, distance: Infinity };

    const [longitude, latitude] = coordinates;
    // The haversine term orders great-circle distances without converting them to kilometers.
    const distance = Math.sin((latitude - originLatitude) * radians / 2) ** 2
      + originLatitudeCosine * Math.cos(latitude * radians) * Math.sin((longitude - originLongitude) * radians / 2) ** 2;
    return { id, distance };
  });

  // Stable sorting keeps ties and stops without coordinates in their previous relative order.
  return stops.sort((a, b) => a.distance - b.distance).map(({ id }) => id);
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>{children}</View>;
}

function DestinationCard({ place, status, action, onPress, onVisitPress, visited = false, visitDisabled }: {
  place: Destination;
  status?: string;
  action?: 'remove' | 'add';
  onPress?: () => void;
  onVisitPress?: () => void;
  visited?: boolean;
  visitDisabled?: boolean;
}) {
  const selected = action !== 'add';
  const swipe = useRef<SwipeableMethods>(null);
  const editable = action === 'remove';
  const visitLabel = visited ? 'Undo visit' : 'Visit';
  function visit() {
    if (visitDisabled) return;
    if (onVisitPress) onVisitPress();
    else Alert.alert('Save changes first', 'Save this destination before marking it as visited.');
  }
  const summary = (
    <>
      <Image source={place.image} contentFit="cover" style={styles.photo} />
      <View style={styles.details}>
        {status && <Text style={styles.fee}>{status}</Text>}
        <Text numberOfLines={1} ellipsizeMode="tail" style={type.cardTitle}>{place.name}</Text>
        <View style={styles.location}>
          <SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }}
            size={13} tintColor={colors.secondary} accessible={false} />
          <Text numberOfLines={1} style={styles.locationText}>{place.location}</Text>
        </View>
        <Text style={styles.fee}>{formatEntranceFee(place.tripEntranceFee)}</Text>
      </View>
    </>
  );

  const card = (
    <View style={[styles.card, suroyVisuals.container]}>
      {selected ? (
        <Link href={{ pathname: '/destination/[id]', params: { id: place.id } }} push asChild>
          <Pressable
            accessibilityLabel={`Open ${place.name} details${visited ? ', visited' : ''}`}
            accessibilityActions={editable && !visitDisabled ? [
              { name: 'visit', label: visitLabel }, { name: 'remove', label: 'Remove destination' },
            ] : undefined}
            onAccessibilityAction={({ nativeEvent }) => {
              if (nativeEvent.actionName === 'visit') visit();
              if (nativeEvent.actionName === 'remove') onPress?.();
            }}
            style={styles.destinationSummary}>
            {summary}
          </Pressable>
        </Link>
      ) : (
        <View style={styles.destinationSummary}>{summary}</View>
      )}
      {visited && <Text style={styles.fee}>Visited</Text>}
      {!selected && (
        <MotionPressable accessibilityRole="button" accessibilityLabel={`Add ${place.name}`}
          onPress={onPress} style={styles.add}>
          <Text style={styles.orange}>+ Add</Text>
        </MotionPressable>
      )}
    </View>
  );

  if (!editable) return card;
  return (
    <Swipeable
      ref={swipe}
      enabled={!visitDisabled}
      containerStyle={styles.swipeContainer}
      leftThreshold={60}
      rightThreshold={60}
      dragOffsetFromLeft={16}
      dragOffsetFromRight={-16}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={() => (
        <View style={[styles.swipeAction, styles.visitAction]}>
          <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={22} tintColor="#FFFFFF" />
          <Text style={styles.swipeLabel}>{visitLabel}</Text>
        </View>
      )}
      renderRightActions={() => (
        <View style={[styles.swipeAction, styles.removeAction]}>
          <SymbolView name={{ ios: 'trash', android: 'delete_outline', web: 'delete_outline' }} size={22} tintColor="#FFFFFF" />
          <Text style={styles.swipeLabel}>Remove</Text>
        </View>
      )}
      onSwipeableOpen={(direction) => {
        swipe.current?.close();
        if (visitDisabled) return;
        if (direction === SwipeDirection.RIGHT) visit();
        else onPress?.();
      }}>
      {card}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, fill: { flex: 1 },
  column: {
    flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter,
  },
  content: { paddingTop: layout.topPadding, paddingBottom: 12, gap: 12 },
  editHeader: { marginTop: 8 },
  editContent: { paddingVertical: 12, gap: 12 },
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
  photo: { width: 58, alignSelf: 'stretch', borderRadius: 10 },
  details: { flex: 1, minWidth: 0, minHeight: 58, justifyContent: 'space-between', gap: 2 },
  locationText: { ...type.caption, flex: 1, minWidth: 0 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 }, fee: { ...type.caption, color: colors.olive },
  swipeContainer: { borderRadius: 18, overflow: 'hidden' },
  swipeAction: { width: 100, justifyContent: 'center', alignItems: 'center', gap: 4 },
  visitAction: { backgroundColor: '#34734C' },
  removeAction: { backgroundColor: '#AE392F' },
  swipeLabel: { ...type.action, fontSize: 12, color: '#FFFFFF' },
  add: { width: 80, height: 40, borderRadius: 22, borderWidth: 1, borderColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  orange: { ...type.action, color: colors.orange }, count: { ...type.caption, color: colors.orange },
  outline: { minHeight: 46, borderWidth: 1, borderColor: colors.orange, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sortButton: { alignSelf: 'flex-start', paddingHorizontal: 14 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -7 },
  stopCount: { ...type.body, color: colors.secondary, flex: 1 },
  compactStopButton: { maxWidth: '50%', minHeight: 32, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  compactStopLabel: { ...type.action, fontSize: 11, color: colors.orange, textDecorationLine: 'underline' },
  stopActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  stopAction: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cancel: { minHeight: actionButtonHeight, justifyContent: 'center', paddingHorizontal: 10 },
  cancelText: { ...type.action, color: colors.secondary },
  save: { minHeight: actionButtonHeight, minWidth: 150, alignItems: 'center' },
});
