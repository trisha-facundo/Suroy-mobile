import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { MotionPressable } from '@/components/MotionPressable';
import { SuroyColors as colors } from '@/constants/theme';
import { useFavorites } from '@/hooks/use-favorites';

export function FavoriteButton({ id, name, style }: { id: string; name: string; style?: StyleProp<ViewStyle> }) {
  const { favoriteIds, toggleFavorite } = useFavorites();
  const selected = favoriteIds.includes(id);

  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={selected ? `Remove ${name} from favorites` : `Save ${name} to favorites`}
      accessibilityState={{ selected }}
      onPress={() => toggleFavorite(id)}
      style={[styles.button, style]}>
      {selected ? (
        <Image accessible={false} source={require('@/assets/images/favorite-filled.svg')} style={styles.icon} />
      ) : (
        <SymbolView
          name={{ ios: 'heart', android: 'favorite', web: 'favorite' }}
          size={18}
          tintColor={colors.orange}
          accessible={false}
        />
      )}
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 18, height: 18 },
});
