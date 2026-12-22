import { LinearGradient } from 'expo-linear-gradient';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { FadeModal } from '@/components/FadeModal';
import { MotionPressable } from '@/components/MotionPressable';
import { SuroyColors as colors, SuroyType as type } from '@/constants/theme';

type DeleteTripConfirmationModalProps = {
  visible: boolean;
  tripName: string;
  destinationName?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
};

// A focused custom confirmation keeps destructive actions clear and consistent with SUROY.
export function DeleteTripConfirmationModal({
  visible,
  tripName,
  destinationName,
  onCancel,
  onConfirm,
}: DeleteTripConfirmationModalProps) {
  const { width } = useWindowDimensions();
  const deleting = useRef(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [previouslyVisible, setPreviouslyVisible] = useState(visible);

  if (previouslyVisible !== visible) {
    setPreviouslyVisible(visible);
    if (visible) setErrorMessage('');
  }

  function requestClose() {
    if (!deleting.current) onCancel();
  }

  async function confirmDelete() {
    if (deleting.current) return;
    deleting.current = true;
    setIsDeleting(true);
    setErrorMessage('');
    try {
      await onConfirm();
      onCancel();
    } catch {
      setErrorMessage('Could not delete this trip. Please try again.');
    } finally {
      deleting.current = false;
      setIsDeleting(false);
    }
  }

  const messageSize = Math.min(25, Math.max(19, width * 0.055));

  return (
    <FadeModal visible={visible} transparent onRequestClose={requestClose}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Close delete confirmation" style={StyleSheet.absoluteFill}
          onPress={requestClose} disabled={isDeleting} />
        <View style={[styles.modalFrame, { width: Math.min(width * 0.9, 500) }]}>
          <LinearGradient
            colors={['#FBDDB4', '#FAE7E2', '#FCE1C1']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.modalContent}
          >
            <Text style={[styles.message, { fontSize: 15, lineHeight: messageSize * 1 }]}>
              {destinationName ? `Remove “${destinationName}” from “${tripName}”?` : `Are you sure you want to delete\n‘${tripName}’?`}
            </Text>

            {errorMessage !== '' && <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text>}

            <View style={styles.actions}>
              <MotionPressable accessibilityRole="button" accessibilityLabel="cancel"
                onPress={requestClose} disabled={isDeleting} style={styles.cancelButton}>
                <Text style={styles.cancelText}>cancel</Text>
              </MotionPressable>
              <MotionPressable accessibilityRole="button" accessibilityLabel={destinationName ? 'Remove destination' : 'Delete trip'}
                accessibilityState={{ busy: isDeleting, disabled: isDeleting }}
                onPress={confirmDelete} disabled={isDeleting} style={styles.deleteButton}>
                {isDeleting
                  ? <ActivityIndicator color="#FFFFFF" />
                  : <Text style={styles.deleteText}>{destinationName ? 'Remove' : 'Delete'}</Text>}
              </MotionPressable>
            </View>
          </LinearGradient>
        </View>
      </View>
    </FadeModal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.32)',
  },
  modalFrame: {
    maxWidth: 500,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  modalContent: {
    minHeight: 180,
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    paddingTop: 28,
    paddingBottom: 24,
  },
  message: {
    ...type.body,
    color: '#000000',
    textAlign: 'left',
  },
  error: {
    ...type.caption,
    color: '#9B2F25',
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 18,
    marginTop: 34,
  },
  cancelButton: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  cancelText: {
    ...type.cardTitle,
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteButton: {
    minWidth: 120,
    minHeight: 40,
    paddingHorizontal: 24,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E0784B',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  deleteText: {
    ...type.cardTitle,
    color: colors.card,
    fontSize: 12,
    fontWeight: '700',
  },
});
