import ExpoDatePicker from '@expo/ui/community/datetime-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { featuredDestination, popularPlaces, type Destination } from '@/data/destinations';
import { RequireSession, useAuth } from '@/hooks/use-auth';

const places = [popularPlaces[0], featuredDestination, ...popularPlaces.slice(1)];
const entranceFee = 40;
const dateFormat = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium' });

export default function NewTripScreenRoute() {
  return <RequireSession href="/new-trip"><NewTripScreen /></RequireSession>;
}

function NewTripScreen() {
  const { requireSession } = useAuth();
  const [name, setName] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  const search = query.trim().toLowerCase();
  const matchingPlaces = places.filter(({ name, location }) =>
    name.toLowerCase().includes(search) || location.toLowerCase().includes(search)
  );
  const placeCount = `${selectedIds.length} place${selectedIds.length === 1 ? '' : 's'}`;
  const tripName = name.trim();

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/trips');
  }

  // Changes to the itinerary invalidate the preview. Searching leaves the selection intact.
  function changeName(value: string) {
    setName(value);
    setShowPreview(false);
  }

  function changeDate(value: Date) {
    setDate(value);
    setShowPreview(false);
  }

  function previewTrip() {
    requireSession(() => {
      Keyboard.dismiss();
      setShowPreview(true);
    });
  }

  function togglePlace(id: string) {
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
    setShowPreview(false);
  }

  return (
    <View style={styles.background}>
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('@/assets/images/new-trip-background.svg')}
        contentFit="fill"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Create Trips</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25}
                  tintColor={colors.orange}
                  accessible={false}
                />
              </Pressable>
            </View>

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
                {matchingPlaces.length === 0 && <Text style={styles.muted}>No matching places.</Text>}
              </View>

              {showPreview && (
                <Text accessibilityLiveRegion="polite" style={styles.preview}>
                  {tripName && date && selectedIds.length > 0
                    ? `Trip preview: ${tripName} | ${dateFormat.format(date)} | ${placeCount}. Nothing was saved.`
                    : 'Enter a trip name, choose a travel date, and add at least one place.'}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={previewTrip}
                style={[SuroyPrimaryButton.container, styles.create]}>
                <Text style={styles.createLabel}>Create trip</Text>
              </Pressable>
            </View>
          </ScrollView>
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
    setWebDate(date ? [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-') : '');
    setOpen(true);
  }

  function confirm(value: Date) {
    onChange(value);
    setOpen(false);
  }

  const parsedDate = parseTravelDate(webDate);
  const dateLabel = date ? dateFormat.format(date) : 'Select your travel date';

  return (
    <View style={styles.field}>
      <Text style={styles.label}>When are you going?</Text>
      <Pressable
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
      </Pressable>
      {open && draft && Platform.OS === 'android' && (
        <ExpoDatePicker value={draft} mode="date" presentation="dialog"
          onValueChange={(_, value) => confirm(value)} onDismiss={() => setOpen(false)} />
      )}
      {open && draft && Platform.OS === 'ios' && (
        <View style={styles.dateEditor}>
          <ExpoDatePicker value={draft} mode="date" display="spinner" style={styles.dateSpinner}
            onValueChange={(_, value) => setDraft(value)} />
          <DateActions onConfirm={() => confirm(draft)} onCancel={() => setOpen(false)} />
        </View>
      )}
      {open && Platform.OS === 'web' && (
        <View style={styles.dateEditor}>
          <TextInput
            accessibilityLabel="Travel date in YYYY-MM-DD format"
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.secondary}
            style={[styles.input, typography.body]}
            value={webDate}
            onChangeText={setWebDate}
            maxLength={10}
          />
          <DateActions onConfirm={() => { if (parsedDate) confirm(parsedDate); }}
            onCancel={() => setOpen(false)} disabled={!parsedDate} />
        </View>
      )}
    </View>
  );
}

function parseTravelDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  // JavaScript rolls invalid dates into the next month. Reject those rollovers.
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

function DateActions({ onConfirm, onCancel, disabled }: {
  onConfirm: () => void;
  onCancel: () => void;
  disabled?: boolean;
}) {
  return (
    <View style={styles.dateActions}>
      <Pressable accessibilityRole="button" onPress={onCancel} style={styles.dateCancel}>
        <Text style={styles.muted}>Cancel</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onConfirm} disabled={disabled}
        style={[SuroyPrimaryButton.container, disabled && styles.disabled]}>
        <Text style={SuroyPrimaryButton.label}>Use date</Text>
      </Pressable>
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
        <Text style={styles.fee}>{'\u20B1'}{entranceFee}/person</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${place.name}`}
        accessibilityState={{ selected }}
        onPress={onToggle}
        style={[styles.add, selected && styles.added]}>
        <Text style={[styles.addLabel, selected && styles.addedLabel]}>{selected ? '\u2713 Added' : '+ Add'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: {
    width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 24,
  },
  header: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 44, marginBottom: 27 },
  back: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 44, justifyContent: 'center' },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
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
  dateSpinner: { alignSelf: 'stretch' },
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
  preview: { ...typography.body, padding: 12, backgroundColor: colors.card, borderRadius: layout.cardRadius },
  create: {
    minHeight: 44, alignItems: 'center', marginTop: 5,
    shadowColor: colors.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4,
    elevation: 3,
  },
  createLabel: { ...SuroyPrimaryButton.label, fontSize: 14 },
});
