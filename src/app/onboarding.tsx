import { AppIntro } from '@/components/AppIntro';
import { useAuth } from '@/hooks/use-auth';

export default function OnboardingScreen() {
  const { completeGuestOnboarding } = useAuth();
  return <AppIntro onComplete={completeGuestOnboarding} skipSplash />;
}
