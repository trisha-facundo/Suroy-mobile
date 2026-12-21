import type { ImageSource } from 'expo-image';

export type Coordinates = [longitude: number, latitude: number];

export type TransportationOption = {
  type?: string;
  fareMin?: number;
  fareMax?: number;
  minutes?: number;
  boardingLocation?: string;
  instructions?: string;
};

export type Destination = {
  id: string;
  name: string;
  category: string;
  location: string;
  coordinates?: Coordinates;
  drivingAccess?: { name: string; coordinates: Coordinates };
  featured?: boolean;
  description: string;
  image?: ImageSource | number;
  activity?: string;
  entranceFee?: number;
  tripEntranceFee?: number;
  operatingHours?: string;
  facilities?: string;
  contactInformation?: string;
  transportation?: readonly TransportationOption[];
};

export type DestinationCatalog = {
  destinations: readonly Destination[];
  featuredDestinations: readonly Destination[];
  popularPlaces: readonly Destination[];
  tripPlaces: readonly Destination[];
};

export const unavailable = 'Not available';

const peso = '\u20B1';

export function formatEntranceFee(amount: number | undefined) {
  return amount === undefined ? unavailable : `${peso}${amount}/person`;
}

export function formatFare({ fareMin, fareMax }: TransportationOption) {
  if (fareMin === undefined && fareMax === undefined) return unavailable;
  if (fareMin === undefined) return `Up to ${peso}${fareMax}`;
  if (fareMax !== undefined && fareMax !== fareMin) return `${peso}${fareMin}–${peso}${fareMax}`;
  return `${peso}${fareMin}`;
}
