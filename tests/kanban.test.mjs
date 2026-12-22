import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateTripBudget, nearestDestinationFirst, parsePesoAmount } from '../src/data/trips.ts';
import { screen, nodes } from './mobile-fixture.mjs';

const catalog = destinations => ({
  useDestinationCatalog: () => ({ catalog: { destinations }, status: 'ready' }),
});

function tabs(path, reduced, animations = []) {
  return screen('components/app-tabs.tsx', {
    'expo-router': { usePathname: () => path },
    react: { useRef: () => ({ current: 0 }), useLayoutEffect: fn => fn() },
    'react-native-reanimated': {
      default: { View: 'Animated' }, useReducedMotion: () => reduced,
      useSharedValue: () => ({ set() {} }), useAnimatedStyle: () => ({}),
      Easing: { bezier: () => 'curve' },
      withTiming: (target, config) => animations.push({ target, ...config }),
    },
  }).default();
}

test('#1 #7 onboarding unlocks browsing for guests while private routes stay protected', () => {
  const auth = { session: null, guestOnboardingComplete: false,
    completeGuestOnboarding: () => { auth.guestOnboardingComplete = true; } };
  const deps = { '@/hooks/use-auth': { useAuth: () => auth } };
  const { StartupNavigator } = screen('app/_layout.tsx', deps, 'StartupNavigator');
  const routes = () => nodes(StartupNavigator({ fontsReady: true }))
    .filter(n => n.type === 'Protected' && n.props.guard)
    .flatMap(n => nodes(n.props.children).map(child => child.props.name));
  assert.ok(routes().includes('onboarding'));
  assert.ok(!routes().includes('(tabs)'));
  screen('app/onboarding.tsx', deps).default().props.onComplete();
  const guest = routes();
  for (const name of ['(tabs)', 'destination/[id]']) assert.ok(guest.includes(name));
  for (const name of ['new-trip', 'edit-trip/[id]', 'favorites']) assert.ok(!guest.includes(name));
  const links = nodes(tabs('/', true)).map(n => n.props.href);
  for (const path of ['/', '/category', '/map']) assert.ok(links.includes(path));
});

test('#2 combines category with trimmed, case-insensitive name and location search', () => {
  const places = [
    { category: 'Nature', name: 'Pine trail', location: 'North' },
    { category: 'Nature', name: 'Falls', location: 'Pine valley' },
    { category: 'Culture', name: 'Pine museum', location: 'North' },
    { category: 'Nature', name: 'Lake', location: 'South' },
  ];
  const view = screen('app/(tabs)/category.tsx', {
    'expo-router': { useLocalSearchParams: () => ({ category: ' NATURE ' }) },
    '@/hooks/use-destination-catalog': catalog(places),
    react: { useState: v => [v === '' ? ' PiNe ' : v, () => {}] },
  }).default();
  assert.deepEqual(nodes(view).find(n => n.type === 'FlatList').props.data, places.slice(0, 2));
});

test('#3 location is opt-in and denied permission prevents tracking', async () => {
  let prompts = 0;
  let watches = 0;
  const { useMapLocation } = screen('hooks/use-map-location.ts', {
    'expo-location': {
      requestForegroundPermissionsAsync: async () => { prompts++; return { granted: false }; },
      hasServicesEnabledAsync: async () => true,
      watchPositionAsync: async () => { watches++; },
    },
  });
  const location = useMapLocation();
  assert.equal(prompts, 0);
  let result;
  await location.start(undefined, false, value => { result = value; });
  assert.equal(prompts, 1);
  assert.match(result.error, /allow location/i);
  assert.equal(watches, 0);
});

function transportationCards() {
  const { mapDestinationCatalog } = screen('services/destination-catalog.ts');
  const [place] = mapDestinationCatalog([{ id: '20', name: 'Park', transportation: [
    { transportation_type: 'Bus', fare_min_php: '20', fare_max_php: '30', estimated_minutes: '25',
      boarding_location: 'Terminal', instructions: 'Gate 2' },
    { transportation_type: 'Shuttle', fare_min_php: 0, estimated_minutes: 10 },
  ] }]).destinations;
  const { TransportationDetails } = screen('app/destination/[id].tsx', {}, 'TransportationDetails');
  return nodes(TransportationDetails({ options: place.transportation }));
}

test('#10 all available transportation modes appear in destination details', () => {
  const cards = transportationCards();
  assert.deepEqual(cards.filter(n => n.props.accessibilityRole === 'header').map(n => n.props.children),
    ['Bus', 'Shuttle']);
});

