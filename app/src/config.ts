import Constants from 'expo-constants';

/**
 * Configuration publique de l'application.
 * Les valeurs EXPO_PUBLIC_* sont intégrées au bundle par Expo (aucun secret).
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
} as const;

/** Vrai lorsque les variables minimales sont présentes. */
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId,
);

export const appVersion = Constants.expoConfig?.version ?? '1.0.0';

/** Adresse de secours affichée si l'envoi de formulaire n'est pas configuré. */
export const contactEmail = process.env.EXPO_PUBLIC_CONTACT_EMAIL ?? '';

export const APP_NAME = 'Engagement';
export const APP_TAGLINE = 'Chaque engagement compte.';
