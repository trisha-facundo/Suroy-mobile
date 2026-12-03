import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { suroyVisuals } from '@/constants/suroy-visuals';
import { SuroyColors as colors, SuroyType as typography } from '@/constants/theme';

type LogoutConfirmationModalProps = {
  onCancel: () => void;
  onLogout: () => Promise<void>;
  onLoggedOut: () => void;
};

const orange = '#DD7649';

export function LogoutConfirmationModal({ onCancel, onLogout, onLoggedOut }: LogoutConfirmationModalProps) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  // The ref rejects extra presses immediately. State updates the visible buttons.
  const phase = useRef<'ready' | 'submitting' | 'closing'>('ready');
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    mounted.current = true;
    progress.set(withTiming(1, { duration: reduced ? 100 : 270, easing: Easing.out(Easing.cubic) }));
    return () => {
      mounted.current = false;
      cancelAnimation(progress);
    };
  }, [progress, reduced]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const panelStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: reduced ? 1 : 0.95 + progress.get() * 0.05 }],
  }));

  function close(onClosed: () => void) {
    phase.current = 'closing';
    setClosing(true);
    progress.set(withTiming(0, { duration: reduced ? 90 : 200, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      // Keep the native modal mounted until the overlay finishes fading out.
      if (finished) scheduleOnRN(onClosed);
    }));
  }

  function cancel() {
    if (phase.current === 'ready') close(onCancel);
  }

  async function confirm() {
    if (phase.current !== 'ready') return;
    phase.current = 'submitting';
    setBusy(true);
    setFailed(false);

    try {
      await onLogout();
    } catch {
      if (mounted.current) {
        phase.current = 'ready';
        setBusy(false);
        setFailed(true);
      }
      return;
    }

    if (mounted.current) close(onLoggedOut);
  }

  return (
    <Modal transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <Animated.View pointerEvents="none" style={[styles.backdrop, backdropStyle]} />
      <SafeAreaView style={styles.overlay}>
        <Animated.View accessibilityViewIsModal style={[styles.panel, suroyVisuals.container, panelStyle]}>
          <View pointerEvents="none" style={styles.gradient}>
            <Image accessible={false} source={require('@/assets/images/new-trip-background.svg')}
              contentFit="fill" style={StyleSheet.absoluteFill} />
          </View>
          <Text style={styles.message}>Are you sure you want to logout?</Text>
          {failed && <Text accessibilityRole="alert" style={styles.error}>Could not sign out. Please try again.</Text>}
          <View style={styles.actions}>
            <ModalButton label="Yes" onPress={confirm} busy={busy} disabled={busy || closing} reduced={reduced} />
            <ModalButton label="No" onPress={cancel} disabled={busy || closing} reduced={reduced} />
          </View>
        </Animated.View>
      </SafeAreaView>
    </Modal>
  );
}

function ModalButton({ label, onPress, busy, disabled, reduced }: {
  label: 'Yes' | 'No';
  onPress: () => void;
  busy?: boolean;
  disabled: boolean;
  reduced: boolean;
}) {
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const solid = label === 'No';

  return (
    <Animated.View style={[styles.buttonSlot, motion]}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy, disabled }}
        disabled={disabled} onPress={onPress}
        onPressIn={() => { if (!reduced) scale.set(withTiming(0.96, { duration: 100 })); }}
        onPressOut={() => { if (!reduced) scale.set(withTiming(1, { duration: 130 })); }}
        style={[styles.button, solid && styles.solid, solid && suroyVisuals.button]}>
        {busy ? <ActivityIndicator color={orange} /> :
          <Text style={[styles.label, solid && styles.solidLabel]}>{label}</Text>}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(37, 39, 37, 0.28)',
    ...Platform.select({ web: { backdropFilter: 'blur(4px)' } }),
  },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  panel: {
    width: '90%', maxWidth: 500, borderRadius: 20, backgroundColor: '#FCE3CF',
    paddingHorizontal: 20, paddingVertical: 34, gap: 24,
  },
  gradient: { ...StyleSheet.absoluteFill, borderRadius: 20, overflow: 'hidden' },
  message: { ...typography.body, color: '#252725', textAlign: 'center', fontSize: 18, lineHeight: 25 },
  error: { ...typography.caption, color: '#8B3024', textAlign: 'center' },
  actions: { flexDirection: 'row', justifyContent: 'space-around', gap: 12 },
  buttonSlot: { flex: 1, maxWidth: 110 },
  button: { minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  solid: { backgroundColor: orange },
  label: { fontFamily: 'Montserrat-Bold', fontSize: 15, color: orange },
  solidLabel: { color: colors.card },
});
