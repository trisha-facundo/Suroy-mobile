import { createURL } from 'expo-linking';
import { router, useNavigation } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, TextInput } from 'react-native';

import { withScreenTransition } from '@/components/withScreenTransition';
import { AccountField, AccountScreen, accountEmailPattern } from '@/components/account-screen';
import { supabase } from '@/data/supabase';

export default withScreenTransition(CreateAccountScreen);

function CreateAccountScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const requestInProgress = useRef(false);
  const navigation = useNavigation();
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  // On Android this keyboard mode keeps the name visible and avoids composing underlines.
  const nameKeyboardType = Platform.OS === 'android' ? 'visible-password' : 'default';

  async function submit() {
    if (requestInProgress.current) return;
    if (!name.trim()) {
      setMessage('Enter your full name.');
      nameInput.current?.focus();
      return;
    }
    if (!accountEmailPattern.test(email.trim())) {
      setMessage('Enter a valid email address.');
      emailInput.current?.focus();
      return;
    }
    if (!password) {
      setMessage('Enter a password.');
      passwordInput.current?.focus();
      return;
    }
    if (password !== confirmation) {
      setMessage('Passwords must match.');
      confirmationInput.current?.focus();
      return;
    }

    if (!supabase) {
      setMessage('Sign-up is currently unavailable. You can keep using Suroy as a guest.');
      return;
    }

    Keyboard.dismiss();
    requestInProgress.current = true;
    setSubmitting(true);
    setMessage('');
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: createURL('auth-callback') },
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setPassword('');
      setConfirmation('');
      if (!data.session) {
        setMessage('Check your email for a confirmation link. Once confirmed, you can sign in.');
      } else if (navigation.isFocused()) {
        if (router.canGoBack()) router.back();
        else router.replace('/profile');
      }
    } catch {
      setMessage('Couldn’t create the account. Check your connection and try again.');
    } finally {
      requestInProgress.current = false;
      setSubmitting(false);
    }
  }

  return (
    <AccountScreen variant="sign-up" message={message} onSubmit={submit} submitting={submitting}>
      <AccountField
        ref={nameInput}
        accessibilityLabel="Full name"
        placeholder="full name"
        underlineColorAndroid="transparent"
        spellCheck={false}
        autoCapitalize="words"
        autoComplete="name"
        keyboardType={nameKeyboardType}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => emailInput.current?.focus()}
        value={name}
        onChangeText={(value) => { setName(value); setMessage(''); }}
      />
      <AccountField
        ref={emailInput}
        accessibilityLabel="Email"
        placeholder="email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
        value={email}
        onChangeText={(value) => { setEmail(value); setMessage(''); }}
      />
      <AccountField
        ref={passwordInput}
        accessibilityLabel="Password"
        placeholder="password"
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmationInput.current?.focus()}
        value={password}
        onChangeText={(value) => { setPassword(value); setMessage(''); }}
      />
      <AccountField
        ref={confirmationInput}
        accessibilityLabel="Confirm password"
        placeholder="confirm password"
        autoCapitalize="none"
        autoComplete="new-password"
        secureTextEntry
        returnKeyType="go"
        onSubmitEditing={submit}
        value={confirmation}
        onChangeText={(value) => { setConfirmation(value); setMessage(''); }}
      />
    </AccountScreen>
  );
}
