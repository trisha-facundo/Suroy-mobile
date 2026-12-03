import { router, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

export type Session = { user: { id: string; name: string; email: string } };

type Credentials = { email: string; password: string };
type Registration = Credentials & { fullName: string };
type AuthRequest = ({ mode: 'signIn' } & Credentials) | ({ mode: 'signUp' } & Registration);

export type AuthFailureCode = 'email-in-use' | 'weak-password' | 'network' | 'invalid-credentials';

// The adapter maps provider failures to AuthFailureCode and returns null for verification-required registration.
// The adapter must validate sessions and handle secure persistence.
export type AuthService = {
  restore: () => Promise<Session | null>;
  signIn: (email: string, password: string) => Promise<Session>;
  signUp: (registration: Registration) => Promise<Session | null>;
  signOut: () => Promise<void>;
};

type Auth = {
  session: Session | null;
  loading: boolean;
  available: boolean;
  requireSession: (action: (session: Session) => void, replace?: boolean) => void;
  authenticate: (request: AuthRequest) => Promise<'authenticated' | 'verification-required' | 'cancelled'>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children, service }: PropsWithChildren<{ service?: AuthService }>) {
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(service));
  // Keep the requested action in memory while the user moves between the auth screens.
  const intent = useRef<{ action: (session: Session) => void; resume: boolean } | null>(null);
  const redirectingToSignIn = useRef(false);
  const authVisited = useRef(false);
  // Changing routes makes any response from the previous auth screen stale.
  const routeVersion = useRef(0);
  const previousPath = useRef(pathname);
  const authenticating = useRef(false);

  useEffect(() => {
    if (!service) return;
    let active = true;
    service.restore()
      .then((restored) => { if (active) setSession(restored); })
      .catch(() => { if (active) setSession(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [service]);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname;
      routeVersion.current++;
    }

    if (pathname === '/sign-in' || pathname === '/sign-up') {
      authVisited.current = true;
      redirectingToSignIn.current = false;
      return;
    }

    // Consume the intent once after returning from auth. Back without success discards it.
    if (!authVisited.current) return;
    authVisited.current = false;
    const pending = intent.current;
    intent.current = null;
    redirectingToSignIn.current = false;
    if (pending?.resume && session) pending.action(session);
  }, [pathname, session]);

  function requireSession(action: (session: Session) => void, replace = false) {
    if (session) {
      action(session);
      return;
    }

    if (redirectingToSignIn.current) return;
    redirectingToSignIn.current = true;
    intent.current = { action, resume: false };
    // Replace a protected deep link so Back cannot reopen the locked screen.
    if (replace) router.replace('/sign-in');
    else router.navigate('/sign-in');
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

    setSession(authenticated);
    if (intent.current) {
      intent.current.resume = true;
      // Registration opened from Sign In adds one more screen to dismiss.
      const authScreenCount = pathname === '/sign-up' ? 2 : 1;
      if (router.canGoBack()) router.dismiss(authScreenCount);
      else router.replace('/');
    } else {
      router.dismissTo('/');
    }
    return 'authenticated';
  }

  async function signOut() {
    if (!service || !session) return;
    await service.signOut();
    intent.current = null;
    setSession(null);
  }

  return (
    <AuthContext.Provider value={{ session, loading, available: Boolean(service), requireSession, authenticate, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth requires AuthProvider');
  return auth;
}

// Route-level guard for direct links and navigation history.
export function RequireSession({ children, href }: PropsWithChildren<{ href: Extract<Href, '/favorites' | '/new-trip' | '/edit-profile' | '/change-password'> }>) {
  const pathname = usePathname();
  const { loading, session, requireSession } = useAuth();

  useEffect(() => {
    if (pathname === href && !loading && !session) requireSession(() => router.push(href), true);
  }, [href, loading, pathname, requireSession, session]);

  return session ? children : null;
}


