import type { Destination, DestinationCatalog } from './destinations';

const fixtures: Destination[] = [
  {
    id: 'waterfall',
    name: 'Waterfall Trail',
    category: 'Nature',
    location: 'Sample location',
    description: 'A sample nature stop with a forest trail and a view of the falls.',
    image: require('@/assets/images/home/waterfall.jpg'),
  },
  {
    id: 'mount-megatong',
    name: 'Mount Megatong',
    category: 'Adventure',
    location: 'Sitio Talos, Brgy. San Jose',
    coordinates: [125.5494, 7.5886],
    drivingAccess: { name: 'Lantawan ni Bakoko trailhead', coordinates: [125.58247, 7.57054] },
    description: 'Mount Megatong is considered a moderate hike that covers 6.1 mi, with an elevation gain of 1,633 ft. It takes about 3.5\u20134 hr to complete.',
    image: require('@/assets/images/home/mountain.jpg'),
    activity: 'Hiking',
  },
  {
    id: 'beach',
    name: 'Coastal Retreat',
    category: 'Resorts',
    location: 'Sample location',
    description: 'A sample shoreline stop for taking in the sea views.',
    image: require('@/assets/images/home/beach.jpg'),
  },
  {
    id: 'forest',
    name: 'Forest Walk',
    category: 'Nature',
    location: 'Sample location',
    description: 'A sample woodland stop with shaded paths and trees.',
    image: require('@/assets/images/home/forest.jpg'),
  },
  {
    id: 'lake',
    name: 'Lakeside View',
    category: 'Nature',
    location: 'Sample location',
    description: 'A sample lookout with a view across the lake.',
    image: require('@/assets/images/category/lake.jpg'),
  },
  {
    id: 'valley',
    name: 'Valley Overlook',
    category: 'Adventure',
    location: 'Sample location',
    description: 'A sample viewpoint overlooking the valley and surrounding hills.',
    image: require('@/assets/images/category/valley.jpg'),
  },
];

const destinations = fixtures.map((place) => ({ ...place, tripEntranceFee: 40 }));
const featuredDestination = destinations[1];
const popularPlaces = destinations.filter(({ id }) => ['waterfall', 'beach', 'forest'].includes(id));

export const demoCatalog: DestinationCatalog = {
  destinations,
  featuredDestinations: [featuredDestination],
  popularPlaces,
  tripPlaces: [popularPlaces[0], featuredDestination, ...popularPlaces.slice(1)],
};
