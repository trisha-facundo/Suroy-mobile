import { createContext, useContext, useState, type PropsWithChildren } from 'react';

import { useAuth } from './use-auth';

const initialProfile = {
  initials: 'G',
  fullName: 'Guest',
  email: '',
  role: 'Traveler',
};

type ProfileContextValue = {
  profile: typeof initialProfile;
  updateName: (name: string) => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: PropsWithChildren) {
  const { session } = useAuth();
  const [draft, setDraft] = useState<{ id: string; name: string }>();
  const user = session?.user;
  // Profile edits are local and belong to the current account only.
  if (draft && draft.id !== user?.id) setDraft(undefined);

  let fullName = initialProfile.fullName;
  if (user) {
    const accountName = draft?.id === user.id ? draft.name : user.name;
    fullName = accountName || user.email;
  }

  const initials = fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  function updateName(name: string) {
    if (user) setDraft({ id: user.id, name });
  }

  return (
    <ProfileContext.Provider value={{ profile: { ...initialProfile, initials, fullName, email: user?.email ?? initialProfile.email }, updateName }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile requires ProfileProvider');
  return value;
}
