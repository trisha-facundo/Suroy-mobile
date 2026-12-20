import ExpoDatePicker from '@expo/ui/community/datetime-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { ContentTransition } from '@/components/ContentTransition';
import { MotionPressable } from '@/components/MotionPressable';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { formatEntranceFee, type Destination } from '@/data/destinations';
import { estimateTripBudget, formatTripBudget, hasMissingFares, localCalendarDate, parseTravelDate, startOfToday } from '@/data/trips';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useTrips } from '@/hooks/trip-context';

const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium' });

export default withScreenTransition(NewTripScreen);

function NewTripScreen() {
  const { destinationId } = useLocalSearchParams<{ destinationId?: string }>();
  const { catalog: { tripPlaces: places }, status } = useDestinationCatalog();
  const { budgetPreference, createTrip } = useTrips();
  const [name, setName] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(() => typeof destinationId === 'string' ? [destinationId] : []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(false);
  const submission = useRef<{ fingerprint: string; id: string } | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const search = query.trim().toLowerCase();
  const matchingPlaces = places.filter(({ name, location }) =>
    name.toLowerCase().includes(search) || location.toLowerCase().includes(search)
  );
  const availableIds = new Set(places.map(({ id }) => id));
  const validSelectedIds = selectedIds.filter((id) => availableIds.has(id));
  const placeCount = `${validSelectedIds.length} place${validSelectedIds.length === 1 ? '' : 's'}`;
  const tripName = name.trim();
  const selectedPlaces = places.filter(({ id }) => selectedIds.includes(id));
  const people = budgetPreference?.people ?? 1;
  const estimate = estimateTripBudget(selectedPlaces, people);
  const tripBudget = estimate.total;
  const missingFares = hasMissingFares(selectedPlaces);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/trips');
  }

  function changeName(value: string) {
    setName(value);
    setError('');
  }

  function changeDate(value: Date) {
    setDate(value);
    setError('');
  }

  async function saveNewTrip() {
    if (pending.current) return;
    if (!tripName || !date || !validSelectedIds.length) {
      setError('Enter a trip name, choose a travel date, and add at least one place.');
      return;
    }
    if (date < startOfToday()) {
      setError('Choose today or a future date.');
      return;
    }
    const draft = { name: tripName, date: localCalendarDate(date), budget: tripBudget, destinationIds: validSelectedIds };
    const fingerprint = JSON.stringify(draft);
    if (submission.current?.fingerprint !== fingerprint) {
      submission.current = { fingerprint, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}` };
    }
    pending.current = true;
    setSaving(true);
    setError('');
    Keyboard.dismiss();
    try {
      await createTrip(draft, submission.current.id);
      if (mounted.current) router.dismissTo('/trips');
    } catch {
      if (mounted.current) setError('Couldn’t save your trip. Try again.');
    } finally {
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  function togglePlace(id: string) {
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
    setError('');
  }

  return (
    <View style={styles.background}>
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('@/assets/images/create-trip-background.svg')}
        contentFit="fill"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.column}>
            <View style={styles.header}>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25}
                  tintColor={colors.orange}
                  accessible={false}
                />
              </MotionPressable>
              <Text accessibilityRole="header" style={styles.title}>Create Trips</Text>
              <MotionPressable
                accessibilityRole="button"
                accessibilityState={{ busy: saving, disabled: saving }}
                disabled={saving}
                onPress={saveNewTrip}
                style={[SuroyPrimaryButton.container, styles.create]}>
                <Text style={styles.createLabel}>{saving ? 'Saving trip…' : 'Create'}</Text>
              </MotionPressable>
            </View>
            {error ? <Text accessibilityRole="alert" style={styles.feedback}>{error}</Text> : null}
            <ScrollView
              style={styles.screen}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled">
              <View style={styles.form}>
                <View style={styles.field}>
                  <Text style={styles.label}>Trip name</Text>
                  <TextInput
                    accessibilityLabel="Trip name"
                    placeholder="e.g. Weekend getaway"
                    placeholderTextColor={colors.secondary}
                    value={name}
                    onChangeText={changeName}
                    style={[styles.input, typography.body]}
                  />
                </View>

                <TravelDateField date={date} onChange={changeDate} />

                <View style={styles.field}>
                  <Text accessibilityRole="header" style={styles.label}>Choose your places</Text>
                  <TextInput
                    accessibilityLabel="Search places"
                    placeholder="Search places..."
                    placeholderTextColor={colors.secondary}
                    value={query}
                    onChangeText={setQuery}
                    style={[styles.input, typography.body]}
                  />
                </View>
                <Text accessibilityLiveRegion="polite" style={styles.count}>{placeCount} selected</Text>

                <View style={styles.places}>
                  {matchingPlaces.map((place) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      selected={selectedIds.includes(place.id)}
                      onToggle={() => togglePlace(place.id)}
                    />
                  ))}
                  {status !== 'loading' && matchingPlaces.length === 0 && <Text style={styles.muted}>No matching places.</Text>}
                </View>

                {validSelectedIds.length > 0 && (
                  <View style={styles.field}>
                    <Text style={styles.label}>Estimated trip budget</Text>
                    <Text accessibilityLiveRegion="polite" style={typography.body}>
                      {tripBudget === null ? 'No prices available' : formatTripBudget(tripBudget)}
                    </Text>
                    <Text style={styles.muted}>
                      {`${people} ${people === 1 ? 'traveler' : 'travelers'}`}
                      {tripBudget !== null && ` · Entrance ${formatTripBudget(estimate.entrance)} · Lowest listed fares ${missingFares && !estimate.fares ? 'unavailable' : formatTripBudget(estimate.fares)}`}
                    </Text>
                    {tripBudget !== null && estimate.hasMissingCosts && (
                      <Text style={styles.muted}>{missingFares ? 'Missing fares are excluded from this estimate.' : 'Some prices are unavailable. The estimate includes known costs only.'}</Text>
                    )}
                    {budgetPreference && tripBudget !== null && tripBudget > budgetPreference.amount && (
                      <Text style={styles.muted}>Over your {formatTripBudget(budgetPreference.amount)} spending limit.</Text>
                    )}
                  </View>
                )}
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function TravelDateField({ date, onChange }: { date: Date | null; onChange: (value: Date) => void }) {
  const [open, setOpen] = useState(false);
  // The displayed date only changes after the draft date is confirmed.
  const [draft, setDraft] = useState<Date | null>(null);
  const [webDate, setWebDate] = useState('');

  function openPicker() {
    Keyboard.dismiss();
    setDraft(date ?? new Date());
    setWebDate(date ? localCalendarDate(date) : '');
    setOpen(true);
  }

  function confirm(value: Date) {
    if (value < startOfToday()) return;
    onChange(value);
    setOpen(false);
  }

  const today = startOfToday();
  const parsedDate = parseTravelDate(webDate);
  const pastDate = parsedDate !== null && parsedDate < today;
  const dateLabel = date ? dateFormat.format(date) : 'Select your travel date';

  return (
    <View style={styles.field}>
      <Text style={styles.label}>When are you going?</Text>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={dateLabel}
        accessibilityState={{ expanded: open }}
        onPress={open ? () => setOpen(false) : openPicker}
        style={[styles.input, styles.dateSelector]}>
        <SymbolView
          name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
          size={22}
          tintColor={colors.secondary}
          accessible={false}
        />
        <Text style={date ? typography.body : styles.muted}>
          {dateLabel}
        </Text>
      </MotionPressable>
      {open && draft && Platform.OS === 'android' && (
        <ExpoDatePicker value={draft} minimumDate={today} mode="date" presentation="dialog" display="calendar"
          onValueChange={(_, value) => confirm(value)} onDismiss={() => setOpen(false)} />
      )}
      {open && draft && Platform.OS === 'ios' && (
        <ContentTransition style={styles.dateEditor}>
          <ExpoDatePicker value={draft} minimumDate={today} mode="date" display="inline" style={styles.dateCalendar}
            onValueChange={(_, value) => setDraft(value)} />
          <DateActions onConfirm={() => confirm(draft)} onCancel={() => setOpen(false)} />
        </ContentTransition>
      )}
      {open && Platform.OS === 'web' && (
        <ContentTransition style={styles.dateEditor}>
          <input
            type="date"
            min={localCalendarDate(today)}
            aria-label="Travel date"
            style={{ ...styles.input, ...typography.body, boxSizing: 'border-box' }}
            value={webDate}
            onChange={(event) => setWebDate(event.currentTarget.value)}
          />
          {pastDate && <Text accessibilityRole="alert" style={styles.muted}>Choose today or a future date.</Text>}
          <DateActions onConfirm={() => { if (parsedDate) confirm(parsedDate); }}
            onCancel={() => setOpen(false)} disabled={!parsedDate || pastDate} />
        </ContentTransition>
      )}
    </View>
  );
}

function DateActions({ onConfirm, onCancel, disabled }: {
  onConfirm: () => void;
  onCancel: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.dateActions}>
      <MotionPressable accessibilityRole="button" onPress={onCancel} style={styles.dateCancel}>
        <Text style={styles.muted}>Cancel</Text>
      </MotionPressable>
      <MotionPressable accessibilityRole="button" onPress={onConfirm} disabled={disabled}
        style={[SuroyPrimaryButton.container, disabled && styles.disabled]}>
        <Text style={SuroyPrimaryButton.label}>Use date</Text>
      </MotionPressable>
    </View>
  );
}

function PlaceCard({ place, selected, onToggle }: { place: Destination; selected: boolean; onToggle: () => void }) {
  return (
    <View style={styles.card}>
      <Image source={place.image} contentFit="cover" style={styles.photo} />
      <View style={styles.placeDetails}>
        <Text style={typography.cardTitle}>{place.name}</Text>
        <View style={styles.location}>
          <SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }}
            size={13} tintColor={colors.secondary} accessible={false} />
          <Text style={styles.locationText}>{place.location}</Text>
        </View>
        <Text style={styles.fee}>{formatEntranceFee(place.tripEntranceFee)}</Text>
      </View>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${place.name}`}
        accessibilityState={{ selected }}
        onPress={onToggle}
        style={[styles.add, selected && styles.added]}>
        <Text style={[styles.addLabel, selected && styles.addedLabel]}>{selected ? '\u2713 Added' : '+ Add'}</Text>
      </MotionPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  column: {
    flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter,
  },
  content: { paddingBottom: 24 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: layout.topPadding, paddingBottom: 16,
  },
  back: { width: 44, height: 44, justifyContent: 'center' },
  title: { flex: 1, minWidth: 0, ...typography.pageTitle, fontSize: 20 },
  form: { gap: 14 },
  field: { gap: 8 },
  label: { ...typography.cardTitle, fontSize: 16 },
  input: {
    width: '100%', minHeight: 46, paddingHorizontal: 12, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.secondary, borderRadius: layout.cardRadius, backgroundColor: 'transparent',
  },
  dateSelector: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muted: { ...typography.body, color: colors.secondary, flexShrink: 1 },
  dateEditor: { gap: 8, padding: 10, borderRadius: layout.cardRadius, backgroundColor: colors.card },
  dateCalendar: { alignSelf: 'stretch' },
  dateActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 10 },
  dateCancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 },
  disabled: { opacity: 0.5 },
  count: { ...typography.caption, color: colors.orange },
  places: { gap: 10 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10,
    borderRadius: 18, backgroundColor: colors.navigation,
    shadowColor: colors.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.17, shadowRadius: 3,
    elevation: 2,
  },
  photo: { width: 60, aspectRatio: 1, borderRadius: layout.cardRadius, backgroundColor: colors.subtle },
  placeDetails: { flex: 1, minWidth: 0, gap: 4 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationText: { ...typography.caption, flexShrink: 1 },
  fee: { ...typography.caption, color: colors.olive },
  add: {
    minHeight: 44, width: 86, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1,
    borderColor: colors.orange, borderRadius: 24,
  },
  added: { backgroundColor: colors.orange },
  addLabel: { ...typography.action, color: colors.orange, textAlign: 'center' },
  addedLabel: { color: colors.card },
  feedback: { ...typography.body, marginBottom: 12 },
  create: { minHeight: 44, alignItems: 'center', flexShrink: 0 },
  createLabel: { ...SuroyPrimaryButton.label, fontSize: 14 },
});
