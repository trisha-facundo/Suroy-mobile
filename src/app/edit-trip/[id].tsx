import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ExpoDatePicker from '@expo/ui/community/datetime-picker';
import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyPrimaryButton, SuroyType as type } from '@/constants/theme';
import { formatEntranceFee, type Destination } from '@/data/destinations';
import { formatTripDate, localCalendarDate } from '@/data/trips';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useTrips, type Trip } from '@/hooks/use-trips';

export default function EditTripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trips, loading, updateTrip } = useTrips();
  const trip = trips.find((item) => item.id === id);
  if (!trip) return <View style={styles.screen}>{!loading && <Text style={type.sectionTitle}>Trip unavailable</Text>}</View>;
  return <EditTripForm key={trip.id} trip={trip} onSave={updateTrip} />;
}

function EditTripForm({ trip, onSave }: { trip: Trip; onSave: (trip: Trip) => Promise<void> }) {
  const { catalog: { destinations } } = useDestinationCatalog();
  const [name, setName] = useState(trip.name);
  const [date, setDate] = useState(trip.date);
  const [budget, setBudget] = useState(String(trip.budget ?? ''));
  const [selectedIds, setSelectedIds] = useState(trip.destinationIds);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(new Date());
  const saving = useRef(false);
  const focused = useRef(false);
  const search = query.trim().toLowerCase();
  const selectedPlaces = destinations.filter((place) => selectedIds.includes(place.id));
  const availablePlaces = useMemo(() => destinations.filter((place) =>
    !selectedIds.includes(place.id) && (place.name.toLowerCase().includes(search) || place.location.toLowerCase().includes(search))
  ), [destinations, search, selectedIds]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  async function save() {
    if (saving.current) return;
    saving.current = true;
    try {
      const savedBudget = budget === '' && trip.budget === null ? null : Number(budget) || 0;
      await onSave({ ...trip, name: name.trim(), date, budget: savedBudget, destinationIds: selectedIds });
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
      <Image pointerEvents="none" accessible={false} source={require('@/assets/images/new-trip-background.svg')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.fill}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Edit Trips</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
                <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} size={25} tintColor={colors.orange} />
              </Pressable>
            </View>
            <Field label="Trip name"><TextInput accessibilityLabel="Trip name" value={name} onChangeText={setName} style={styles.input} /></Field>
            <Field label="When are you going?">
              <Pressable style={[styles.input, styles.date]} onPress={() => { Keyboard.dismiss(); setDraftDate(new Date()); setPickerOpen(true); }}>
                <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={20} tintColor={colors.secondary} />
                <Text style={type.body}>{Platform.OS === 'web' ? date : formatTripDate(date)}</Text>
              </Pressable>
              {pickerOpen && Platform.OS !== 'web' && <ExpoDatePicker value={draftDate} mode="date" presentation="dialog" onValueChange={(_, value) => changeDate(value)} onDismiss={() => setPickerOpen(false)} />}
              {pickerOpen && Platform.OS === 'web' && <TextInput accessibilityLabel="Date" placeholder="YYYY-MM-DD" style={styles.input} onChangeText={setDate} />}
            </Field>
            <Field label="Budget">
              <View style={[styles.input, styles.date]}><Text>₱</Text><TextInput accessibilityLabel="Budget" value={budget} onChangeText={(value) => setBudget(value.replace(/[^0-9.]/g, ''))} keyboardType="numeric" style={styles.budgetInput} /></View>
            </Field>
            <Text style={styles.heading}>Destinations</Text>
            <Text style={styles.subtitle}>Edit your selected places for this trip.</Text>
            <View style={styles.list}>{selectedPlaces.map((place) => <DestinationCard key={place.id} place={place} action="remove" onPress={() => togglePlace(place.id)} />)}</View>
            {!adding ? <>
              <Pressable style={styles.outline} onPress={() => setAdding(true)}><Text style={styles.orange}>+ Add Destination</Text></Pressable>
              <View style={styles.actions}><Pressable onPress={() => router.back()} style={styles.cancel}><Text style={styles.cancelText}>Cancel</Text></Pressable>
                <Pressable onPress={save} style={[SuroyPrimaryButton.container, suroyVisuals.button, styles.save]}><Text style={SuroyPrimaryButton.label}>Save Changes</Text></Pressable></View>
            </> : <>
              <Text style={styles.heading}>Choose your places</Text>
              <TextInput accessibilityLabel="Search places" placeholder="Search places..." placeholderTextColor={colors.secondary} value={query} onChangeText={setQuery} style={styles.input} />
              <Text style={styles.count}>{selectedIds.filter((id) => !trip.destinationIds.includes(id)).length} places selected</Text>
              <View style={styles.list}>{availablePlaces.map((place) => <DestinationCard key={place.id} place={place} action="add" onPress={() => togglePlace(place.id)} />)}</View>
              <Pressable onPress={save} style={[SuroyPrimaryButton.container, suroyVisuals.button, styles.saveExpanded]}><Text style={SuroyPrimaryButton.label}>Save Changes</Text></Pressable>
            </>}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <View style={styles.field}><Text style={styles.label}>{label}</Text>{children}</View>;
}

function DestinationCard({ place, action, onPress }: { place: Destination; action: 'remove' | 'add'; onPress: () => void }) {
  return <View style={[styles.card, suroyVisuals.container]}>
    <Image source={place.image} contentFit="cover" style={styles.photo} />
    <View style={styles.details}><Text numberOfLines={1} style={type.cardTitle}>{place.name}</Text>
      <View style={styles.location}><SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }} size={13} tintColor={colors.secondary} /><Text numberOfLines={1} style={type.caption}>{place.location}</Text></View>
      <Text style={styles.fee}>{formatEntranceFee(place.tripEntranceFee)}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={action === 'remove' ? 'Remove ' + place.name : 'Add ' + place.name} onPress={onPress} style={action === 'remove' ? styles.remove : styles.add}>
      {action === 'remove' ? <SymbolView name={{ ios: 'trash', android: 'delete_outline', web: 'delete_outline' }} size={18} tintColor="#B44343" /> : <Text style={styles.orange}>+ Add</Text>}
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, fill: { flex: 1 },
  content: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28, gap: 12 },
  header: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 44, marginBottom: 12 },
  title: { ...type.pageTitle, fontSize: 20, textAlign: 'center' },
  back: { position: 'absolute', left: 0, width: 44, height: 44, justifyContent: 'center' },
  field: { gap: 7 }, label: { ...type.cardTitle, fontSize: 15 },
  input: { width: '100%', minHeight: 46, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: '#B9BDB8', borderRadius: 12, backgroundColor: 'transparent', ...type.body },
  date: { flexDirection: 'row', alignItems: 'center', gap: 10 }, budgetInput: { flex: 1, padding: 0, ...type.body },
  heading: { ...type.sectionTitle, marginTop: 4 }, subtitle: { ...type.body, color: colors.secondary, marginTop: -7 },
  list: { gap: 10 }, card: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, backgroundColor: colors.navigation },
  photo: { width: 58, height: 58, borderRadius: 10 }, details: { flex: 1, minWidth: 0, gap: 3 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 }, fee: { ...type.caption, color: colors.olive },
  remove: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#FAE9E2', alignItems: 'center', justifyContent: 'center' },
  add: { width: 80, height: 40, borderRadius: 22, borderWidth: 1, borderColor: colors.orange, alignItems: 'center', justifyContent: 'center' },
  orange: { ...type.action, color: colors.orange }, count: { ...type.caption, color: colors.orange },
  outline: { minHeight: 46, borderWidth: 1, borderColor: colors.orange, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }, cancelText: { ...type.action, color: colors.secondary },
  save: { minWidth: 150, alignItems: 'center' }, saveExpanded: { alignItems: 'center', marginTop: 6 },
});
