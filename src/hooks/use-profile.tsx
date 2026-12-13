import type { ImagePickerAsset } from 'expo-image-picker';
import { createContext, useContext, type PropsWithChildren } from 'react';

import { getProfilePhotoUrl, saveProfilePhoto } from '@/data/profile-photo';
import { fetchProfileName, saveProfileName } from '@/services/personal-data';

import { useAccountRecords } from './use-account-records';
import { useAuth } from './use-auth';
import { isDemoCatalog } from './use-destination-catalog';

const initialProfile = {
  initials: 'G',
  fullName: 'Guest',
  email: '',
  role: 'Traveler',
};

type ProfileContextValue = {
  profile: typeof initialProfile;
  photoUrl: string | null;
  updateName: (name: string) => Promise<void>;
  updatePhoto: (asset: ImagePickerAsset) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const user = session?.user;
  const records = useAccountRecords(user?.id, undefined, isDemoCatalog ? undefined : fetchProfileName);
  const photo = useAccountRecords<string | null>(user?.id, null, getProfilePhotoUrl, 60_000);

  let fullName = initialProfile.fullName;
  if (user) {
    const accountName = records.value ?? user.name;
    fullName = accountName || user.email;
  }

  const initials = fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  async function updateName(name: string) {
    if (!user) throw new Error('Account changed.');
    await records.mutate(user.id, () => name, (ownerId, signal) => saveProfileName(ownerId, name, signal));
  }

  async function updatePhoto(asset: ImagePickerAsset) {
    if (!user) throw new Error('Sign in again to update your profile.');
    await photo.mutate(user.id, (current) => current, (ownerId, signal) => saveProfilePhoto(ownerId, asset, signal));
  }

  return (
    <ProfileContext.Provider value={{
      profile: { ...initialProfile, initials, fullName, email: user?.email ?? initialProfile.email },
      photoUrl: photo.value,
      updateName,
      updatePhoto,
    }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile requires ProfileProvider');
  return value;
}
