import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

import type { UserDoc } from '@engagement/shared';

import { getDb, getFirebaseAuth, isFirebaseConfigured } from './firebase';

export type UserProfile = UserDoc & { id: string };

export function firebaseErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Cette adresse e-mail n’est pas valide.';
    case 'auth/user-disabled':
      return 'Ce compte a été désactivé. Contactez un administrateur.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E-mail ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Réessayez dans quelques minutes.';
    case 'auth/network-request-failed':
      return 'Connexion impossible. Vérifiez votre accès à Internet.';
    case 'permission-denied':
      return 'Cette action n’est pas autorisée avec votre rôle ou votre groupe actuel. Vérifiez votre affectation ou contactez un administrateur.';
    case 'unavailable':
      return 'Service momentanément indisponible. Réessayez plus tard.';
    default:
      return 'Une erreur est survenue. Réessayez dans un instant.';
  }
}

interface AuthContextValue {
  configured: boolean;
  initializing: boolean;
  user: User | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (nom: string, email: string, password: string) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setInitializing(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (nextUser) => {
      setUser(nextUser);
      setInitializing(false);
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setProfileLoading(false);
      setProfileError(null);
      return;
    }

    setProfileLoading(true);
    const ref = doc(getDb(), 'users', user.uid);
    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        if (snapshot.exists()) {
          setProfile({ id: snapshot.id, ...(snapshot.data() as UserDoc) });
          setProfileError(null);
        } else {
          setProfile(null);
        }
        setProfileLoading(false);
      },
      (error) => {
        setProfileError(firebaseErrorMessage(error));
        setProfileLoading(false);
      },
    );

    return unsubscribe;
  }, [user]);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(getFirebaseAuth(), email.trim(), password);
  }, []);

  const signUp = useCallback(async (nom: string, email: string, password: string) => {
    const auth = getFirebaseAuth();
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    const cleanName = nom.trim();

    try {
      await setDoc(doc(getDb(), 'users', credential.user.uid), {
        nom: cleanName,
        email: credential.user.email ?? email.trim(),
        groupId: null,
        responsableUid: null,
        role: 'membre',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      });
      await updateProfile(credential.user, { displayName: cleanName });
    } catch (error) {
      // Évite un compte sans profil : on annule l'inscription.
      try {
        await credential.user.delete();
      } catch {
        // ignore
      }
      throw error;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(getFirebaseAuth());
    setProfile(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      configured: isFirebaseConfigured,
      initializing,
      user,
      profile,
      profileLoading,
      profileError,
      signIn,
      signUp,
      signOutUser,
    }),
    [
      initializing,
      user,
      profile,
      profileLoading,
      profileError,
      signIn,
      signUp,
      signOutUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans <AuthProvider>.');
  }
  return context;
}
