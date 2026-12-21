import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { withScreenTransition } from '@/components/withScreenTransition';
import { MainScreenBackground } from '@/components/MainScreenBackground';
import { SuroyColors, SuroyLayout, SuroyType } from '@/constants/theme';
import { supabase } from '@/data/supabase';

export default withScreenTransition(AuthCallbackScreen);

function AuthCallbackScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const exchange = useRef<{ code: string; result: Promise<boolean> } | null>(null);
  const [failed, setFailed] = useState(false);
  const canConfirm = typeof code === 'string' && code.length > 0 && !!supabase;

  useEffect(() => {
    if (!supabase || typeof code !== 'string' || !code) return;

    if (exchange.current?.code !== code) {
      exchange.current = {
        code,
        result: supabase.auth.exchangeCodeForSession(code)
          .then(({ data, error }) => !error && !!data.session, () => false),
      };
    }

    let active = true;
    void exchange.current.result.then((confirmed) => {
      if (!active) return;
      if (confirmed) router.replace('/profile');
      else setFailed(true);
    });
    return () => { active = false; };
  }, [code]);

  const showSignIn = !canConfirm || failed;

  return (
    <SafeAreaView style={styles.screen}>
      <MainScreenBackground />
      <Text accessibilityRole="header" style={SuroyType.sectionTitle}>Confirm your account</Text>
      <Text accessibilityLiveRegion="polite" style={styles.message}>
        {showSignIn
          ? 'Suroy couldn’t sign you in from this link. If you already confirmed your email, sign in with your password.'
          : 'Confirming your sign-in…'}
      </Text>
      {showSignIn && <Link href="/sign-in" replace style={styles.link}>Sign in</Link>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: SuroyLayout.gutter, gap: 16 },
  message: { ...SuroyType.body, textAlign: 'center', maxWidth: SuroyLayout.maxWidth },
  link: { ...SuroyType.cardTitle, color: SuroyColors.orange, padding: 12 },
});
