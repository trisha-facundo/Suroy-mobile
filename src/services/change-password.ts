import type { SupabaseClient } from '@supabase/supabase-js';

type PasswordAuth = Pick<SupabaseClient['auth'], 'getUser' | 'signInWithPassword' | 'updateUser'>;

export async function changePassword(auth: PasswordAuth, current: string, next: string) {
  const { data: { user }, error } = await auth.getUser();
  if (error || !user?.email) return 'Could not verify your account. Sign in again and retry.';

  // Reauthenticate even when the project does not enforce current_password.
  const verified = await auth.signInWithPassword({ email: user.email, password: current });
  if (verified.error?.code === 'invalid_credentials') return 'The current password is incorrect.';
  if (verified.error || verified.data.user?.id !== user.id) return 'Could not verify your current password. Try again.';

  const result = await auth.updateUser({ password: next, current_password: current });
  if (!result.error && result.data.user?.id === user.id) return null;
  switch (result.error?.code) {
    case 'weak_password': return 'Choose a stronger password that meets the account requirements.';
    case 'same_password': return 'Choose a different new password.';
    case 'invalid_credentials': return 'The current password is incorrect.';
    default: return 'Could not confirm the password change. Check your connection and try again.';
  }
}
