import { Modal, type ModalProps } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

export function FadeModal(props: Omit<ModalProps, 'animationType'>) {
  const reducedMotion = useReducedMotion();
  return <Modal {...props} animationType={reducedMotion ? 'none' : 'fade'} />;
}
