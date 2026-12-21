import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { demoCatalog } from '@/data/demo-destinations';
import type { DestinationCatalog } from '@/data/destinations';
import { emptyCatalog, fetchDestinationCatalog } from '@/services/destination-catalog';
import { supabase } from '@/services/supabase-auth';

const catalogMode = process.env.EXPO_PUBLIC_SUROY_CATALOG_MODE;
export const isDemoCatalog = __DEV__ && (catalogMode === 'demo' || (!supabase && catalogMode !== 'live'));

type CatalogState = {
  catalog: DestinationCatalog;
  status: 'loading' | 'ready' | 'error';
};

const CatalogContext = createContext<CatalogState | null>(null);

export function DestinationCatalogProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<CatalogState>(() => isDemoCatalog
    ? { catalog: demoCatalog, status: 'ready' }
    : { catalog: emptyCatalog, status: 'loading' });

  useEffect(() => {
    if (isDemoCatalog) return;

    let mounted = true;
    let request: AbortController | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function refresh() {
      if (request) return;
      request = new AbortController();
      timeout = setTimeout(() => request?.abort(), 8000);
      void fetchDestinationCatalog(request.signal)
        .then((catalog) => { if (mounted) setState({ catalog, status: 'ready' }); })
        .catch(() => { if (mounted) setState((current) => ({ ...current, status: 'error' })); })
        .finally(() => { clearTimeout(timeout); request = undefined; });
    }

    refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      mounted = false;
      subscription.remove();
      clearTimeout(timeout);
      request?.abort();
    };
  }, []);

  return <CatalogContext.Provider value={state}>{children}</CatalogContext.Provider>;
}

export function useDestinationCatalog() {
  const state = useContext(CatalogContext);
  if (!state) throw new Error('useDestinationCatalog requires DestinationCatalogProvider');
  return state;
}
