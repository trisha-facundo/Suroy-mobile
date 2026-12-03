import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  SuroyColors as colors, SuroyLayout as layout, SuroyPrimaryButton, SuroyType as typography,
} from '@/constants/theme';

import { RequireSession } from '@/hooks/use-auth';

export default function ChangePasswordScreenRoute() {
  return <RequireSession href="/change-password"><ChangePasswordScreen /></RequireSession>;
}

function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const ready = Boolean(current && next && confirmation && next === confirmation);

  let confirmationError: string | undefined;
  if (submitted && !confirmation) {
    confirmationError = 'Confirm your new password.';
  } else if (submitted && next && next !== confirmation) {
    confirmationError = 'The new passwords do not match.';
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  function submit() {
    Keyboard.dismiss();
    setSubmitted(true);
  }

  return (
    <View style={styles.background}>
      <StatusBar style="dark" />
      <Image
        accessible={false}
        pointerEvents="none"
        source={require('@/assets/images/new-trip-background.svg')}
        contentFit="fill"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>Change Password</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25} tintColor={colors.orange} accessible={false} />
              </Pressable>
            </View>
            <PasswordField label="Current Password" value={current} onChange={setCurrent}
              error={submitted && !current ? 'Enter your current password.' : undefined} />
            <PasswordField label="New Password" value={next} onChange={setNext}
              error={submitted && !next ? 'Enter a new password.' : undefined} />
            <PasswordField
              label="Confirm New Password"
              value={confirmation}
              onChange={setConfirmation}
              error={confirmationError}
            />
            <Pressable accessibilityRole="button" onPress={submit} style={[SuroyPrimaryButton.container, styles.submit]}>
              <Text style={styles.submitLabel}>Change Password</Text>
            </Pressable>
            {submitted && ready && (
              <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.feedback}>
                Password changes are unavailable in this build.
              </Text>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

function PasswordField({ label, value, onChange, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.fieldOutline}>
        <TextInput
          accessibilityLabel={label}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          secureTextEntry={!visible}
          value={value}
          onChangeText={onChange}
          style={styles.input}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          onPress={() => setVisible((previous) => !previous)} style={styles.eye}>
          <SymbolView
            name={{
              ios: visible ? 'eye.slash' : 'eye',
              android: visible ? 'visibility_off' : 'visibility',
              web: visible ? 'visibility_off' : 'visibility',
            }}
            size={20} tintColor={colors.secondary} accessible={false}
          />
        </Pressable>
      </View>
      {error && <Text accessibilityLiveRegion="polite" style={styles.feedback}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: {
    width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28, gap: 20,
  },
  header: { minHeight: 54, alignItems: 'center', paddingHorizontal: 44, marginBottom: 8 },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
  back: { position: 'absolute', left: 0, top: 0, width: 44, height: 44, justifyContent: 'center' },
  field: { gap: 8 },
  label: { ...typography.body, color: colors.secondary, fontSize: 15 },
  fieldOutline: {
    flexDirection: 'row', alignItems: 'center', minHeight: 46,
    borderWidth: 1, borderColor: colors.secondary, borderRadius: layout.cardRadius,
  },
  input: { ...typography.body, flex: 1, minHeight: 44, paddingLeft: 20, paddingVertical: 10 },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  submit: {
    minHeight: 48, alignItems: 'center', marginTop: 9,
    shadowColor: colors.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4,
    elevation: 3,
  },
  submitLabel: { ...SuroyPrimaryButton.label, fontSize: 14, textAlign: 'center' },
  feedback: { ...typography.label, color: colors.text },
});
