#!/usr/bin/env node
/**
 * Configure la signature Android de production après `expo prebuild`.
 *
 * Le projet généré par Expo signe la release avec la clé de debug. Ce script
 * ajoute une configuration `release` alimentée par des variables
 * d'environnement, sans jamais versionner le keystore :
 *
 *   ENGAGEMENT_KEYSTORE_PATH      chemin du keystore (relatif à android/app)
 *   ENGAGEMENT_KEYSTORE_PASSWORD  mot de passe du keystore
 *   ENGAGEMENT_KEY_ALIAS          alias de la clé
 *   ENGAGEMENT_KEY_PASSWORD       mot de passe de la clé
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const candidates = [
  resolve('app/android/app/build.gradle'),
  resolve('android/app/build.gradle'),
];
const gradlePath = candidates.find((candidate) => existsSync(candidate));

if (!gradlePath) {
  console.error(
    'android/app/build.gradle introuvable. Lancez d’abord : npx expo prebuild --platform android',
  );
  process.exit(1);
}

let content;
try {
  content = readFileSync(gradlePath, 'utf8');
} catch {
  console.error(
    'android/app/build.gradle introuvable. Lancez d’abord : npx expo prebuild --platform android',
  );
  process.exit(1);
}

if (!/signingConfigs\s*\{/.test(content)) {
  console.error('Bloc signingConfigs introuvable dans android/app/build.gradle.');
  process.exit(1);
}

if (!content.includes('signingConfigs.release')) {
  const releaseConfig = `
        release {
            storeFile file(System.getenv("ENGAGEMENT_KEYSTORE_PATH") ?: "release.keystore")
            storePassword System.getenv("ENGAGEMENT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ENGAGEMENT_KEY_ALIAS")
            keyPassword System.getenv("ENGAGEMENT_KEY_PASSWORD")
        }`;
  content = content.replace(/(signingConfigs\s*\{)/, `$1${releaseConfig}`);
}

const patched = content.replace(
  /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/s,
  '$1signingConfig signingConfigs.release',
);

if (!patched.includes('signingConfig signingConfigs.release')) {
  console.error('Impossible de rattacher la signature release dans build.gradle.');
  process.exit(1);
}

writeFileSync(gradlePath, patched, 'utf8');
console.log('✓ Signature release configurée dans android/app/build.gradle.');
