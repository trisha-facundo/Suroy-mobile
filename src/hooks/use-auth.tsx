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
  const intent = useRef<{ action: (session: Session) => void; resume: boolean } | null>(null);
  const opening = useRef(false);
  const authVisited = useRef(false);
  const attempt = useRef(0);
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
      attempt.current++;
    }

    if (pathname === '/sign-in' || pathname === '/sign-up') {
      authVisited.current = true;
      opening.current = false;
      return;
    }

    if (!authVisited.current) return;
    authVisited.current = false;
    const pending = intent.current;
    intent.current = null;
    opening.current = false;
    if (pending?.resume && session) pending.action(session);
  }, [pathname, session]);

  function requireSession(action: (session: Session) => void, replace = false) {
    if (session) {
      action(session);
    } else if (!opening.current) {
      opening.current = true;
      intent.current = { action, resume: false };
      if (replace) router.replace('/sign-in');
      else router.navigate('/sign-in');
    }
  }

  async function authenticate(request: AuthRequest) {
    if (!service) throw new Error('Account access is unavailable in this build.');
    if (authenticating.current) throw new Error('Account access is already in progress.');
    authenticating.current = true;
    const currentAttempt = attempt.current;
    let authenticated: Session | null;

    try {
      const { email, password } = request;
      authenticated = request.mode === 'signUp'
        ? await service.signUp({ email, password, fullName: request.fullName })
        : await service.signIn(email, password);
      if (currentAttempt !== attempt.current) {
        if (authenticated) await service.signOut();
        return 'cancelled';
      }
    } finally {
      authenticating.current = false;
    }

    if (!authenticated) return 'verification-required';

    if (intent.current) {
      intent.current.resume = true;
      setSession(authenticated);
      if (router.canGoBack()) router.dismiss(pathname === '/sign-up' ? 2 : 1);
      else router.replace('/');
    } else {
      setSession(authenticated);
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

export function RequireSession({ children, href }: PropsWithChildren<{ href: Extract<Href, '/favorites' | '/new-trip' | '/edit-profile' | '/change-password'> }>) {
  const pathname = usePathname();
  const { loading, session, requireSession } = useAuth();

  useEffect(() => {
    if (pathname === href && !loading && !session) requireSession(() => router.push(href), true);
  }, [href, loading, pathname, requireSession, session]);

  return session ? children : null;
}


