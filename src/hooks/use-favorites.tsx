import { createContext, useContext, type PropsWithChildren } from 'react';
import { Alert } from 'react-native';

import { fetchFavoriteIds, saveFavorite } from '@/services/personal-data';

import { useAccountRecords } from './use-account-records';
import { useAuth } from './use-auth';
import { isDemoCatalog } from './use-destination-catalog';

type Favorites = {
  favoriteIds: readonly string[];
  toggleFavorite: (id: string) => void;
};

const FavoritesContext = createContext<Favorites | null>(null);
const emptyFavorites: readonly string[] = [];

export function FavoritesProvider({ children }: PropsWithChildren) {
  const { session, requireSession } = useAuth();
  const userId = session?.user.id;
  const records = useAccountRecords(userId, emptyFavorites, isDemoCatalog ? undefined : fetchFavoriteIds);

  function toggleFavorite(id: string) {
    const removing = userId ? records.currentValue(userId).includes(id) : false;

    // Remember whether this press meant to add or remove before opening Sign In.
    requireSession(({ user }) => {
      void records.mutate(user.id,
        (ids) => removing ? ids.filter((item) => item !== id) : ids.includes(id) ? ids : [...ids, id],
        (ownerId, signal) => saveFavorite(ownerId, id, !removing, signal),
        true,
      ).catch(() => {
        if (records.isCurrentOwner(user.id)) Alert.alert('Could not save changes. Please try again.');
      });
    });
  }

  return <FavoritesContext.Provider value={{ favoriteIds: records.value, toggleFavorite }}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites requires FavoritesProvider');
  return value;
}
