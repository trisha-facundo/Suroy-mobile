import { useAuth } from './use-auth';
import { createContext, useContext, useState, type PropsWithChildren } from 'react';

type Favorites = {
  favoriteIds: readonly string[];
  toggleFavorite: (id: string) => void;
};

const FavoritesContext = createContext<Favorites | null>(null);

export function FavoritesProvider({ children }: PropsWithChildren) {
  const { session, requireSession } = useAuth();
  const userId = session?.user.id;
  const [favorites, setFavorites] = useState<{ userId: string; ids: string[] }>();
  const favoriteIds = userId && userId === favorites?.userId ? favorites.ids : [];

  // Clear the local cache on sign-out or when switching to another account.
  if (favorites && favorites.userId !== userId) setFavorites(undefined);

  function toggleFavorite(id: string) {
    const removing = favoriteIds.includes(id);

    // Remember whether this press meant to add or remove before opening Sign In.
    requireSession(({ user }) => {
      setFavorites((saved) => {
        const ids = saved?.userId === user.id ? saved.ids : [];
        if (removing) return { userId: user.id, ids: ids.filter((item) => item !== id) };
        return { userId: user.id, ids: ids.includes(id) ? ids : [...ids, id] };
      });
    });
  }

  return <FavoritesContext.Provider value={{ favoriteIds, toggleFavorite }}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites requires FavoritesProvider');
  return value;
}
