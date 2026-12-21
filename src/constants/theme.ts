/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

export const SuroyColors = {
  background: '#F9E8E8',
  card: '#FFFFFF',
  navigation: '#FAFAF8',
  text: '#343A36',
  secondary: '#666B66',
  orange: '#E66C3C',
  olive: '#A5A744',
  dot: '#CEB88B',
  subtle: '#EEEFEB',
} as const;

export const SuroyType = {
  pageTitle: { fontFamily: 'Montserrat-Bold', fontSize: 32, color: SuroyColors.olive },
  sectionTitle: { fontFamily: 'Montserrat-Bold', fontSize: 20, color: SuroyColors.text },
  cardTitle: { fontFamily: 'Montserrat-SemiBold', fontSize: 14, color: SuroyColors.text },
  body: { fontFamily: 'Montserrat-Regular', fontSize: 12, color: SuroyColors.text },
  caption: { fontFamily: 'Montserrat-Regular', fontSize: 11, color: SuroyColors.secondary },
  label: { fontFamily: 'Montserrat-Medium', fontSize: 12, color: SuroyColors.secondary },
  action: { fontFamily: 'Montserrat-SemiBold', fontSize: 12, color: SuroyColors.text },
} as const;

export const SuroyLayout = {
  gutter: 24,
  topPadding: 22,
  maxWidth: 520,
  cardRadius: 11,
  imageRadius: 7,
} as const;

export const SuroyPrimaryButton = {
  container: {
    minHeight: 36,
    paddingVertical: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: SuroyColors.orange,
    borderRadius: SuroyLayout.cardRadius,
  },
  label: { ...SuroyType.action, color: SuroyColors.card },
} as const;
