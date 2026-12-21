import { Image } from 'expo-image';
import { Link, router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyPrimaryButton, SuroyType as typography } from '@/constants/theme';

const variants = {
  'sign-in': {
    heading: 'LOG IN TO YOUR ACCOUNT', action: 'Sign In', prompt: 'Don’t have an account?',
    linkLabel: 'Sign up', href: '/create-account', fieldGap: 20, submitGap: 35, footerInset: 14,
    glow: require('@/assets/images/sign-in/glow.svg'),
  },
  'sign-up': {
    heading: 'CREATE AN ACCOUNT', action: 'Sign Up', prompt: 'Already have an account?',
    linkLabel: 'Sign in', href: '/sign-in', fieldGap: 10, submitGap: 29, footerInset: 0,
    glow: require('@/assets/images/sign-up-glow.svg'),
  },
} as const satisfies Record<string, { heading: string; action: string; prompt: string; linkLabel: string; href: Href; fieldGap: number; submitGap: number; footerInset: number; glow: number }>;

export function AccountScreen({ variant, children, message, onSubmit, submitting }: {
  variant: keyof typeof variants;
  children: ReactNode;
  message: string;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const { heading, action, prompt, linkLabel, href, fieldGap, submitGap, footerInset, glow } = variants[variant];
  const paddingTop = Math.max(12, Math.min(110, height * 0.129) - top);

  function continueAsGuest() {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
        <Image source={glow} style={styles.glow} contentFit="fill" />
        <View style={[styles.mountainFrame, { top: 315 + (height - 852) * 0.25 }]}>
          <Image source={require('@/assets/images/sign-in/mountains.png')} style={styles.mountains} contentFit="fill" />
        </View>
      </View>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop }]}>
            <View accessible accessibilityLabel="Suroy" style={styles.brand}>
              <Text aria-hidden style={styles.monogram}>S</Text>
              <Text aria-hidden style={styles.wordmark}>Suroy</Text>
            </View>
            <Text accessibilityRole="header" style={styles.heading}>{heading}</Text>
            <View style={{ gap: fieldGap }}>{children}</View>
            <Pressable accessibilityRole="button" accessibilityLabel={action} accessibilityState={{ busy: submitting }} disabled={submitting} onPress={onSubmit} style={[styles.submit, { marginTop: submitGap }, submitting && styles.disabled]}>
              <Text style={styles.buttonText}>{submitting ? 'PLEASE WAIT…' : action.toUpperCase()}</Text>
            </Pressable>
            {message ? <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text> : null}
            <View style={[styles.footer, { paddingRight: footerInset }]}>
              <Text style={styles.footerText}>{prompt}</Text>
              <Link href={href} replace asChild>
                <Pressable disabled={submitting} style={styles.footerLink}>
                  <Text style={[styles.footerText, styles.footerLinkText]}>{linkLabel}</Text>
                </Pressable>
              </Link>
            </View>
            <Pressable accessibilityRole="button" onPress={continueAsGuest} disabled={submitting} style={[suroyVisuals.glass, styles.guestButton]}>
              <Text style={styles.footerText}>Continue as guest</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function AccountField(props: ComponentProps<typeof TextInput>) {
  return <TextInput autoCorrect={false} placeholderTextColor="#757575" {...props} style={[suroyVisuals.glass, styles.input]} />;
}

export const accountEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: '#FAE9E9' },
  flex: { flex: 1 },
  glow: { position: 'absolute', left: '50%', marginLeft: -601, top: -561, width: 1364.63, height: 1867 },
  mountainFrame: { position: 'absolute', left: '50%', marginLeft: -223.5, width: 626, height: 676, overflow: 'hidden' },
  mountains: { position: 'absolute', left: -68.61, top: 174.48, width: 1200.73, height: 676.27, transform: [{ scaleX: -1 }] },
  content: { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: 32 },
  brand: { height: 162, alignItems: 'center', marginBottom: 45 },
  monogram: { marginTop: 7, fontFamily: 'NicoMoji', fontSize: 128, lineHeight: 128, color: colors.card, textAlign: 'center', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1, textShadowColor: '#00000040' },
  wordmark: { position: 'absolute', top: 106, fontFamily: 'Pacifico', fontSize: 32, lineHeight: 56, color: '#DD7649', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1, textShadowColor: '#00000040' },
  heading: { ...typography.cardTitle, color: '#202321', lineHeight: 18, textAlign: 'center', marginBottom: 45 },
  input: { fontFamily: 'Montserrat-Medium', fontSize: 14, color: colors.text, minHeight: 44, borderRadius: 10, paddingHorizontal: 22, paddingVertical: 8, backgroundColor: '#FFFFFF1A', borderColor: '#FFFFFF', boxShadow: '0px 1px 4px #0000000D' },
  submit: { ...SuroyPrimaryButton.container, ...suroyVisuals.button, minHeight: 46, borderRadius: 10, alignItems: 'center', backgroundColor: '#DF6D41' },
  buttonText: { ...SuroyPrimaryButton.label, fontSize: 14 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 4 },
  footerText: { ...typography.cardTitle, color: '#202321', lineHeight: 18 },
  footerLink: { minHeight: 40, justifyContent: 'center' },
  footerLinkText: { color: '#A74625' },
  guestButton: { alignSelf: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 16, borderRadius: layout.cardRadius },
  message: { ...typography.body, textAlign: 'center', marginTop: 12 },
  disabled: { opacity: 0.65 },
});