test('#4 each mode displays its own fare, duration and boarding details', () => {
  const cards = transportationCards();
  assert.deepEqual(cards.filter(n => n.props.label).map(n => n.props.value),
    ['₱20–₱30', '25 min', 'Terminal', 'Gate 2', '₱0', '10 min']);
});

test('#5 cancelling leaves a trip intact and double confirmation deletes only once', async () => {
  const { DeleteTripConfirmationModal } = screen('components/DeleteTripConfirmationModal.tsx');
  let closed = 0;
  let deleted = 0;
  const open = () => nodes(DeleteTripConfirmationModal({
    visible: true, tripName: 'Weekend', onCancel: () => closed++, onConfirm: () => deleted++,
  }));
  open().find(n => n.props.accessibilityLabel === 'cancel').props.onPress();
  assert.equal(deleted, 0);
  assert.equal(closed, 1);
  const confirm = open().find(n => n.props.accessibilityLabel === 'Delete trip').props.onPress;
  await Promise.all([confirm(), confirm()]);
  assert.equal(deleted, 1);
  assert.equal(closed, 2);
});

test('#5 back cannot dismiss a pending deletion and a failed deletion can be retried', async () => {
  const { DeleteTripConfirmationModal } = screen('components/DeleteTripConfirmationModal.tsx');
  let closed = 0;
  let attempts = 0;
  const modal = DeleteTripConfirmationModal({
    visible: true, tripName: 'Weekend', onCancel: () => closed++,
    async onConfirm() { if (++attempts === 1) throw new Error('Offline'); },
  });
  const confirm = nodes(modal).find(n => n.props.accessibilityLabel === 'Delete trip').props.onPress;
  const pending = confirm();
  modal.props.onRequestClose();
  await pending;
  assert.equal(closed, 0);
  await confirm();
  assert.equal(attempts, 2);
  assert.equal(closed, 1);
});

test('#6 group estimates preserve centavos when compared with a shared limit', () => {
  const limit = parsePesoAmount('₱1,000.50');
  const estimate = estimateTripBudget([{ entranceFee: 100.25, transportation: [{ fareMin: 50 }] }], 4);
  assert.equal(estimate.total, 601);
  assert.equal(limit - estimate.total, 399.5);
});

test('#8 origin selects the nearest stop and estimates include listed fares for both stops', () => {
  const places = new Map([
    ['north', { coordinates: [123, 11], transportation: [{ fareMin: 30 }] }],
    ['south', { coordinates: [123, 10], transportation: [{ fareMin: 10 }, { fareMin: 20 }] }],
  ]);
  const order = nearestDestinationFirst([...places.keys()], places, [123, 10.1]);
  assert.deepEqual(order, ['south', 'north']);
  assert.equal(estimateTripBudget(order.map(id => places.get(id)), 2).fares, 80);
});

test('#9 navigation session belongs to the tab layout and retains the target on re-render', () => {
  const state = [];
  let index;
  const { MapNavigationProvider } = screen('hooks/use-map-navigation.tsx', {
    react: { useState() {
      const i = index++;
      return [state[i], next => { state[i] = typeof next === 'function' ? next(state[i]) : next; }];
    } },
    '@/hooks/use-auth': { useAuth: () => ({ session: null }) },
    '@/hooks/use-destination-catalog': catalog([{ id: 'park', coordinates: [123, 10] }]),
    '@/hooks/use-map-location': { useMapLocation: () => ({ stop() {} }) },
    '@/hooks/use-driving-route': { useDrivingRoute: () => null },
  });
  const layout = screen('app/(tabs)/_layout.tsx', {
    '@/hooks/use-map-navigation': { MapNavigationProvider },
    '@/components/app-tabs': { __esModule: true, default: 'Tabs' },
  }).default();
  assert.equal(layout.type, MapNavigationProvider);
  assert.equal(layout.props.children.type, 'Tabs');
  const render = () => { index = 0; return layout.type(layout.props).props.value; };
  render().setDirectionsTo('park');
  assert.equal(render().targetId, 'park');
  render().stopDirections();
  assert.equal(render().targetId, undefined);
});

test('#11 tab changes animate the indicator and scene unless reduced motion is enabled', () => {
  const animations = [];
  tabs('/map', true, animations);
  assert.equal(animations.length, 0);
  tabs('/map', false, animations);
  assert.deepEqual(animations.map(a => a.target), [2, 0]);
  assert.ok(animations.every(a => a.duration > 0 && a.easing === 'curve'));
});
