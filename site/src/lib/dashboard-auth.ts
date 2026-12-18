import {
  canManageMembers,
  canValidate,
  needsGroupForValidation,
  type Role,
  type UserDoc,
} from '@engagement/shared';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type Unsubscribe,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

import { getDb, getFirebaseAuth, isFirebaseConfigured } from './firebase';

/** Profil Firestore tel qu'utilisé par l'application mobile. */
export type UserProfile = UserDoc & { id: string };

export const roleLabels: Record<Role, string> = {
  membre: 'Membre',
  validateur: 'Validateur',
  leader: 'Leader',
  responsable: 'Coordonnateur',
  admin: 'Administrateur',
};

export type DashboardSectionRule = 'all' | 'declaration' | 'events' | 'validation' | 'gestion';

/** Applique les mêmes règles que le mobile pour afficher ou masquer une section. */
export function canAccessDashboardSection(
  profile: UserProfile,
  rule: DashboardSectionRule | string | undefined,
): boolean {
  if (rule === 'declaration') {
    // Le responsable ne déclare pas d'activité.
    return profile.role !== 'responsable';
  }
  if (rule === 'events') {
    // Le responsable ne gère/consulte pas l'agenda opérationnel.
    return profile.role !== 'responsable';
  }
  if (rule === 'validation') {
    const noGroup = needsGroupForValidation(profile.role) && !profile.groupId;
    return canValidate(profile.role) && !noGroup;
  }
  if (rule === 'gestion') {
    // Admin, leader et coordonnateur : ce dernier consulte ses leaders rattachés.
    return canManageMembers(profile.role) || profile.role === 'responsable';
  }
  return true;
}

/** Messages Firebase partagés entre la connexion et l'espace tableau de bord. */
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
    case 'auth/unauthorized-domain':
      return 'Ce domaine n’est pas autorisé. Contactez un administrateur.';
    case 'permission-denied':
      return 'Vous n’avez pas les droits pour cette action avec votre rôle actuel. Contactez un administrateur si vous pensez qu’il s’agit d’une erreur.';
    case 'unavailable':
      return 'Service momentanément indisponible. Réessayez plus tard.';
    default:
      return 'Une erreur est survenue. Réessayez dans un instant.';
  }
}

/** Lit un profil utilisateur (une seule lecture Firestore). */
export async function loadProfile(uid: string): Promise<UserProfile | null> {
  const db = getDb();
  if (!db) return null;

  const snapshot = await getDoc(doc(db, 'users', uid));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...(snapshot.data() as UserDoc) };
}

/**
 * Surveille la session : le callback reçoit le profil, ou null si la session
 * est fermée, le profil est introuvable ou Firebase n'est pas configuré.
 */
export function watchAuth(
  onProfile: (profile: UserProfile | null) => void,
  onError?: (message: string) => void,
): Unsubscribe {
  const auth = getFirebaseAuth();
  if (!auth) {
    onProfile(null);
    return () => {};
  }

  let disposed = false;
  return onAuthStateChanged(
    auth,
    (user) => {
      if (disposed) return;
      if (!user) {
        onProfile(null);
        return;
      }

      void loadProfile(user.uid)
        .then((profile) => {
          // Ignore une réponse tardive après déconnexion ou changement de compte.
          if (disposed || auth.currentUser?.uid !== user.uid) return;
          onProfile(profile);
        })
        .catch((error: unknown) => {
          if (!disposed) onError?.(firebaseErrorMessage(error));
        });
    },
    (error) => {
      if (!disposed) onError?.(firebaseErrorMessage(error));
    },
  );
}

/**
 * Guard client des pages du tableau de bord : transmet le profil dès qu'il est
 * disponible. Tant qu'il n'y a pas de session valide, `onMissing` permet à la
 * mise en page d'afficher le formulaire de connexion intégré, sans quitter
 * l'URL courante. `page` sert uniquement à identifier la source dans les journaux.
 */
export function requireDashboardAuth(
  page: string,
  onProfile: (profile: UserProfile) => void,
  onError?: (message: string) => void,
  onMissing?: () => void,
): Unsubscribe {
  const report = onError ?? ((message: string) => console.error(`[dashboard:${page}]`, message));

  if (!isFirebaseConfigured()) {
    report('La connexion n’est pas configurée sur cet environnement.');
    onMissing?.();
    return () => {};
  }

  return watchAuth(
    (profile) => {
      if (!profile) {
        onMissing?.();
        return;
      }
      onProfile(profile);
    },
    report,
  );
}

/** Déconnecte l'utilisateur et recharge l'espace sur le formulaire de connexion. */
export async function signOut(): Promise<void> {
  const auth = getFirebaseAuth();
  if (auth) await firebaseSignOut(auth);
  window.location.assign('/tableau-de-bord');
}
