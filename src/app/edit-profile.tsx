import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';

export default function EditProfileScreen() {
  const { profile, updateName } = useProfile();
  const [nameDraft, setName] = useState<string>();
  const name = nameDraft ?? profile.fullName;
  const [saving, setSaving] = useState(false);
  const saveStarted = useRef(false);
  const focused = useRef(false);
  const cleanName = name.trim();

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  async function save() {
    if (!cleanName || cleanName === profile.fullName || saveStarted.current) return;
    saveStarted.current = true;
    setSaving(true);
    Keyboard.dismiss();
    try {
      await updateName(cleanName);
      if (focused.current) goBack();
    } catch {
      if (focused.current) Alert.alert('Could not save changes. Please try again.');
    } finally {
      saveStarted.current = false;
      setSaving(false);
    }
  }

  const disabled = saving || !cleanName || cleanName === profile.fullName;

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
              <Text accessibilityRole="header" style={styles.title}>Edit Profile</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25}
                  tintColor={colors.orange}
                  accessible={false}
                />
              </Pressable>
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Name</Text>
              <TextInput
                accessibilityLabel="Name"
                autoCapitalize="words"
                autoComplete="name"
                value={name}
                onChangeText={setName}
                placeholder="Name here"
                placeholderTextColor={colors.secondary}
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>Email (cannot be changed here)</Text>
              <Text selectable style={styles.email}>{profile.email}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: saving, disabled }}
              disabled={disabled}
              onPress={save}
              style={[SuroyPrimaryButton.container, styles.save, disabled && styles.disabled]}>
              <Text style={styles.saveLabel}>Save Changes</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: colors.background },
  screen: { flex: 1 },
  content: {
    width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center',
    paddingHorizontal: layout.gutter, paddingTop: layout.topPadding, paddingBottom: 28,
    gap: 20,
  },
  header: { minHeight: 54, alignItems: 'center', paddingHorizontal: 44, marginBottom: 8 },
  title: { ...typography.pageTitle, fontSize: 20, textAlign: 'center' },
  back: { position: 'absolute', left: 0, top: 0, width: 44, height: 44, justifyContent: 'center' },
  field: { gap: 8 },
  label: { ...typography.body, color: colors.secondary, fontSize: 15 },
  input: {
    ...typography.body,
    minHeight: 46, paddingHorizontal: 20, paddingVertical: 10,
    borderWidth: 1, borderColor: colors.secondary, borderRadius: layout.cardRadius,
  },
  email: { ...typography.body, paddingHorizontal: 20, paddingVertical: 6, flexShrink: 1 },
  save: {
    minHeight: 48, alignItems: 'center', marginTop: 9,
    shadowColor: colors.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4,
    elevation: 3,
  },
  disabled: { opacity: 0.7 },
  saveLabel: { ...SuroyPrimaryButton.label, fontSize: 14, textAlign: 'center' },
});
