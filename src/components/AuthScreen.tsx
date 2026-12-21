import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import {
  ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import Animated, {
  FadeIn, FadeInUp, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyLayout as layout, SuroyType as type } from '@/constants/theme';
import { useAuth, type AuthFailureCode } from '@/hooks/use-auth';

const orange = '#DD7649';

export function AuthScreen({ mode }: { mode: 'signIn' | 'signUp' }) {
  const { authenticate, available } = useAuth();
  const register = mode === 'signUp';
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const buttonStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const [fullName, setFullName] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  // The ref blocks repeated taps before React renders the disabled button.
  const submitting = useRef(false);
  const [verificationRequired, setVerificationRequired] = useState(false);

  const enter = (delay: number) => reduced ? FadeIn.duration(120) : FadeInUp.duration(340).delay(delay);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function submit() {
    if (submitting.current || verificationRequired) return;
    const address = email.trim();
    const name = fullName.trim();
    const missingRequiredField = !address || !password || (register && (!name || !confirmation));
    if (missingRequiredField) {
      setFeedback(register
        ? 'Enter your full name, email, password, and confirmation.'
        : 'Enter your email and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setFeedback('Enter a valid email address.');
      return;
    }
    if (register && password !== confirmation) {
      setFeedback('Passwords do not match.');
      return;
    }
    if (!available) {
      setPassword('');
      setConfirmation('');
      setFeedback('Account access is unavailable in this build.');
      return;
    }

    submitting.current = true;
    setBusy(true);
    setFeedback('');
    Keyboard.dismiss();
    try {
      const result = await authenticate(register
        ? { mode: 'signUp', email: address, password, fullName: name }
        : { mode: 'signIn', email: address, password });
      if (result === 'verification-required') {
        setVerificationRequired(true);
        setFeedback('Check your email to confirm your account, then return to Sign In.');
      }
    } catch (error) {
      setFeedback(getAuthError(error, register));
    } finally {
      submitting.current = false;
      setBusy(false);
      setPassword('');
      setConfirmation('');
    }
  }

  function switchAuthScreen() {
    // Stay inside the auth flow so a pending trip or favorite action is kept.
    if (!register) {
      router.push('/sign-up');
      return;
    }
    if (router.canGoBack()) router.dismissTo('/sign-in');
    else router.replace('/sign-in');
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
        <Image source={require('@/assets/images/new-trip-background.svg')} contentFit="fill" style={StyleSheet.absoluteFill} />
        <Image source={require('@/assets/images/suroy-bg.png')} contentFit="contain"
          contentPosition="bottom center" style={styles.mountain} />
      </View>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, register && styles.registrationContent]}>
            <Pressable onPress={goBack} accessibilityLabel="Go back" accessibilityRole="button" style={styles.back}>
              <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                size={24} tintColor={orange} />
            </Pressable>
            <Animated.View entering={Platform.OS === 'web' || reduced ? FadeIn.duration(120) : ZoomIn.duration(420).withInitialValues({
              transform: [{ scale: 0.96 }],
            })} style={styles.logo} accessibilityLabel="Suroy">
              <Text style={styles.mark}>S</Text>
              <Text style={styles.word}>Suroy</Text>
            </Animated.View>
            <Animated.Text entering={enter(60)} style={styles.heading} accessibilityRole="header">
              {register ? 'CREATE AN ACCOUNT' : 'LOG IN TO YOUR ACCOUNT'}
            </Animated.Text>
            {register && (
              <Animated.View entering={enter(105)} style={[suroyVisuals.glass, styles.field]}>
                <TextInput accessibilityLabel="Full name" style={styles.input} placeholder="full name"
                  placeholderTextColor={colors.secondary} value={fullName} onChangeText={setFullName}
                  autoCapitalize="words" autoCorrect={false} autoComplete="name" editable={!busy} />
              </Animated.View>
            )}
            <Animated.View entering={enter(register ? 125 : 115)} style={[suroyVisuals.glass, styles.field]}>
              <TextInput accessibilityLabel="Email" style={styles.input} placeholder="email"
                placeholderTextColor={colors.secondary} value={email} onChangeText={setEmail}
                inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy} />
            </Animated.View>
            <Animated.View entering={enter(155)}>
              <PasswordInput label="Password" value={password} onChange={setPassword} disabled={busy}
                autoComplete={register ? 'new-password' : 'current-password'}
                onSubmit={register ? undefined : submit} />
            </Animated.View>
            {register && (
              <Animated.View entering={enter(175)}>
                <PasswordInput label="Confirm password" value={confirmation} onChange={setConfirmation}
                  autoComplete="new-password" disabled={busy} onSubmit={submit} />
              </Animated.View>
            )}
            {feedback !== '' && <Text accessibilityRole="alert" style={styles.feedback}>{feedback}</Text>}
            <Animated.View entering={enter(195)} style={buttonStyle}>
              <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy || verificationRequired }}
                accessibilityLabel={register ? 'Sign up' : 'Sign in'}
                disabled={busy || verificationRequired} onPress={submit}
                onPressIn={() => { if (!reduced) scale.set(withTiming(0.97, { duration: 110 })); }}
                onPressOut={() => scale.set(withTiming(1, { duration: reduced ? 0 : 130 }))}
                style={[styles.submit, suroyVisuals.button]}>
                {busy ? <ActivityIndicator color={colors.card} /> :
                  <Text style={styles.submitLabel}>{register ? 'SIGN UP' : 'SIGN IN'}</Text>}
              </Pressable>
            </Animated.View>
            <Animated.Text entering={enter(235)} style={styles.prompt}>
              {register ? 'Already have an account? ' : "Don't have an account? "}
              <Text accessibilityRole="link" style={[styles.link, register && styles.registrationLink]} onPress={switchAuthScreen}>{register ? 'Sign in' : 'Sign up'}</Text>
            </Animated.Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function PasswordInput({ label, value, onChange, autoComplete, disabled, onSubmit }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'new-password' | 'current-password';
  disabled: boolean;
  onSubmit?: () => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={[suroyVisuals.glass, styles.field]}>
      <TextInput accessibilityLabel={label} style={styles.input} placeholder={label.toLowerCase()}
        placeholderTextColor={colors.secondary} value={value} onChangeText={onChange}
        secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete={autoComplete}
        editable={!disabled} onSubmitEditing={onSubmit} />
      <Pressable style={styles.eye} accessibilityRole="button"
        accessibilityLabel={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onPress={() => setVisible((shown) => !shown)}>
        <SymbolView name={visible ? { ios: 'eye', android: 'visibility', web: 'visibility' } :
          { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }} size={20} tintColor={colors.secondary} />
      </Pressable>
    </View>
  );
}

