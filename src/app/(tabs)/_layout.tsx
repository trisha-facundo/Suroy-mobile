import AppTabs from '@/components/app-tabs';
import { MapNavigationProvider } from '@/hooks/use-map-navigation';

export default function TabsLayout() {
  return (
    <MapNavigationProvider>
      <AppTabs />
    </MapNavigationProvider>
  );
}
