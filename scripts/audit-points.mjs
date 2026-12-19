#!/usr/bin/env node
/**
 * Audit d'intégrité des points.
 *
 * Vérifie que le cumul `users.totalPoints` correspond exactement à la somme du
 * journal immuable `pointsLedger`, que chaque validation possède son entrée de
 * journal et que les déclarations en attente n'ont pas de points.
 *
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\chemin\service-account.json"
 *   npm run audit:points
 *
 * Code de sortie : 0 si tout est cohérent, 1 sinon. 
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

function readProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  try {
    const config = JSON.parse(readFileSync(resolve('.firebaserc'), 'utf8'));
    return config?.projects?.default ?? null;
  } catch {
    return null;
  }
}

function loadCredential() {
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (inline && inline.trim().startsWith('{')) return cert(JSON.parse(inline));
  const path = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (path) return cert(JSON.parse(readFileSync(resolve(path), 'utf8')));
  return undefined;
}

async function main() {
  const projectId = readProjectId();
  if (!projectId) throw new Error('Projet Firebase introuvable (FIREBASE_PROJECT_ID ou .firebaserc).');

  const credential = loadCredential();
  if (getApps().length === 0) {
    initializeApp({ projectId, ...(credential ? { credential } : {}) });
  }
  const db = getFirestore();

  const issues = [];

  const [usersSnap, ledgerSnap, submissionsSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('pointsLedger').get(),
    db.collection('submissions').get(),
  ]);

  const ledgerByUid = new Map();
  const ledgerBySubmission = new Map();
  const submissionIds = new Set(submissionsSnap.docs.map((doc) => doc.id));

  for (const doc of ledgerSnap.docs) {
    const entry = doc.data();
    if (!entry.uid || !entry.submissionId || typeof entry.points !== 'number') {
      issues.push(`pointsLedger/${doc.id} : entrée incomplète.`);
      continue;
    }
    ledgerByUid.set(entry.uid, (ledgerByUid.get(entry.uid) ?? 0) + entry.points);
    ledgerBySubmission.set(entry.submissionId, entry);
  }

  for (const doc of usersSnap.docs) {
    const user = doc.data();
    const expected = ledgerByUid.get(doc.id) ?? 0;
    const actual = user.totalPoints ?? 0;
    if (expected !== actual) {
      issues.push(
        `users/${doc.id} (${user.email ?? 'sans e-mail'}) : totalPoints=${actual}, journal=${expected}.`,
      );
    }
  }

  for (const doc of submissionsSnap.docs) {
    const submission = doc.data();
    const entry = ledgerBySubmission.get(doc.id);

    if (submission.statut === 'valide') {
      if (!entry) {
        issues.push(`submissions/${doc.id} validée sans entrée de journal.`);
        continue;
      }
      if (entry.points !== submission.pointsAttribues) {
        issues.push(
          `submissions/${doc.id} : pointsAttribues=${submission.pointsAttribues}, journal=${entry.points}.`,
        );
      }
      if (entry.uid !== submission.uid) {
        issues.push(`submissions/${doc.id} : le journal cible un autre membre (${entry.uid}).`);
      }
      if (submission.validePar == null) {
        issues.push(`submissions/${doc.id} validée sans validePar.`);
      }
    } else if (entry) {
      issues.push(`submissions/${doc.id} (${submission.statut}) possède une entrée de journal.`);
    }
  }

  for (const [submissionId] of ledgerBySubmission) {
    if (!submissionIds.has(submissionId)) {
      issues.push(`pointsLedger/${submissionId} : soumission absente.`);
    }
  }

  console.log(`Projet : ${projectId}`);
  console.log(
    `${usersSnap.size} profils, ${submissionsSnap.size} déclarations, ${ledgerSnap.size} entrées de journal.`,
  );

  if (issues.length === 0) {
    console.log('\n✓ Intégrité vérifiée : le cumul correspond au journal des points.');
    return;
  }

  console.log(`\n✗ ${issues.length} anomalie(s) détectée(s) :`);
  for (const issue of issues) console.log(`  - ${issue}`);
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(`\nÉchec de l'audit : ${error?.message ?? error}`);
  process.exitCode = 1;
});
