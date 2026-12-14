import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { firebaseConfig, isFirebaseConfigured } from './config';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

function ensureApp(): FirebaseApp {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase n’est pas configuré.');
  }
  if (!app) {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  return app;
}

/** Instance Auth (persistance native via AsyncStorage). */
export function getFirebaseAuth(): Auth {
  if (auth) return auth;
  const instance = ensureApp();

  try {
    auth =
      Platform.OS === 'web'
        ? getAuth(instance)
        : initializeAuth(instance, {
            persistence: getReactNativePersistence(AsyncStorage),
          });
  } catch {
    // Fast Refresh : l'instance existe déjà.
    auth = getAuth(instance);
  }

  return auth;
}

/** Instance Firestore. */
export function getDb(): Firestore {
  if (db) return db;
  db = getFirestore(ensureApp());
  return db;
}

export { isFirebaseConfigured };
