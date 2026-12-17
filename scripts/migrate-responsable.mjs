#!/usr/bin/env node
/**
 * Ajoute le champ `responsableUid` aux profils et soumissions existants.
 *
 * Le modèle hiérarchique utilise ce champ pour rattacher chaque leader à son
 * responsable général. Les anciens documents peuvent ne pas le contenir.
 *
 * Usage :
 *   npm run migrate:responsable -- --dry-run
 *   npm run migrate:responsable -- --supervisor timao@exemple.fr
 *   npm run migrate:responsable -- --map nestor@exemple.fr=timao@exemple.fr
 *
 * Sans option, tous les champs absents sont mis à `null`. Les leaders restent
 * alors à rattacher depuis l’administration (site ou application).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function parseArgs(argv) {
  const options = { dryRun: false, supervisor: '', maps: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--supervisor') options.supervisor = argv[(index += 1)] ?? '';
    else if (arg === '--map') options.maps.push(argv[(index += 1)] ?? '');
    else throw new Error(`Option inconnue : ${arg}`);
  }
  return options;
}

function loadCredential() {
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (inline && inline.trim().startsWith('{')) return cert(JSON.parse(inline));
  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (path) return cert(JSON.parse(readFileSync(resolve(path), 'utf8')));
  return undefined;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GCLOUD_PROJECT ??
    JSON.parse(readFileSync(resolve('.firebaserc'), 'utf8'))?.projects?.default;
  if (!projectId) throw new Error('Projet Firebase introuvable.');

  if (getApps().length === 0) {
    initializeApp({ projectId, ...(loadCredential() ? { credential: loadCredential() } : {}) });
  }
  const db = getFirestore();
  const auth = getAuth();

  const uidToResponsable = new Map();

  for (const entry of options.maps) {
    const [leaderEmail, responsableEmail] = entry.split('=').map((part) => part.trim());
    if (!leaderEmail || !responsableEmail) throw new Error(`Map invalide : ${entry}`);
    const leader = await auth.getUserByEmail(leaderEmail);
    const responsable = await auth.getUserByEmail(responsableEmail);
    uidToResponsable.set(leader.uid, responsable.uid);
  }

  if (options.supervisor.trim()) {
    const responsable = await auth.getUserByEmail(options.supervisor.trim());
    const leaders = await db.collection('users').where('role', '==', 'leader').get();
    for (const doc of leaders.docs) {
      if (!uidToResponsable.has(doc.id)) uidToResponsable.set(doc.id, responsable.uid);
    }
  }

  const users = await db.collection('users').get();
  let userUpdates = 0;
  for (const doc of users.docs) {
    if ('responsableUid' in doc.data()) continue;
    const responsableUid = uidToResponsable.get(doc.id) ?? null;
    userUpdates += 1;
    if (!options.dryRun) {
      await doc.ref.update({ responsableUid });
    }
  }

  const submissions = await db.collection('submissions').get();
  let submissionUpdates = 0;
  for (const doc of submissions.docs) {
    if ('responsableUid' in doc.data()) continue;
    const responsableUid = uidToResponsable.get(doc.data().uid) ?? null;
    submissionUpdates += 1;
    if (!options.dryRun) {
      await doc.ref.update({ responsableUid });
    }
  }

  console.log(`Projet ${projectId}${options.dryRun ? ' (simulation)' : ''}`);
  console.log(`Profils mis à jour : ${userUpdates}`);
  console.log(`Soumissions mises à jour : ${submissionUpdates}`);
}

main().catch((error) => {
  console.error(`\nÉchec de la migration : ${error?.message ?? error}`);
  process.exitCode = 1;
});
