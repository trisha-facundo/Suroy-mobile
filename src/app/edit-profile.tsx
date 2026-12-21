import { Image } from 'expo-image';
import { getPendingResultAsync, launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { MotionPressable } from '@/components/MotionPressable';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import {
  SuroyColors as colors,
  SuroyLayout as layout,
  SuroyPrimaryButton,
  SuroyType as typography,
} from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';

export default withScreenTransition(EditProfileScreen);

function EditProfileScreen() {
  const { profile, photoUrl, updateName, updatePhoto } = useProfile();
  const [nameDraft, setName] = useState<string>();
  const [photoDraft, setPhoto] = useState<ImagePickerAsset>();
  const [photoError, setPhotoError] = useState('');
  const name = nameDraft ?? profile.fullName;
  const [saving, setSaving] = useState(false);
  const saveStarted = useRef(false);
  const focused = useRef(false);
  const cleanName = name.trim();
  const nameChanged = cleanName !== profile.fullName;
  const disabled = saving || !cleanName || (!nameChanged && !photoDraft);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    void getPendingResultAsync().then((result) => {
      if (!active || !result) return;
      if ('code' in result) setPhotoError('Couldn’t open your photo. Please try again.');
      else if (!result.canceled) setPhoto(result.assets[0]);
    }).catch(() => {
      if (active) setPhotoError('Couldn’t open your photo. Please try again.');
    });
    return () => { active = false; };
  }, []);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  }

  async function choosePhoto() {
    if (saveStarted.current) return;
    setPhotoError('');
    try {
      const result = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75 });
      if (!result.canceled) setPhoto(result.assets[0]);
    } catch {
      setPhotoError('Couldn’t open your photo library. Please try again.');
    }
  }

  async function save() {
    if (disabled || saveStarted.current) return;
    saveStarted.current = true;
    setSaving(true);
    setPhotoError('');
    Keyboard.dismiss();
    try {
      if (nameChanged) await updateName(cleanName);
      if (photoDraft) {
        try {
          await updatePhoto(photoDraft);
        } catch (error) {
          setPhotoError(error instanceof Error ? error.message : 'Couldn’t upload your photo. Please try again.');
          return;
        }
      }
      if (focused.current) goBack();
    } catch {
      if (focused.current) Alert.alert('Could not save changes. Please try again.');
    } finally {
      saveStarted.current = false;
      setSaving(false);
    }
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
              <Text accessibilityRole="header" style={styles.title}>Edit Profile</Text>
              <MotionPressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}>
                <SymbolView
                  name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                  size={25}
                  tintColor={colors.orange}
                  accessible={false}
                />
              </MotionPressable>
            </View>
            <View style={styles.photo}>
              <ProfileAvatar initials={profile.initials} photoUrl={photoDraft?.uri ?? photoUrl} />
              <MotionPressable accessibilityRole="button" onPress={choosePhoto} disabled={saving} style={styles.photoButton}>
                <Text style={typography.action}>{photoUrl || photoDraft ? 'Change photo' : 'Choose profile photo'}</Text>
              </MotionPressable>
              {!!photoError && <Text accessibilityRole="alert" style={styles.photoError}>{photoError}</Text>}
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
            <MotionPressable
              accessibilityRole="button"
              accessibilityState={{ busy: saving, disabled }}
              disabled={disabled}
              onPress={save}
              style={[SuroyPrimaryButton.container, styles.save, disabled && styles.disabled]}>
              <Text style={styles.saveLabel}>Save Changes</Text>
            </MotionPressable>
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
  photo: { alignItems: 'center', gap: 4 },
  photoButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  photoError: { ...typography.body, color: '#B44343', textAlign: 'center' },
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
