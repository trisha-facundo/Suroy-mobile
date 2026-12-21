import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Fragment, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { MotionPressable } from '@/components/MotionPressable';
import { LogoutConfirmationModal } from '@/components/LogoutConfirmationModal';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { suroyVisuals } from '@/constants/suroy-visuals';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { useFavorites } from '@/hooks/use-favorites';
import { useAuth } from '@/hooks/use-auth';
import { useProfile } from '@/hooks/use-profile';


const peach = '#FAE9E2';
const terracotta = '#AC4322';
const divider = '#EBE3DC';


type ProfileMenuEntry = {
  title: string;
  subtitle?: string;
  icon: SymbolViewProps['name'];
  href?: '/favorites' | '/edit-profile' | '/about' | '/privacy-policy' | '/change-password' | '/terms-conditions';
};

const profileSections: { title: string; items: ProfileMenuEntry[] }[] = [
  {
    title: 'Account',
    items: [
      {
        title: 'Favorites',
        href: '/favorites',
        icon: { ios: 'heart', android: 'favorite', web: 'favorite' },
      },
      {
        title: 'Edit Profile',
        href: '/edit-profile',
        icon: { ios: 'slider.horizontal.3', android: 'tune', web: 'tune' },
      },
      {
        title: 'Change Password',
        href: '/change-password',
        icon: { ios: 'lock', android: 'lock', web: 'lock' },
      },
    ],
  },
  {
    title: 'Preferences',
    items: [
      {
        title: 'Location Permission',
        subtitle: Platform.OS === 'web' ? 'How to manage browser access' : 'Manage in device settings',
        icon: { ios: 'mappin.circle', android: 'location_on', web: 'location_on' },
      },
    ],
  },
  {
    title: 'App Information',
    items: [
      { title: 'About', href: '/about', icon: { ios: 'info.circle', android: 'info', web: 'info' } },
      {
        title: 'Privacy Policy',
        href: '/privacy-policy',
        icon: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
      },
      {
        title: 'Terms & Conditions',
        href: '/terms-conditions',
        icon: { ios: 'doc.text', android: 'description', web: 'description' },
      },
    ],
  },
];

export default withScreenTransition(ProfileScreen, 0);

function ProfileScreen() {
  const { favoriteIds } = useFavorites();
  const { session, signOut } = useAuth();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  function openAccountAction() {
    if (session) setConfirmingLogout(true);
    else router.navigate('/sign-in');
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <MainScreenBackground />
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, suroyVisuals.title]}>Profile</Text>
          <MotionPressable onPress={openAccountAction} accessibilityRole="button" style={[SuroyPrimaryButton.container, suroyVisuals.button, styles.logout]}>
            {session && <SymbolView
              name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
              size={16}
              tintColor={colors.card}
              accessible={false}
            />}
            <Text style={SuroyPrimaryButton.label}>{session ? 'Logout' : 'Sign In'}</Text>
          </MotionPressable>
        </View>
        <ProfileCard />
        {profileSections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
            <View style={[styles.menu, suroyVisuals.container]}>
              {section.items.map((item, index) => (
                <Fragment key={item.title}>
                  {index > 0 && <View style={styles.divider} />}
                  <ProfileMenuItem
                    {...item}
                    subtitle={session && item.title === 'Favorites' ? `${favoriteIds.length} saved places` : item.subtitle}
                  />
                </Fragment>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      {confirmingLogout && (
        <LogoutConfirmationModal
          onCancel={() => setConfirmingLogout(false)}
          onLogout={signOut}
          onLoggedOut={() => setConfirmingLogout(false)}
        />
      )}
    </SafeAreaView>
  );
}

function ProfileCard() {
  const { profile, photoUrl } = useProfile();
  const { session } = useAuth();
  return (
    <View style={[styles.profileCard, suroyVisuals.container]}>
      <ProfileAvatar initials={profile.initials} photoUrl={photoUrl} />
      <Text style={styles.name}>{profile.fullName}</Text>
      {session && <Text style={styles.email}>{profile.email}</Text>}
      {session && <View style={styles.roleBadge}>
        <Text style={styles.role}>{profile.role}</Text>
      </View>}
    </View>
  );
}

function ProfileMenuItem({ title, subtitle, icon, href }: ProfileMenuEntry) {
  const { requireSession } = useAuth();
  const [showLocationHelp, setShowLocationHelp] = useState(false);
  const isLocationPermission = title === 'Location Permission';
  function open() {
    if (isLocationPermission) {
      if (Platform.OS === 'web') {
        setShowLocationHelp((visible) => !visible);
      } else {
        void Linking.openSettings().catch(() => {
          Alert.alert('Location Permission', 'Open your device settings to manage location access.');
        });
      }
      return;
    }
    if (!href) return;
    if (href === '/favorites' || href === '/edit-profile' || href === '/change-password') {
      requireSession(() => router.push(href));
    } else {
      router.push(href);
    }
  }

  return (
    <MotionPressable onPress={open}
      aria-expanded={isLocationPermission && Platform.OS === 'web' ? showLocationHelp : undefined}
      disabled={!href && !isLocationPermission} accessibilityRole={href ? 'link' : 'button'} style={styles.menuItem}>
      <View style={styles.menuIcon}>
        <SymbolView name={icon} size={20} tintColor={terracotta} accessible={false} />
      </View>
      <View style={styles.menuText}>
        <Text style={styles.menuTitle}>{title}</Text>
        {showLocationHelp ? (
          <Text accessibilityLiveRegion="polite" style={typography.label}>
            Open your browser&rsquo;s site settings for this page. Under Location, choose Allow or Block, then reload the page.
          </Text>
        ) : subtitle && <Text style={typography.label}>{subtitle}</Text>}
      </View>
      <SymbolView
        name={{ ios: 'chevron.right', android: 'chevron_right', web: showLocationHelp ? 'expand_less' : 'chevron_right' }}
        size={18}
        tintColor={colors.secondary}
        accessible={false}
      />
    </MotionPressable>
  );

}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    width: '100%',
    maxWidth: layout.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.gutter,
    paddingTop: layout.topPadding,
    paddingBottom: 28,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20 },
  title: { ...typography.pageTitle, flexShrink: 1 },
  logout: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileCard: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: layout.cardRadius,
    paddingHorizontal: 16,
    paddingVertical: 18,
    gap: 7,
  },
  name: { ...typography.sectionTitle, textAlign: 'center' },
  email: { ...typography.label, textAlign: 'center' },
  roleBadge: {
    maxWidth: '100%',
    backgroundColor: '#FDF1F1',
    borderColor: divider,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: layout.cardRadius,
    paddingHorizontal: 22,
    paddingVertical: 5,
  },
  role: { ...typography.label, color: colors.olive, textAlign: 'center' },
  section: { gap: 8 },
  sectionTitle: typography.sectionTitle,
  menu: { backgroundColor: colors.card, borderRadius: layout.cardRadius },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  menuText: { flex: 1, minWidth: 0, gap: 3 },
  menuTitle: { ...typography.cardTitle, fontSize: 16 },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: layout.cardRadius,
    backgroundColor: peach,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: divider },
});
