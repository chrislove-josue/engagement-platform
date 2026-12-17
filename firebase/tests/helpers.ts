import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';

const here = dirname(fileURLToPath(import.meta.url));

export const RULES = readFileSync(join(here, '..', 'firestore.rules'), 'utf8');

export const UIDS = {
  admin: 'admin000000000000000000000001',
  validateur: 'valid00000000000000000000001',
  leader: 'leader0000000000000000000001',
  leaderNouveau: 'leader0000000000000000000002',
  responsable: 'responsable00000000000000001',
  responsableAutre: 'responsable00000000000000002',
  membre: 'membre000000000000000000001',
  membre2: 'membre000000000000000000002',
  etranger: 'etrang000000000000000000001',
} as const;

export const GROUPS = {
  pilote: 'groupe-pilote',
  autre: 'groupe-autre',
} as const;

export const TYPES = {
  rapport: 'rapport',
  programme: 'programme',
  inactif: 'inactif',
} as const;

/** Date locale au format YYYY-MM-DD (identique à shared/src/ids.ts). */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function submissionId(uid: string, typeId = TYPES.rapport, date?: Date): string {
  return `${uid}_${typeId}_${dateKey(date)}`;
}

export async function createTestEnv(): Promise<RulesTestEnvironment> {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  return initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT ?? 'demo-engagement',
    firestore: {
      rules: RULES,
      host,
      port: Number(port),
    },
  });
}

/** Données de base écrites en contournant les règles. */
export async function seed(env: RulesTestEnvironment): Promise<void> {
  await env.withSecurityRulesDisabled(async (context) => {
    const { doc, setDoc } = await import('firebase/firestore');
    const db = context.firestore();
    const createdAt = new Date();

    for (const [id, group] of Object.entries(GROUPS)) {
      await setDoc(doc(db, 'groups', group), {
        nom: id === 'pilote' ? 'Groupe pilote' : 'Groupe autre',
        responsableUid: id === 'pilote' ? UIDS.leader : null,
        parentGroupId: null,
        createdAt,
      });
    }

    await setDoc(doc(db, 'users', UIDS.admin), {
      nom: 'Admin Plateforme',
      email: 'admin@test.dev',
      groupId: GROUPS.pilote,
      role: 'admin',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.validateur), {
      nom: 'Valérie Validatrice',
      email: 'validateur@test.dev',
      groupId: GROUPS.pilote,
      role: 'validateur',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.leader), {
      nom: 'Léa Leader',
      email: 'leader@test.dev',
      groupId: GROUPS.pilote,
      responsableUid: UIDS.responsable,
      role: 'leader',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.leaderNouveau), {
      nom: 'Nouveau Leader',
      email: 'leader-nouveau@test.dev',
      groupId: null,
      responsableUid: UIDS.responsableAutre,
      role: 'leader',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.responsable), {
      nom: 'Timao Responsable',
      email: 'responsable@test.dev',
      groupId: null,
      responsableUid: null,
      role: 'responsable',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.responsableAutre), {
      nom: 'Autre Responsable',
      email: 'responsable2@test.dev',
      groupId: null,
      responsableUid: null,
      role: 'responsable',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.membre), {
      nom: 'Membre Un',
      email: 'membre@test.dev',
      groupId: GROUPS.pilote,
      role: 'membre',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.membre2), {
      nom: 'Membre Deux',
      email: 'membre2@test.dev',
      groupId: GROUPS.pilote,
      role: 'membre',
      totalPoints: 0,
      createdAt,
    });
    await setDoc(doc(db, 'users', UIDS.etranger), {
      nom: 'Membre Étranger',
      email: 'etranger@test.dev',
      groupId: GROUPS.autre,
      role: 'membre',
      totalPoints: 0,
      createdAt,
    });

    await setDoc(doc(db, 'activityTypes', TYPES.rapport), {
      libelle: "Rapport d'activité",
      points: 1,
      validationRequise: true,
      actif: true,
      ordre: 1,
    });
    await setDoc(doc(db, 'activityTypes', TYPES.programme), {
      libelle: 'Participation à un programme',
      points: 3,
      validationRequise: true,
      actif: true,
      ordre: 2,
    });
    await setDoc(doc(db, 'activityTypes', TYPES.inactif), {
      libelle: 'Type désactivé',
      points: 5,
      validationRequise: true,
      actif: false,
      ordre: 3,
    });
  });
}
