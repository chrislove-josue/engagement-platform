#!/usr/bin/env node
/**
 * Initialise les données de référence de la plateforme :
 *  - les cinq types d'activité et leur barème ;
 *  - éventuellement un ou plusieurs groupes ;
 *  - éventuellement les rôles d'administrateur / responsable.
 *
 * Prérequis : un compte de service Firebase (plan Spark, SDK Admin côté serveur).
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\chemin\service-account.json"
 *   npm run seed
 *
 * Options :
 *   --group "Nom du groupe"   Crée (ou met à jour) un groupe avec un identifiant déterministe.
 *   --admin email@exemple.fr  Promeut le compte en administrateur (crée son profil si besoin).
 *   --validator email@...     Promeut le compte en validateur et le rattache au groupe indiqué.
 *   --responsable email@...   Promeut le compte en responsable général (sans groupe).
 *   --leader email@...        Promeut le compte en leader ; avec --group, l'y rattache.
 *   --supervisor email@...    Responsable général rattaché aux leaders créés dans la même commande.
 *   --dry-run                 Affiche les opérations sans rien écrire.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const ACTIVITY_TYPES = [
  { id: 'rapport', libelle: "Rapport d'activité", points: 1, ordre: 1 },
  { id: 'programme', libelle: 'Participation à un programme', points: 3, ordre: 2 },
  { id: 'reunion', libelle: 'Réunion en ligne', points: 2, ordre: 3 },
  { id: 'mobilisation', libelle: "Mobilisation d'autres membres", points: 2, ordre: 4 },
  { id: 'evangelisation', libelle: "Sortie d'évangélisation", points: 5, ordre: 5 },
];

const DEFAULT_GROUP_ID = 'groupe_pilote';
const DEFAULT_GROUP_NAME = 'Groupe pilote';

function parseArgs(argv) {
  const options = {
    groups: [],
    admins: [],
    validators: [],
    responsables: [],
    leaders: [],
    supervisor: '',
    dryRun: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--group') options.groups.push(argv[(index += 1)] ?? '');
    else if (arg === '--admin') options.admins.push(argv[(index += 1)] ?? '');
    else if (arg === '--validator') options.validators.push(argv[(index += 1)] ?? '');
    else if (arg === '--responsable') options.responsables.push(argv[(index += 1)] ?? '');
    else if (arg === '--leader') options.leaders.push(argv[(index += 1)] ?? '');
    else if (arg === '--supervisor') options.supervisor = argv[(index += 1)] ?? '';
    else throw new Error(`Option inconnue : ${arg}`);
  }
  return options;
}

function readProjectId() {
  if (process.env.FIREBASE_PROJECT_ID) return process.env.FIREBASE_PROJECT_ID;
  if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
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
  if (path) {
    const json = JSON.parse(readFileSync(resolve(path), 'utf8'));
    return cert(json);
  }

  // Dernier recours : identifiants par défaut de Google Cloud.
  return undefined;
}

function slugify(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

async function ensureUserProfile(db, auth, email, options) {
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    if (error?.code === 'auth/user-not-found') {
      console.warn(
        `⚠  Aucun compte Firebase Auth pour ${email}. Inscrivez-vous d'abord dans l'application, puis relancez le script.`,
      );
      return null;
    }
    throw error;
  }

  const ref = db.collection('users').doc(user.uid);
  const snapshot = await ref.get();
  const nom = user.displayName?.trim() || email.split('@')[0];

  if (!snapshot.exists) {
    console.log(`  + profil créé pour ${email} (${user.uid})`);
    if (!options.dryRun) {
      await ref.set({
        nom,
        email: user.email ?? email,
        groupId: options.groupId ?? null,
        responsableUid: options.responsableUid ?? null,
        role: options.role,
        totalPoints: 0,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
  } else if (!options.dryRun) {
    await ref.update({
      role: options.role,
      ...('groupId' in options ? { groupId: options.groupId ?? null } : {}),
      ...('responsableUid' in options ? { responsableUid: options.responsableUid ?? null } : {}),
    });
    console.log(`  ↻ profil mis à jour pour ${email} (rôle ${options.role})`);
  }

  return user.uid;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(
      [
        'Usage : npm run seed -- [options]',
        '',
        '  --group "Nom"        Crée le groupe (identifiant déterministe).',
        '  --admin email        Promeut le compte en administrateur.',
        '  --validator email    Promeut le compte en validateur (avec --group).',
        '  --responsable email  Promeut le compte en responsable général (sans groupe).',
        '  --leader email       Promeut le compte en leader (avec --group si fourni).',
        '  --supervisor email   Responsable général des leaders de cette commande.',
        '  --dry-run            Simule sans écrire.',
        '',
        'Variables : GOOGLE_APPLICATION_CREDENTIALS, FIREBASE_PROJECT_ID.',
      ].join('\n'),
    );
    return;
  }

  const projectId = readProjectId();
  if (!projectId) throw new Error('Projet Firebase introuvable (FIREBASE_PROJECT_ID ou .firebaserc).');

  const credential = loadCredential();
  if (getApps().length === 0) {
    initializeApp({ projectId, ...(credential ? { credential } : {}) });
  }
  const db = getFirestore();
  const auth = getAuth();

  console.log(`Projet : ${projectId}${options.dryRun ? ' (simulation)' : ''}`);

  console.log('\nTypes d’activité :');
  for (const type of ACTIVITY_TYPES) {
    console.log(`  • ${type.id} — ${type.libelle} (${type.points} pts)`);
    if (!options.dryRun) {
      await db.collection('activityTypes').doc(type.id).set(
        {
          libelle: type.libelle,
          points: type.points,
          validationRequise: true,
          actif: true,
          ordre: type.ordre,
        },
        { merge: true },
      );
    }
  }

  const groupNames = options.groups.filter(Boolean);
  const groupIds = [];
  if (options.validators.length > 0 && groupNames.length === 0) {
    groupNames.push(DEFAULT_GROUP_NAME);
  }

  if (groupNames.length > 0) {
    console.log('\nGroupes :');
    for (const name of groupNames) {
      const id = name === DEFAULT_GROUP_NAME ? DEFAULT_GROUP_ID : `groupe_${slugify(name)}`;
      groupIds.push(id);
      console.log(`  • ${id} — ${name}`);
      if (!options.dryRun) {
        await db.collection('groups').doc(id).set(
          {
            nom: name,
            responsableUid: null,
            parentGroupId: null,
            createdAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      }
    }
  }

  if (options.admins.length > 0) {
    console.log('\nAdministrateurs :');
    for (const email of options.admins) {
      await ensureUserProfile(db, auth, email.trim(), {
        role: 'admin',
        groupId: groupIds[0] ?? null,
      });
    }
  }

  if (options.validators.length > 0) {
    console.log('\nResponsables :');
    for (const email of options.validators) {
      await ensureUserProfile(db, auth, email.trim(), {
        role: 'validateur',
        groupId: groupIds[0] ?? DEFAULT_GROUP_ID,
      });
    }
  }

  if (options.responsables.length > 0) {
    console.log('\nResponsables généraux :');
    for (const email of options.responsables) {
      await ensureUserProfile(db, auth, email.trim(), {
        role: 'responsable',
        groupId: null,
        responsableUid: null,
      });
    }
  }

  let supervisorUid = null;
  if (options.supervisor.trim()) {
    try {
      supervisorUid = (await auth.getUserByEmail(options.supervisor.trim())).uid;
    } catch {
      throw new Error(`Responsable introuvable : ${options.supervisor}`);
    }
  }

  if (options.leaders.length > 0) {
    console.log('\nLeaders :');
    for (const email of options.leaders) {
      await ensureUserProfile(db, auth, email.trim(), {
        role: 'leader',
        groupId: groupIds[0] ?? null,
        responsableUid: supervisorUid,
      });
    }
  }

  console.log('\nTerminé. Les barèmes sont modifiables depuis l’écran Administration.');
}

main().catch((error) => {
  console.error(`\nÉchec du seed : ${error?.message ?? error}`);
  if (error?.code === 'app/invalid-credential' || error?.code === 'ENOENT') {
    console.error(
      'Vérifiez GOOGLE_APPLICATION_CREDENTIALS (compte de service) ou FIREBASE_SERVICE_ACCOUNT.',
    );
  }
  process.exitCode = 1;
});
