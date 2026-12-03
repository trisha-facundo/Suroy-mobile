import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as typography } from '@/constants/theme';

const tabs = [
  { label: 'Home', name: 'home', href: '/', icon: { ios: 'house', android: 'home', web: 'home' } },
  { label: 'Category', name: 'category', href: '/category', icon: { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' } },
  { label: 'Map', name: 'map', href: '/map', icon: { ios: 'map', android: 'map', web: 'map' } },
  { label: 'Trips', name: 'trips', href: '/trips', icon: { ios: 'suitcase', android: 'luggage', web: 'luggage' } },
  { label: 'Profile', name: 'profile', href: '/profile', icon: { ios: 'person', android: 'person', web: 'person' } },
] as const;

export default function AppTabs() {
  const pathname = usePathname();
  const { bottom, left, right } = useSafeAreaInsets();

  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <View style={[styles.bar, suroyVisuals.container, {
        paddingBottom: Math.max(bottom, 12),
        paddingLeft: Math.max(left, 8),
        paddingRight: Math.max(right, 8),
      }]}>
        <View style={styles.tabRow} accessibilityRole="tablist">
          {tabs.map((tab) => {
            const selected = pathname === tab.href;

            return (
              <TabTrigger
                key={tab.name}
                name={tab.name}
                accessibilityRole="tab"
                aria-selected={selected}
                style={styles.tab}>
                <TabLabel label={tab.label} icon={tab.icon} selected={selected} />
              </TabTrigger>
            );
          })}
        </View>
      </View>
      {/* Register every route here, including Explore, which has no visible tab. */}
      <TabList style={styles.routeList}>
        {tabs.map((tab) => (
          <TabTrigger key={tab.name} name={tab.name} href={tab.href} />
        ))}
        <TabTrigger name="explore" href="/explore" />
      </TabList>
    </Tabs>
  );
}

function TabLabel({ label, icon, selected }: {
  label: string;
  icon: SymbolViewProps['name'];
  selected: boolean;
}) {
  return (
    <>
      <View style={[styles.iconBackground, selected && { backgroundColor: colors.orange, borderRadius: 15 }]}>
        <SymbolView name={icon} size={21} tintColor={selected ? colors.card : colors.secondary} />
      </View>
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1, backgroundColor: colors.background },
  slot: { flex: 1 },
  routeList: { display: 'none' },
  bar: {
    flexShrink: 0,
    backgroundColor: colors.navigation,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 9,
  },
  tabRow: { flexDirection: 'row', width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' },
  tab: { flex: 1, minWidth: 0, minHeight: 48, alignItems: 'center', gap: 6 },
  iconBackground: { width: 46, height: 32, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  label: { ...typography.caption, textAlign: 'center' },
  selectedLabel: { ...typography.action, color: colors.orange, fontSize: typography.caption.fontSize },
});