function getAuthError(error: unknown, register: boolean) {
  const code = typeof error === 'object' && error && 'code' in error ? error.code : undefined;
  const messages: Record<AuthFailureCode, string> = {
    'email-in-use': 'This email is already registered. Sign in to continue.',
    'weak-password': 'Choose a password that meets the account security requirements.',
    network: 'Could not connect. Check your connection and try again.',
    'invalid-credentials': 'Check your email and password and try again.',
  };

  if (typeof code === 'string' && Object.hasOwn(messages, code)) return messages[code as AuthFailureCode];
  return register ? 'Could not create your account. Please try again.' : 'Could not sign in. Please try again.';
}

const logoShadow = { textShadowColor: '#0004', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 };
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  mountain: { position: 'absolute', width: '100%', height: '47%', bottom: 0, opacity: 0.9 },
  content: {
    flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: layout.maxWidth,
    paddingHorizontal: layout.gutter, paddingTop: 68, paddingBottom: 44, justifyContent: 'center', gap: 17,
  },
  registrationContent: { gap: 10 },
  back: { position: 'absolute', left: layout.gutter - 8, top: 4, width: 44, height: 44,
    alignItems: 'center', justifyContent: 'center' },
  logo: { alignItems: 'center', marginBottom: 22 },
  mark: { ...logoShadow, fontFamily: 'NicoMoji', fontSize: 105, lineHeight: 108, color: colors.card },
  word: { ...logoShadow, fontFamily: 'Pacifico', fontSize: 34, color: orange },
  heading: { ...type.cardTitle, fontSize: 15, textAlign: 'center', marginBottom: 20 },
  field: { flexDirection: 'row', minHeight: 48, borderWidth: 1, borderColor: '#fff',
    backgroundColor: '#ffffff48', borderRadius: layout.cardRadius, alignItems: 'center' },
  input: { ...type.body, flex: 1, minWidth: 0, paddingHorizontal: 20, paddingVertical: 12 },
  eye: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  submit: { marginTop: 14, minHeight: 48, backgroundColor: orange,
    borderRadius: layout.cardRadius, alignItems: 'center', justifyContent: 'center' },
  submitLabel: { ...type.cardTitle, color: colors.card, fontSize: 15 },
  prompt: { ...type.cardTitle, textAlign: 'center' },
  link: { color: '#A54424' },
  registrationLink: { color: orange },
  feedback: { ...type.body, color: '#8B3024' },
});
