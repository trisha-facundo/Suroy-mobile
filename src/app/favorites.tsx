import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { FavoriteButton } from '@/components/FavoriteButton';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import type { Destination } from '@/data/destinations';
import { useDestinationCatalog } from '@/hooks/use-destination-catalog';
import { useFavorites } from '@/hooks/use-favorites';

export default withScreenTransition(FavoritesScreen);

function FavoritesScreen() {
  const { catalog: { destinations } } = useDestinationCatalog();
  const { favoriteIds } = useFavorites();
  // Use the shared destination records so saved cards display the same details as discovery.
  const favorites = destinations.filter(({ id }) => favoriteIds.includes(id));
  const count = favorites.length;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('@/assets/images/new-trip-background.svg')}
        contentFit="fill"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safeArea}>
        <FlatList
          data={favorites}
          numColumns={2}
          keyExtractor={(destination) => destination.id}
          renderItem={({ item }) => <FavoriteCard destination={item} />}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Favorites</Text>
              <Text accessibilityLiveRegion="polite" style={styles.subtitle}>
                {count} {count === 1 ? 'destination' : 'destinations'}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25}
                  tintColor={colors.orange}
                  accessible={false}
                />
              </Pressable>
            </View>
          }
          ListEmptyComponent={<EmptyFavorites />}
        />
      </SafeAreaView>
    </View>
  );
}

function FavoriteCard({ destination }: { destination: Destination }) {
  return (
    <View style={styles.card}>
      <Link href={{ pathname: '/destination/[id]', params: { id: destination.id } }} asChild>
        <Pressable style={styles.cardLink}>
          <Image source={destination.image} contentFit="cover" style={styles.photo} />
          <View style={styles.cardText}>
            <Text style={typography.cardTitle}>{destination.name}</Text>
            <Text style={typography.caption}>{destination.location}</Text>
          </View>
        </Pressable>
      </Link>
      <FavoriteButton id={destination.id} name={destination.name} style={styles.favorite} />
    </View>
  );
}

function EmptyFavorites() {
  return (
    <View style={styles.empty}>
      <SymbolView name={{ ios: 'heart', android: 'favorite', web: 'favorite' }}
        size={38} tintColor={colors.orange} accessible={false} />
      <Text accessibilityRole="header" style={typography.sectionTitle}>No favorites yet</Text>
      <Text style={styles.emptyCopy}>Save your favorite destinations and find them here.</Text>
      <Pressable accessibilityRole="button" onPress={() => router.dismissTo('/category')}
        style={SuroyPrimaryButton.container}>
        <Text style={SuroyPrimaryButton.label}>Explore destinations</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  safeArea: { flex: 1 },
  content: {
    width: '100%', maxWidth: layout.maxWidth, flexGrow: 1, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28,
  },
  header: { minHeight: 54, alignItems: 'center', paddingHorizontal: 44, gap: 3, marginBottom: 22 },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.secondary, textAlign: 'center' },
  back: { position: 'absolute', left: 0, top: 0, width: 44, height: 44, justifyContent: 'center' },
  row: { justifyContent: 'space-between', marginBottom: 12 },
  card: {
    width: '48%', borderRadius: layout.cardRadius, backgroundColor: colors.card,
    shadowColor: colors.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.17, shadowRadius: 3,
    elevation: 2,
  },
  cardLink: { padding: 8 },
  photo: { width: '100%', aspectRatio: 1.41, borderRadius: layout.imageRadius, backgroundColor: colors.subtle },
  cardText: { paddingTop: 8, paddingRight: 34, gap: 4, minHeight: 41 },
  favorite: { position: 'absolute', right: 4, bottom: 3 },
  empty: { alignSelf: 'center', alignItems: 'center', paddingVertical: 64, gap: 14 },
  emptyCopy: { ...typography.body, color: colors.secondary, textAlign: 'center' },
});
