import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore';

import { firebaseConfig } from './config';

/**
 * Crée un compte (membre ou leader) depuis l'espace d'administration,
 * sans Cloud Functions.
 *
 * Le compte est créé dans une instance Firebase secondaire et éphémère :
 * la session de l'administrateur connecté n'est jamais remplacée. Le profil
 * Firestore est ensuite écrit avec la session du nouveau compte, ce qui
 * respecte la règle de création `userId == authUid()`.
 *
 * Les règles Firestore imposent groupId:null à la création du profil.
 */
export async function createMemberAccount(input: {
  nom: string;
  email: string;
  password: string;
  role?: 'membre' | 'leader';
}): Promise<string> {
  const appName = `creation-compte-${Date.now().toString(36)}`;
  const secondaryApp = initializeApp(firebaseConfig, appName);
  const secondaryAuth = initializeAuth(secondaryApp, {
    persistence: inMemoryPersistence,
  });
  const secondaryDb = getFirestore(secondaryApp);

  const cleanName = input.nom.trim();
  const cleanEmail = input.email.trim();
  const role = input.role ?? 'membre';
  let createdUid: string | null = null;

  try {
    const credential = await createUserWithEmailAndPassword(
      secondaryAuth,
      cleanEmail,
      input.password,
    );
    createdUid = credential.user.uid;

    await setDoc(doc(secondaryDb, 'users', createdUid), {
      nom: cleanName,
      email: credential.user.email ?? cleanEmail,
      groupId: null,
      role,
      totalPoints: 0,
      createdAt: serverTimestamp(),
    });

    try {
      await updateProfile(credential.user, { displayName: cleanName });
    } catch {
      // Le nom d'affichage Auth est secondaire : le profil Firestore fait foi.
    }

    return createdUid;
  } catch (error) {
    // Évite un compte Auth sans profil Firestore.
    if (createdUid) {
      try {
        await secondaryAuth.currentUser?.delete();
      } catch {
        // ignore
      }
    }
    throw error;
  } finally {
    try {
      await signOut(secondaryAuth);
    } catch {
      // ignore
    }
    try {
      await deleteApp(secondaryApp);
    } catch {
      // ignore
    }
  }
}
