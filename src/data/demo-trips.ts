import type { Trip } from '@/hooks/use-trips';

export const demoTrips: Trip[] = [
  { id: '1', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['waterfall', 'mount-megatong'] },
  { id: '2', name: 'Trip Name', date: 'Date', budget: 200, destinationIds: ['beach', 'forest'] },
];
