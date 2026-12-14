/**
 * Le bundle React Native de `firebase/auth` (condition `react-native`) expose
 * `getReactNativePersistence`, mais les types publics du paquet `firebase`
 * pointent vers la variante web qui ne la déclare pas. On complète donc la
 * surface de types pour conserver la persistance de session sur mobile.
 */
import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: unknown): Persistence;
}
