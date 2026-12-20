import { withScreenTransition } from '@/components/withScreenTransition';
import { AuthScreen } from '@/components/AuthScreen';

export default withScreenTransition(SignInScreen);

function SignInScreen() {
  return <AuthScreen mode="signIn" />;
}
