import { createContext, useContext, useState, type PropsWithChildren } from 'react';

type Favorites = {
  favoriteIds: readonly string[];
  toggleFavorite: (id: string) => void;
};

const FavoritesContext = createContext<Favorites | null>(null);

export function FavoritesProvider({ children }: PropsWithChildren) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  function toggleFavorite(id: string) {
    setFavoriteIds((ids) => ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]);
  }

  return <FavoritesContext.Provider value={{ favoriteIds, toggleFavorite }}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const value = useContext(FavoritesContext);
  if (!value) throw new Error('useFavorites requires FavoritesProvider');
  return value;
}
