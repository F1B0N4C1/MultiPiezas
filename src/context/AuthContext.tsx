import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ADMIN_EMAIL } from '../config/constants';
import { auth, isFirebaseConfigured } from '../lib/firebase';

export interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  authError: string | null;
  needsStandaloneTab: boolean;
  standaloneUrl: string;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function getStandaloneUrl(): string {
  const url = new URL(window.location.href);
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost';
  }
  return url.toString();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsStandaloneTab, setNeedsStandaloneTab] = useState<boolean>(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  const standaloneUrl = useMemo(() => getStandaloneUrl(), []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const isAdmin = useMemo(() => {
    if (!user || !user.email) return false;
    const hasGoogleProvider = user.providerData.some((p) => p.providerId === 'google.com');
    return (
      user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
      user.emailVerified &&
      hasGoogleProvider
    );
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth) {
      setAuthError('El inicio de sesión no está configurado todavía.');
      return;
    }

    // Normaliza 127.0.0.1 -> localhost (Firebase Auth autoriza localhost, no IPv4 numérica).
    const currentUrl = new URL(window.location.href);
    if (currentUrl.hostname === '127.0.0.1') {
      currentUrl.hostname = 'localhost';
      window.location.replace(currentUrl.toString());
      return;
    }

    setAuthError(null);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      setNeedsStandaloneTab(false);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setNeedsStandaloneTab(true);
        setAuthError(
          code === 'auth/unauthorized-domain'
            ? 'Este dominio todavía no está autorizado para iniciar sesión.'
            : 'La ventana de inicio de sesión se bloqueó o cerró. Podés abrir esta página en una nueva pestaña.'
        );
      } else {
        setAuthError('No pudimos iniciar sesión con Google. Intentá nuevamente.');
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    if (!auth) return;
    setAuthError(null);
    await signOut(auth);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAdmin,
      authError,
      needsStandaloneTab,
      standaloneUrl,
      signInWithGoogle,
      signOutUser,
    }),
    [user, loading, isAdmin, authError, needsStandaloneTab, standaloneUrl, signInWithGoogle, signOutUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}
