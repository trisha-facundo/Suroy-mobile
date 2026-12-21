import { router, usePathname } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';

export type Session = { expiresAt: number; user: { id: string; name: string; email: string } };

type Credentials = { email: string; password: string };
type Registration = Credentials & { fullName: string };
type AuthRequest = ({ mode: 'signIn' } & Credentials) | ({ mode: 'signUp' } & Registration);

export type AuthFailureCode = 'email-in-use' | 'weak-password' | 'network' | 'invalid-credentials';

// The adapter maps provider failures to AuthFailureCode and returns null for verification-required registration.
// The adapter must validate sessions and handle secure persistence.
export type AuthService = {
  restore: () => Promise<Session | null>;
  subscribe: (onSessionChange: (session: Session | null) => void) => () => void;
  signIn: (email: string, password: string) => Promise<Session>;
  signUp: (registration: Registration) => Promise<Session | null>;
  signOut: () => Promise<void>;
};

type Auth = {
  session: Session | null;
  loading: boolean;
  guestOnboardingComplete: boolean;
  completeGuestOnboarding: () => void;
  available: boolean;
  requireSession: (action: (session: Session) => void) => void;
  authenticate: (request: AuthRequest) => Promise<'authenticated' | 'verification-required' | 'cancelled'>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children, service }: PropsWithChildren<{ service?: AuthService }>) {
  const pathname = usePathname();
  const [{ session, guestOnboardingComplete }, setAccount] = useState<{
    session: Session | null;
    guestOnboardingComplete: boolean;
  }>({ session: null, guestOnboardingComplete: false });
  const [loading, setLoading] = useState(Boolean(service));
  const routeVersion = useRef(0);
  const authenticating = useRef(false);
  const pendingAction = useRef<((session: Session) => void) | null>(null);
  const authScreenVisited = useRef(false);

  const completeGuestOnboarding = useCallback(() => {
    setAccount((current) => current.session || current.guestOnboardingComplete
      ? current
      : { ...current, guestOnboardingComplete: true });
  }, []);

  const updateSession = useCallback((nextSession: Session | null) => {
    setAccount((current) => ({
      session: nextSession,
      guestOnboardingComplete: !nextSession && current.guestOnboardingComplete,
    }));
  }, []);

  useEffect(() => {
    if (!service) return;
    let active = true;
    let restoring = true;
    let signedOutDuringRestore = false;
    const unsubscribe = service.subscribe((nextSession) => {
      if (!active) return;
      if (restoring) {
        // The SDK can emit events while reading storage. Wait for startup validation.
        signedOutDuringRestore = nextSession === null;
        return;
      }
      // The submit handler checks whether its form is still active before accepting its session.
      if (!nextSession || !authenticating.current) updateSession(nextSession);
    });

    service.restore()
      .catch(() => null)
      .then((restored) => {
        if (!active) return;
        restoring = false;
        updateSession(signedOutDuringRestore ? null : restored);
        setLoading(false);
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [service, updateSession]);

  useLayoutEffect(() => {
    routeVersion.current++;
  }, [pathname]);

  useEffect(() => {
    if (pathname === '/sign-in' || pathname === '/sign-up') {
      authScreenVisited.current = true;
      return;
    }
    if (!authScreenVisited.current) return;

    authScreenVisited.current = false;
    const action = pendingAction.current;
    pendingAction.current = null;
    if (session) action?.(session);
  }, [pathname, session]);

  useEffect(() => {
    if (!session) return;
    const expiry = setTimeout(() => {
      setAccount((current) => current.session === session ? { ...current, session: null } : current);
    }, Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(expiry);
  }, [session]);

  function requireSession(action: (session: Session) => void) {
    if (session) {
      action(session);
    } else if (!loading && !pendingAction.current) {
      pendingAction.current = action;
      router.navigate('/sign-in');
    }
  }

  async function authenticate(request: AuthRequest) {
    if (!service) throw new Error('Account access is unavailable in this build.');
    if (authenticating.current) throw new Error('Account access is already in progress.');
    authenticating.current = true;
    const startingRouteVersion = routeVersion.current;
    let authenticated: Session | null;

    try {
      const { email, password } = request;
      authenticated = request.mode === 'signUp'
        ? await service.signUp({ email, password, fullName: request.fullName })
        : await service.signIn(email, password);
      if (startingRouteVersion !== routeVersion.current) {
        // The provider may have stored a session even though the user left the form.
        if (authenticated) await service.signOut();
        return 'cancelled';
      }
    } finally {
      authenticating.current = false;
    }

    if (!authenticated) return 'verification-required';

    updateSession(authenticated);
    return 'authenticated';
  }

  async function signOut() {
    if (!service || !session) return;
    await service.signOut();
  }

  return (
    <AuthContext.Provider value={{
      session, loading, guestOnboardingComplete, completeGuestOnboarding, available: Boolean(service),
      requireSession, authenticate, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}
