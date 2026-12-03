import { createContext, useContext, useState, type PropsWithChildren } from 'react';

const initialProfile = {
  initials: 'rn',
  fullName: 'Fullname',
  email: 'email@gmail.com',
  role: 'Traveler',
};

type ProfileContextValue = {
  profile: typeof initialProfile;
  updateName: (name: string) => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: PropsWithChildren) {
  const [fullName, updateName] = useState(initialProfile.fullName);

  return (
    <ProfileContext.Provider value={{ profile: { ...initialProfile, fullName }, updateName }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile requires ProfileProvider');
  return value;
}
