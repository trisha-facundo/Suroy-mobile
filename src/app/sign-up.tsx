import { withScreenTransition } from '@/components/withScreenTransition';
import { AuthScreen } from '@/components/AuthScreen';

export default withScreenTransition(SignUpScreen);

function SignUpScreen() {
  return <AuthScreen mode="signUp" />;
}
