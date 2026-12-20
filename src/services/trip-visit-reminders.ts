import type { NotificationResponse } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Coordinates } from '@/data/destinations';
import type { Trip } from '@/data/trips';

type VisitStop = { ownerId: string; tripId: string; destinationId: string };

const reminderKind = 'trip-visit';
// Android keeps the original importance of an existing channel.
const channelId = 'trip-visit-alerts';
const reminderDelaySeconds = 5 * 60;
const arrivalRadiusMeters = 150;
let notificationModule: Promise<typeof import('expo-notifications') | null> | undefined;
let permissionRequest: Promise<void> | undefined;
let reminderQueue = Promise.resolve();
const scheduled = new Set<string>();

function notifications() {
  if (Platform.OS === 'web') return Promise.resolve(null);
  return notificationModule ??= import('expo-notifications').then((api) => {
    api.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
      }),
    });
    return api;
  }).catch(() => null);
}

export function requestVisitReminderPermission() {
  permissionRequest ??= notifications().then(async (api) => {
    if (!api) return;
    if (Platform.OS === 'android') {
      await api.setNotificationChannelAsync(channelId, { name: 'Trip visit reminders', importance: api.AndroidImportance.HIGH });
    }
    const permission = await api.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) await api.requestPermissionsAsync();
  }).catch(() => {}).finally(() => { permissionRequest = undefined; });
  return permissionRequest;
}

export function isNearTripStop(location: Coordinates, stop: Coordinates) {
  const radians = Math.PI / 180;
  const [longitude, latitude] = location;
  const [stopLongitude, stopLatitude] = stop;
  const term = Math.sin((latitude - stopLatitude) * radians / 2) ** 2
    + Math.cos(latitude * radians) * Math.cos(stopLatitude * radians)
    * Math.sin((longitude - stopLongitude) * radians / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, term))) <= arrivalRadiusMeters;
}

function readVisitStop(data: Record<string, unknown> | undefined): VisitStop | undefined {
  if (!data) return;
  const { kind, ownerId, tripId, destinationId } = data;
  if (kind === reminderKind && typeof ownerId === 'string' && typeof tripId === 'string' && typeof destinationId === 'string') {
    return { ownerId, tripId, destinationId };
  }
}

function throughQueue(task: () => Promise<void>) {
  reminderQueue = reminderQueue.then(task).catch(() => {});
}

export function scheduleVisitReminder(stop: VisitStop, name: string) {
  if (Platform.OS === 'web') return;
  const identifier = [reminderKind, stop.ownerId, stop.tripId, stop.destinationId].join(':');
  throughQueue(async () => {
    if (scheduled.has(identifier)) return;
    await permissionRequest;
    const api = await notifications();
    if (!api) return;
    const permission = await api.getPermissionsAsync();
    if (!permission.granted && permission.ios?.status !== api.IosAuthorizationStatus.PROVISIONAL) return;
    const pending = await api.getAllScheduledNotificationsAsync();
    if (!pending.some((request) => request.identifier === identifier)) {
      await api.scheduleNotificationAsync({
        identifier,
        content: {
          title: 'Did you visit this stop?',
          body: `Mark ${name} as visited when you’re done.`,
          data: { kind: reminderKind, ...stop },
        },
        trigger: {
          type: api.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: reminderDelaySeconds, channelId,
        },
      });
    }
    scheduled.add(identifier);
  });
}

export function reconcileVisitReminders(ownerId: string | undefined, trips: readonly Trip[] | undefined) {
  if (Platform.OS === 'web') return;
  throughQueue(async () => {
    const api = await notifications();
    if (!api) return;
    function shouldClear(stop: VisitStop) {
      const trip = trips?.find(({ id }) => id === stop.tripId);
      return stop.ownerId !== ownerId || (trips && (
        !trip || trip.completedAt || !trip.destinationIds.includes(stop.destinationId)
        || trip.visitedDestinationIds.includes(stop.destinationId)
      ));
    }
    const [pending, presented] = await Promise.all([
      api.getAllScheduledNotificationsAsync(),
      api.getPresentedNotificationsAsync().catch(() => []),
    ]);
    await Promise.all([
      ...pending.map(async ({ identifier, content }) => {
        const stop = readVisitStop(content.data);
        if (!stop || !shouldClear(stop)) return;
        await api.cancelScheduledNotificationAsync(identifier);
        scheduled.delete(identifier);
      }),
      ...presented.map(async ({ request: { identifier, content } }) => {
        const stop = readVisitStop(content.data);
        if (!stop || !shouldClear(stop)) return;
        await api.dismissNotificationAsync(identifier);
        scheduled.delete(identifier);
      }),
    ]);
  });
}

export function listenForVisitReminders(ownerId: string, openTrip: (tripId: string) => void) {
  let stopped = false;
  let unsubscribe: (() => void) | undefined;
  void notifications().then((api) => {
    if (!api || stopped) return;
    function onResponse(response: NotificationResponse) {
      if (stopped || !api || response.actionIdentifier !== api.DEFAULT_ACTION_IDENTIFIER) return;
      const stop = readVisitStop(response.notification.request.content.data);
      if (stop?.ownerId !== ownerId) return;
      api.clearLastNotificationResponse();
      openTrip(stop.tripId);
    }
    const subscription = api.addNotificationResponseReceivedListener(onResponse);
    unsubscribe = () => subscription.remove();
    const lastResponse = api.getLastNotificationResponse();
    if (lastResponse) onResponse(lastResponse);
  }).catch(() => {});
  return () => { stopped = true; unsubscribe?.(); };
}
