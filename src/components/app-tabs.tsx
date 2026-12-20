import { usePathname } from 'expo-router';
import { TabList, Tabs, TabSlot, TabTrigger } from 'expo-router/ui';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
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

const tabPillWidth = 46;
const tabSlideDistance = 12;

export default function AppTabs() {
  const pathname = usePathname();
  const { bottom, left, right } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const activeIndex = tabs.findIndex((tab) => tab.href === pathname);
  const sceneIndex = pathname === '/explore' ? tabs.length : activeIndex;
  const previousIndex = useRef(sceneIndex);
  const [rowWidth, setRowWidth] = useState(0);
  const tabWidth = rowWidth / tabs.length;
  const pillIndex = useSharedValue(Math.max(0, activeIndex));
  const offset = useSharedValue(0);
  const transitionStyle = useAnimatedStyle(() => ({
    opacity: 1 - 0.28 * (Math.abs(offset.get()) / tabSlideDistance),
    transform: [{ translateX: offset.get() }],
  }));
  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (pillIndex.get() + 0.5) * tabWidth - tabPillWidth / 2 }],
  }));

  useLayoutEffect(() => {
    if (sceneIndex < 0 || sceneIndex === previousIndex.current) return;
    const previous = previousIndex.current;
    previousIndex.current = sceneIndex;
    if (previous < 0 || reducedMotion) {
      if (activeIndex >= 0) pillIndex.set(activeIndex);
      offset.set(0);
      return;
    }

    const timing = { duration: 280, easing: Easing.bezier(0.2, 0.75, 0.2, 1) };
    if (activeIndex >= 0) pillIndex.set(withTiming(activeIndex, timing));
    if (Platform.OS !== 'web') {
      offset.set(sceneIndex > previous ? tabSlideDistance : -tabSlideDistance);
      offset.set(withTiming(0, timing));
    }
  }, [activeIndex, offset, pillIndex, reducedMotion, sceneIndex]);

  return (
    <Tabs style={styles.tabs}>
      <Animated.View style={[styles.slot, transitionStyle]}>
        <TabSlot style={styles.slot} />
      </Animated.View>
      <View style={[styles.bar, suroyVisuals.container, {
        paddingBottom: Math.max(bottom, 12),
        paddingLeft: Math.max(left, 8),
        paddingRight: Math.max(right, 8),
      }]}>
        <View style={styles.tabRow} accessibilityRole="tablist"
          onLayout={({ nativeEvent }) => setRowWidth(nativeEvent.layout.width)}>
          {activeIndex >= 0 && rowWidth > 0 && (
            <Animated.View pointerEvents="none" style={[styles.activePill, pillStyle]} />
          )}
          {tabs.map((tab, index) => {
            const selected = activeIndex === index;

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
      <View style={styles.iconBackground}>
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
  activePill: { position: 'absolute', top: 0, left: 0, width: tabPillWidth, height: 32, borderRadius: 15, backgroundColor: colors.orange },
  iconBackground: { width: tabPillWidth, height: 32, justifyContent: 'center', alignItems: 'center' },
  label: { ...typography.caption, textAlign: 'center' },
  selectedLabel: { ...typography.action, color: colors.orange, fontSize: typography.caption.fontSize },
});
