import 'react-native-url-polyfill/auto';

import {
  createClient, isAuthRetryableFetchError, type AuthError, type Session as SupabaseSession, type User,
} from '@supabase/supabase-js';
import { createURL } from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

import type { AuthFailureCode, AuthService, Session } from '@/hooks/use-auth';

// Expo statically inlines these public client settings from .env.local at bundle time.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const nativeStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

const browserStorage = {
  getItem: async (key: string) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  setItem: async (key: string, value: string) => { if (typeof localStorage !== 'undefined') localStorage.setItem(key, value); },
  removeItem: async (key: string) => { if (typeof localStorage !== 'undefined') localStorage.removeItem(key); },
};

const storage = Platform.OS === 'web' ? browserStorage : nativeStorage;

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    })
  : null;

function toSession(user: User, expiresAt: number): Session {
  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  return {
    expiresAt,
    user: {
      id: user.id,
      name: typeof metadataName === 'string' ? metadataName : '',
      email: user.email ?? '',
    },
  };
}

class AuthServiceError extends Error {
  constructor(message: string, readonly code: AuthFailureCode) {
    super(message);
    this.name = 'AuthServiceError';
  }
}

function mapAuthError(error: AuthError): AuthServiceError {
  const code = error.code ?? '';
  const message = error.message.toLowerCase();

  if (code.includes('already') || code === 'email_exists' || message.includes('already registered')) {
    return new AuthServiceError('Email is already registered.', 'email-in-use');
  }
  if (code.includes('weak_password') || message.includes('password should')) {
    return new AuthServiceError('Password does not meet the security requirements.', 'weak-password');
  }
  if (code === 'invalid_credentials' || code === 'invalid_grant' || message.includes('invalid login')) {
    return new AuthServiceError('Email or password is incorrect.', 'invalid-credentials');
  }
  if (message.includes('fetch') || message.includes('network') || message.includes('connection')) {
    return new AuthServiceError('Unable to connect to the authentication service.', 'network');
  }
  return new AuthServiceError(error.message, 'network');
}

function requireClient() {
  if (!supabase) throw new Error('Supabase auth settings are missing from this build. Restart Expo after adding them.');
  return supabase;
}

function sessionFromSupabase(session: SupabaseSession | null): Session | null {
  if (!session?.user?.id || !session.access_token || !session.refresh_token || !session.expires_at) return null;
  const expiresAt = session.expires_at * 1000;
  return Number.isFinite(expiresAt) && expiresAt > Date.now() ? toSession(session.user, expiresAt) : null;
}

const startupDeadlineMs = 8000;
let rejectedAccessToken: string | undefined;

async function beforeDeadline<T>(operation: Promise<T>, deadline: number): Promise<T | null> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<null>((resolve) => { timeout = setTimeout(() => resolve(null), Math.max(0, deadline - Date.now())); }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

async function clearRejectedSession(auth: ReturnType<typeof requireClient>['auth'], accessToken: string) {
  const { data } = await auth.getSession();
  if (data.session?.access_token === accessToken) await auth.signOut({ scope: 'local' });
}

function isTemporaryVerificationError(error: AuthError) {
  return isAuthRetryableFetchError(error) || error.status === 429;
}

export const supabaseAuthService: AuthService | undefined = supabase
  ? {
      async restore() {
        const auth = requireClient().auth;
        const deadline = Date.now() + startupDeadlineMs;
        const restored = await beforeDeadline(auth.getSession(), deadline);
        const stored = restored?.data.session;
        if (restored?.error || !stored || !sessionFromSupabase(stored)) return null;

        const verification = auth.getUser(stored.access_token).then(({ data, error }) => {
          if (error && isTemporaryVerificationError(error)) return { user: stored.user };
          if (!error && data.user?.id === stored.user.id) return { user: data.user };

          // A definitive rejection can arrive after the splash deadline. Clear only that session.
          rejectedAccessToken = stored.access_token;
          void clearRejectedSession(auth, stored.access_token).catch(() => {});
          return { user: null };
        });
        const verified = await beforeDeadline(verification, deadline);
        const user = verified ? verified.user : stored.user;
        const unexpired = sessionFromSupabase(stored);
        return user && unexpired ? toSession(user, unexpired.expiresAt) : null;
      },
      subscribe(onSessionChange) {
        const auth = requireClient().auth;
        const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
          if (event === 'SIGNED_OUT') onSessionChange(null);
          else if (event !== 'INITIAL_SESSION' && session?.access_token !== rejectedAccessToken) {
            const current = sessionFromSupabase(session);
            if (current) onSessionChange(current);
          }
        });

        const updateAutoRefresh = (state: string) => {
          if (state === 'active') void auth.startAutoRefresh();
          else void auth.stopAutoRefresh();
        };
        const appState = Platform.OS === 'web' ? undefined : AppState.addEventListener('change', updateAutoRefresh);
        if (appState && AppState.currentState) updateAutoRefresh(AppState.currentState);

        return () => {
          subscription.unsubscribe();
          appState?.remove();
          if (appState) void auth.stopAutoRefresh();
        };
      },
      async signIn(email, password) {
        const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
        if (error) throw mapAuthError(error);
        const session = sessionFromSupabase(data.session);
        if (!session) throw new AuthServiceError('Email or password is incorrect.', 'invalid-credentials');
        return session;
      },
      async signUp({ email, password, fullName }) {
        const { data, error } = await requireClient().auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName }, emailRedirectTo: createURL('auth-callback') },
        });
        if (error) throw mapAuthError(error);
        return sessionFromSupabase(data.session);
      },
      async signOut() {
        const { error } = await requireClient().auth.signOut();
        if (error) throw mapAuthError(error);
      },
    }
  : undefined;
