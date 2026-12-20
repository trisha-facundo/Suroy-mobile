import { Image, type ImageSource } from 'expo-image';
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MotionPressable } from '@/components/MotionPressable';
import { FavoriteButton } from '@/components/FavoriteButton';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors } from '@/constants/theme';
import type { Destination } from '@/data/destinations';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useProfile } from '@/hooks/use-profile';

const gutter = 24;
const categoryGap = 8;
const contentMaxWidth = 520;

const photos = {
  mountain: require('@/assets/images/home/mountain.jpg'),
  waterfall: require('@/assets/images/home/waterfall.jpg'),
  beach: require('@/assets/images/home/beach.jpg'),
  forest: require('@/assets/images/home/forest.jpg'),
} satisfies Record<string, ImageSource | number>;

const categories = [
  { name: 'Adventure', image: photos.waterfall, highlighted: true },
  { name: 'Nature', image: photos.mountain },
  { name: 'Resorts', image: photos.beach },
  { name: 'Food & Stay', image: photos.forest },
];

export default function Home() {
  const { catalog: { destinations, featuredDestinations, popularPlaces } } = useDestinationCatalog();
  const homeDestination = featuredDestinations[0] ?? destinations[0];
  const [contentWidth, setContentWidth] = useState(0);
  // Keep cards legible on narrow screens. The horizontal list can scroll when they do not fit.
  const totalCategoryGaps = (categories.length - 1) * categoryGap;
  const categoryWidth = Math.max(74, (contentWidth - totalCategoryGaps) / categories.length);

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <MainScreenBackground />
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          <HomeHeader />
          {featuredDestinations.length > 1
            ? <FeaturedDestinationCarousel destinations={featuredDestinations} />
            : homeDestination && <FeaturedDestinationCard featuredDestination={homeDestination} />}
          <View style={styles.section}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, suroyVisuals.title]}>Categories</Text>
            <ScrollView
              horizontal
              onLayout={({ nativeEvent }) => setContentWidth(nativeEvent.layout.width)}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categories}>
              {categories.map((category) => (
                <CategoryCard key={category.name} category={category} width={categoryWidth} />
              ))}
            </ScrollView>
          </View>
          <View style={styles.section}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, suroyVisuals.title]}>Popular Places</Text>
            {popularPlaces.map((place) => (
              <PopularPlaceCard key={place.id} place={place} />
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HomeHeader() {
  const { profile } = useProfile();
  const fullName = profile.fullName.trim();
  const greetingName = fullName && fullName !== profile.email ? fullName : 'Traveler';

  return (
    <View style={styles.header}>
      <Text style={[styles.greeting, suroyVisuals.title]}>Madayaw nga Adlaw, {greetingName}!</Text>
      <Text accessibilityRole="header" style={[styles.heading, suroyVisuals.title]}>Where do you want to go?</Text>
    </View>
  );
}

function FeaturedDestinationCarousel({ destinations }: { destinations: readonly Destination[] }) {
  const list = useRef<FlatList<Destination>>(null);
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const selectedPage = Math.min(page, destinations.length - 1);
  const indicatorCount = Math.min(destinations.length, 5);
  const firstIndicator = Math.max(0, Math.min(selectedPage - 2, destinations.length - indicatorCount));

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
      {width > 0 && (
        <>
          <FlatList
            key={`${width}:${destinations.length}`}
            ref={list}
            data={destinations}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            keyExtractor={(destination) => destination.id}
            initialScrollIndex={selectedPage}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            onScroll={({ nativeEvent }) => {
              const index = Math.round(nativeEvent.contentOffset.x / width);
              setPage(Math.max(0, Math.min(index, destinations.length - 1)));
            }}
            scrollEventThrottle={16}
            renderItem={({ item }) => (
              <View style={[styles.slide, { width }]}>
                <FeaturedDestinationCard featuredDestination={item} />
              </View>
            )}
          />
          <View style={styles.indicators}>
            {destinations.slice(firstIndicator, firstIndicator + indicatorCount).map((destination, index) => {
              const targetPage = firstIndicator + index;
              const selected = targetPage === selectedPage;
              return (
                <MotionPressable
                  key={destination.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${destination.name}, featured destination ${targetPage + 1} of ${destinations.length}`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => list.current?.scrollToIndex({ index: targetPage, animated: true })}
                  style={styles.indicator}>
                  <View style={[styles.dot, selected && styles.activeDot]} />
                </MotionPressable>
              );
            })}
          </View>
        </>
      )}
    </View>
  );
}

function FeaturedDestinationCard({ featuredDestination }: { featuredDestination: Destination }) {
  return (
    <Link href={{ pathname: '/destination/[id]', params: { id: featuredDestination.id } }} asChild>
      <MotionPressable style={StyleSheet.flatten([styles.featuredCard, suroyVisuals.glass, suroyVisuals.container])}>
        <Image source={featuredDestination.image} contentFit="cover" style={styles.featuredImage} />
        <View style={styles.featuredText}>
          <Text numberOfLines={2} style={styles.featuredTitle}>{featuredDestination.name}</Text>
          <Text numberOfLines={5} style={styles.description}>{featuredDestination.description}</Text>
          <View style={[styles.details, suroyVisuals.button]}>
            <Text style={styles.buttonText}>Details</Text>
            <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
              size={17} tintColor={colors.text} />
          </View>
        </View>
      </MotionPressable>
    </Link>
  );
}

function CategoryCard({ category, width }: { category: (typeof categories)[number]; width: number }) {
  return (
    <Link href={{ pathname: '/category', params: { category: category.name } }} asChild>
      <MotionPressable
        accessibilityRole="link"
        style={StyleSheet.flatten([styles.categoryCard, suroyVisuals.container, { width },
          category.highlighted && styles.selectedCategory])}>
        <Image source={category.image} contentFit="cover" style={styles.categoryImage} />
        <View style={styles.categoryCaption}>
          <Text style={[styles.categoryLabel, category.highlighted && styles.selectedCategoryLabel]}>
            {category.name}
          </Text>
        </View>
      </MotionPressable>
    </Link>
  );
}

function PopularPlaceCard({ place }: { place: Destination }) {
  return (
    <View>
      <Link href={{ pathname: '/destination/[id]', params: { id: place.id } }} asChild>
        <MotionPressable style={StyleSheet.flatten([styles.popularCard, suroyVisuals.container])}>
          <Image source={place.image} contentFit="cover" style={styles.popularImage} />
          <View style={styles.popularText}>
            <View style={styles.placeHeader}>
              <View style={styles.placeNameGroup}>
                <Text style={styles.placeTitle}>{place.name}</Text>
                <View style={styles.location}>
                  <SymbolView name={{ ios: 'mappin.circle', android: 'location_on', web: 'location_on' }}
                    size={14} tintColor={colors.secondary} />
                  <Text style={styles.locationText}>{place.location}</Text>
                </View>
              </View>
            </View>
            <Text numberOfLines={2} style={styles.description}>{place.description}</Text>
          </View>
        </MotionPressable>
      </Link>
      <FavoriteButton id={place.id} name={place.name} style={styles.favorite} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingTop: 18, paddingBottom: 40 },
  content: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: contentMaxWidth,
    paddingHorizontal: gutter,
    gap: 22,
  },
  header: { marginBottom: 2, gap: 3 },
  greeting: { color: colors.secondary, fontFamily: 'Montserrat-Regular', fontSize: 11 },
  heading: { color: colors.text, fontFamily: 'Montserrat-Bold', fontSize: 14 },
  buttonText: { color: colors.text, fontFamily: 'Montserrat-SemiBold', fontSize: 11 },
  featuredCard: {
    flexGrow: 1,
    flexDirection: 'row',
    gap: 14,
    padding: 14,
    borderRadius: 22,
    minHeight: 194,
  },
  featuredImage: { width: '32%', borderRadius: 12, backgroundColor: colors.background },
  featuredText: { flex: 1, alignItems: 'flex-start', gap: 8, paddingTop: 2 },
  featuredTitle: { color: colors.text, fontFamily: 'Montserrat-Bold', fontSize: 19 },
  description: { color: colors.secondary, fontFamily: 'Montserrat-Regular', fontSize: 11, lineHeight: 15 },
  details: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.orange,
    borderRadius: 22,
    paddingHorizontal: 16,
    minHeight: 34,
    marginTop: 'auto',
  },
  slide: { paddingBottom: 2 },
  indicators: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 4, marginBottom: -6 },
  indicator: { minWidth: 36, height: 32, justifyContent: 'center', alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.dot },
  activeDot: { width: 22, backgroundColor: colors.orange },
  section: { gap: 12 },
  sectionTitle: { color: colors.text, fontFamily: 'Montserrat-Bold', fontSize: 18, marginBottom: 3 },
  categories: { gap: categoryGap, paddingBottom: 2 },
  categoryCard: { padding: 5, borderRadius: 16, backgroundColor: colors.card },
  selectedCategory: { backgroundColor: colors.olive },
  categoryImage: { width: '100%', aspectRatio: 1, borderRadius: 11, backgroundColor: colors.background },
  categoryCaption: { flex: 1, justifyContent: 'center', minHeight: 28, paddingVertical: 4 },
  categoryLabel: { color: colors.text, fontFamily: 'Montserrat-Medium', fontSize: 10, textAlign: 'center' },
  selectedCategoryLabel: { color: '#FFFFFF' },
  popularCard: { flexDirection: 'row', gap: 13, padding: 10, borderRadius: 19, backgroundColor: colors.card },
  popularImage: { width: '31%', aspectRatio: 0.94, borderRadius: 12, backgroundColor: colors.background },
  popularText: { flex: 1, paddingVertical: 2, gap: 11 },
  placeHeader: { paddingRight: 38, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 4 },
  placeNameGroup: { flex: 1, gap: 4, paddingTop: 3 },
  placeTitle: { color: colors.text, fontFamily: 'Montserrat-SemiBold', fontSize: 14 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  locationText: { flexShrink: 1, color: colors.secondary, fontFamily: 'Montserrat-Regular', fontSize: 10 },
  favorite: { position: 'absolute', top: 4, right: 4, borderRadius: 22 },
});
