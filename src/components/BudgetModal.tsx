import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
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

type BudgetModalProps = {
  visible: boolean;
  initialBudget: number;
  initialPeople: number;
  onSave: (budget: number, people: number) => void;
  onClose: () => void;
};

export function BudgetModal({ visible, ...props }: BudgetModalProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={props.onClose}>
      {/* Remount the form on open so Cancel discards the unsaved draft. */}
      {visible && <BudgetForm {...props} />}
    </Modal>
  );
}

function BudgetForm({ initialBudget, initialPeople, onSave, onClose }: Omit<BudgetModalProps, 'visible'>) {
  // Keep the amount as text so the user can clear it or type a partial decimal.
  const [amount, setAmount] = useState(String(initialBudget));
  const [people, setPeople] = useState(initialPeople);

  const budget = Number(amount);
  const canSave = /\d/.test(amount) && Number.isFinite(budget) && budget >= 0;
  const atMinimum = people === 1;

  function changeAmount(value: string) {
    // Accept a decimal comma and limit the input to two fractional digits.
    const nextAmount = value.replace(/[^\d.,]/g, '').replace(/,/g, '.');
    if (/^\d{0,9}(?:\.\d{0,2})?$/.test(nextAmount)) {
      setAmount(nextAmount);
    }
  }

  function saveBudget() {
    if (canSave) onSave(budget, people);
  }

  return (
    <SafeAreaView style={styles.backdrop}>
      <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.overlay}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View accessibilityViewIsModal style={styles.panel}>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={styles.heading}>Change your budget</Text>
              <Text style={styles.subtitle}>We&apos;ll show you the places you can visit and afford.</Text>
            </View>

            <View style={styles.amountRow}>
              <Text accessible={false} style={styles.peso}>{'\u20B1'}</Text>
              <View style={styles.amountField}>
                {/* The hidden copy measures how wide the numeric input needs to be. */}
                <Text accessible={false} numberOfLines={1} style={[styles.amountText, styles.amountMeasure]}>
                  {amount || '0'}
                </Text>
                <TextInput
                  accessibilityLabel="Budget amount in Philippine pesos"
                  value={amount}
                  onChangeText={changeAmount}
                  inputMode="decimal"
                  underlineColorAndroid="transparent"
                  style={[styles.amountText, styles.amountInput]}
                />
              </View>
            </View>

            <View style={styles.peopleRow}>
              <View style={styles.peopleCopy}>
                <Text style={styles.peopleTitle}>How many people</Text>
                <Text style={styles.peopleHint}>The budget is shared by everyone.</Text>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Remove one traveler"
                  disabled={atMinimum}
                  onPress={() => setPeople((count) => Math.max(1, count - 1))}
                  style={[styles.stepButton, styles.minus]}>
                  <Text style={styles.minusText}>{'\u2212'}</Text>
                </Pressable>
                <Text accessibilityLiveRegion="polite" style={styles.count}>{people}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add one traveler"
                  onPress={() => setPeople((count) => count + 1)}
                  style={styles.stepButton}>
                  <Text style={styles.plusText}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={!canSave}
                onPress={saveBudget}
                style={[SuroyPrimaryButton.container, styles.save, !canSave && styles.disabledSave]}>
                <Text style={styles.saveLabel}>Save budget</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel}>
                <Text style={styles.cancelLabel}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(37, 29, 28, 0.32)' },
  keyboard: { flex: 1 },
  overlay: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 12 },
  panel: {
    width: '100%',
    maxWidth: 440,
    paddingHorizontal: layout.gutter,
    paddingVertical: 28,
    gap: 30,
    backgroundColor: colors.background,
    borderRadius: layout.cardRadius * 2,
  },
  intro: { gap: 12 },
  heading: { ...typography.body, fontSize: 25, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.secondary, textAlign: 'center' },
  amountRow: {
    width: '80%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: colors.orange,
  },
  peso: { ...typography.body, color: colors.orange, fontSize: 40 },
  amountField: { minWidth: 34, flexShrink: 1 },
  amountText: { color: colors.text, fontFamily: 'Monomakh', fontSize: 44, padding: 0 },
  amountMeasure: { opacity: 0, paddingHorizontal: 3 },
  amountInput: { ...StyleSheet.absoluteFill, textAlign: 'center' },
  peopleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  peopleCopy: { flexGrow: 1, flexShrink: 1, flexBasis: 136, gap: 5 },
  peopleTitle: { ...typography.cardTitle, fontSize: 16 },
  peopleHint: typography.caption,
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepButton: {
    height: 44,
    width: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.orange,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  minus: { borderColor: colors.secondary },
  minusText: { ...typography.body, fontSize: 21, color: colors.secondary },
  plusText: { ...typography.body, fontSize: 21, color: colors.orange },
  count: { ...typography.body, minWidth: 20, fontSize: 18, textAlign: 'center' },
  actions: { gap: 8 },
  save: { minHeight: 48, alignItems: 'center' },
  disabledSave: { opacity: 0.5 },
  saveLabel: { ...SuroyPrimaryButton.label, fontSize: 16, textAlign: 'center' },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  cancelLabel: { ...typography.body, color: colors.secondary },
});
