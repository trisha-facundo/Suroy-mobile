import { Image } from 'expo-image';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { FavoriteButton } from '@/components/FavoriteButton';
import { BudgetModal } from '@/components/BudgetModal';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { MotionPressable } from '@/components/MotionPressable';
import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyPrimaryButton, SuroyType as typography } from '@/constants/theme';
import type { Destination } from '@/data/destinations';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useTrips } from '@/hooks/trip-context';

const defaultCategories = ['Adventure', 'Nature', 'Culture', 'Resorts', 'Food & Stay'];
const gap = 12;

export default withScreenTransition(CategoryScreen, 0);

function CategoryScreen() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  const { catalog: { destinations }, status } = useDestinationCatalog();
  const categories = new Map(defaultCategories.map((label) => [label.toLowerCase(), label]));
  for (const place of destinations) {
    const key = place.category.toLowerCase();
    if (!categories.has(key)) categories.set(key, place.category);
  }
  const selectedCategory = categories.get(typeof category === 'string' ? category.trim().toLowerCase() : '');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const visibleDestinations = destinations.filter((place) =>
    (!selectedCategory || place.category.toLowerCase() === selectedCategory.toLowerCase()) &&
    (!query || place.name.toLowerCase().includes(query) || place.location.toLowerCase().includes(query))
  );
  const emptyMessage = status === 'loading' ? 'Loading destinations…' : status === 'error'
    ? 'Couldn’t load destinations.'
    : query ? 'No matching destinations.' : selectedCategory ? `No destinations in ${selectedCategory} yet.` : 'No destinations available yet.';
  const { budgetPreference, saveBudgetPreference } = useTrips();
  const [budgetVisible, setBudgetVisible] = useState(false);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <MainScreenBackground />
      <StatusBar style="dark" />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={visibleDestinations}
        numColumns={2}
        keyExtractor={(destination) => destination.id}
        renderItem={({ item }) => <DestinationGridCard destination={item} />}
        ListHeaderComponent={
          <CategoryHeader
            search={search}
            onSearchChange={setSearch}
            categories={[...categories.values()]}
            selectedCategory={selectedCategory}
            onBudgetPress={() => setBudgetVisible(true)}
          />
        }
        ListEmptyComponent={<Text accessibilityLiveRegion="polite" style={typography.body}>{emptyMessage}</Text>}
        columnWrapperStyle={styles.row}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
      <BudgetModal
        visible={budgetVisible}
        initialBudget={budgetPreference?.amount ?? 200}
        initialPeople={budgetPreference?.people ?? 1}
        onSave={(amount, people) => saveBudgetPreference({ amount, people })}
        onClose={() => setBudgetVisible(false)}
      />
    </SafeAreaView>
  );
}

function CategoryHeader({ search, onSearchChange, categories, selectedCategory, onBudgetPress }: {
  search: string;
  onSearchChange: (text: string) => void;
  categories: string[];
  selectedCategory?: string;
  onBudgetPress: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Categories</Text>
        <Pressable
          onPress={onBudgetPress}
          accessibilityRole="button"
          style={({ pressed }) => [styles.budget, suroyVisuals.button, pressed && styles.pressed]}>
          <Text style={styles.budgetText}>+ Budget</Text>
        </Pressable>
      </View>
      <TextInput
        accessibilityLabel="Search"
        placeholder="Search"
        value={search}
        onChangeText={onSearchChange}
        placeholderTextColor={colors.secondary}
        returnKeyType="search"
        style={[styles.search, suroyVisuals.glass]}
      />
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}>
        <CategoryFilter label="All" selected={!selectedCategory} onPress={() => router.setParams({ category: undefined })} />
        {categories.map((label) => (
          <CategoryFilter
            key={label}
            label={label}
            selected={label === selectedCategory}
            onPress={() => router.setParams({ category: label })}
          />
        ))}
      </ScrollView>
    </View>
  );
}

function CategoryFilter({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      aria-pressed={selected}
      style={({ pressed }) => [styles.filter, suroyVisuals.button, selected && styles.selectedFilter, pressed && styles.pressed]}>
      <Text style={[styles.filterText, selected && styles.selectedFilterText]}>{label}</Text>
    </Pressable>
  );
}

function DestinationGridCard({ destination }: { destination: Destination }) {
  return (
    <View style={[styles.card, suroyVisuals.container]}>
      <Link href={{ pathname: '/destination/[id]', params: { id: destination.id } }} asChild>
        <MotionPressable>
          <Image source={destination.image} contentFit="cover" style={styles.image} />
          <View style={styles.cardCaption}>
            <View style={styles.cardText}>
              <Text style={styles.name}>{destination.name}</Text>
              <Text numberOfLines={1} style={styles.location}>{destination.location}</Text>
            </View>
          </View>
        </MotionPressable>
      </Link>
      <FavoriteButton id={destination.id} name={destination.name} style={styles.favorite} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  content: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28 },
  header: { gap: 12, marginBottom: 24 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
  title: { flexShrink: 1, ...typography.pageTitle },
  budget: SuroyPrimaryButton.container,
  budgetText: SuroyPrimaryButton.label,
  search: {
    minHeight: 44,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: layout.cardRadius,
    ...typography.body,
  },
  filters: { gap: 10, flexGrow: 1, paddingBottom: 2 },
  filter: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 32,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: layout.cardRadius,
    backgroundColor: colors.card,
  },
  selectedFilter: { backgroundColor: colors.orange },
  filterText: { ...typography.action, color: colors.secondary },
  selectedFilterText: { color: colors.text },
  pressed: { opacity: 0.8 },
  row: { gap, marginBottom: gap },
  card: { flex: 1, minWidth: 0, padding: 8, borderRadius: layout.cardRadius, backgroundColor: colors.card },
  image: { width: '100%', aspectRatio: 1.41, borderRadius: layout.imageRadius, backgroundColor: colors.background },
  favorite: { position: 'absolute', right: 3, top: 3, backgroundColor: colors.card, borderRadius: 22 },
  cardCaption: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 3, paddingTop: 7 },
  cardText: { flex: 1, gap: 3, minWidth: 0 },
  name: { ...typography.cardTitle },
  location: { ...typography.caption },
});
