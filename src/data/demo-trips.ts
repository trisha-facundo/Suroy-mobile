import type { Trip } from './trips';

export const demoTrips: Trip[] = [
  { id: '1', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['waterfall', 'mount-megatong'], visitedDestinationIds: [], completedAt: null },
  { id: '2', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['beach', 'forest'], visitedDestinationIds: [], completedAt: null },
];
