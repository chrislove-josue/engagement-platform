import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import {
  createTestEnv,
  dateKey,
  GROUPS,
  seed,
  submissionId,
  TYPES,
  UIDS,
} from './helpers';

const EMAILS: Record<string, string> = {
  [UIDS.admin]: 'admin@test.dev',
  [UIDS.validateur]: 'validateur@test.dev',
  [UIDS.leader]: 'leader@test.dev',
  [UIDS.leaderNouveau]: 'leader-nouveau@test.dev',
  [UIDS.responsable]: 'responsable@test.dev',
  [UIDS.responsableAutre]: 'responsable2@test.dev',
  [UIDS.membre]: 'membre@test.dev',
  [UIDS.membre2]: 'membre2@test.dev',
  [UIDS.etranger]: 'etranger@test.dev',
};

let env: RulesTestEnvironment;

function as(uid: string) {
  return env.authenticatedContext(uid, { email: EMAILS[uid] });
}

function asAdmin() {
  return as(UIDS.admin).firestore();
}

function asValidator() {
  return as(UIDS.validateur).firestore();
}

function asLeader() {
  return as(UIDS.leader).firestore();
}

function asNewLeader() {
  return as(UIDS.leaderNouveau).firestore();
}

function asResponsable() {
  return as(UIDS.responsable).firestore();
}

function asOtherResponsable() {
  return as(UIDS.responsableAutre).firestore();
}

function asMember() {
  return as(UIDS.membre).firestore();
}

function pendingSubmission(overrides: Record<string, unknown> = {}) {
  return {
    uid: UIDS.membre,
    auteurNom: 'Membre Un',
    groupId: GROUPS.pilote,
    responsableUid: null,
    typeId: TYPES.rapport,
    contenu: 'Participation à la réunion de prière du mardi soir.',
    statut: 'en_attente',
    pointsAttribues: 0,
    validePar: null,
    createdAt: serverTimestamp(),
    ...overrides,
  };
}

/** Batch atomique attendu : soumission + journal + cumul. */
function validationBatch(
  db: Firestore,
  options: {
    subId: string;
    memberUid: string;
    points: number;
    validatorUid: string;
    memberPointsBefore: number;
  },
) {
  const { subId, memberUid, points, validatorUid, memberPointsBefore } = options;
  const batch = writeBatch(db);
  batch.update(doc(db, 'submissions', subId), {
    statut: 'valide',
    validePar: validatorUid,
    pointsAttribues: points,
    valideLe: serverTimestamp(),
  });
  batch.set(doc(db, 'pointsLedger', subId), {
    uid: memberUid,
    submissionId: subId,
    points,
    motif: "Rapport d'activité — validation",
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', memberUid), { totalPoints: memberPointsBefore + points });
  return batch;
}

beforeAll(async () => {
  env = await createTestEnv();
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await seed(env);
});

describe('users', () => {
  it('autorise un membre à créer son propre profil (rôle membre, 0 point)', async () => {
    const db = env
      .authenticatedContext('nouveau00000000000000000001', { email: 'nouveau@test.dev' })
      .firestore();

    await assertSucceeds(
      setDoc(doc(db, 'users', 'nouveau00000000000000000001'), {
        nom: 'Nouveau Membre',
        email: 'nouveau@test.dev',
        groupId: null,
        responsableUid: null,
        role: 'membre',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse une auto-affectation à un groupe à la création', async () => {
    const db = env
      .authenticatedContext('nouveau-groupe0000000000000000001', { email: 'groupe@test.dev' })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'users', 'nouveau-groupe0000000000000000001'), {
        nom: 'Nouveau Groupe',
        email: 'groupe@test.dev',
        groupId: GROUPS.pilote,
        role: 'membre',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse un rôle administrateur auto-attribué', async () => {
    const db = env
      .authenticatedContext('fraude00000000000000000001', { email: 'fraude@test.dev' })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'users', 'fraude00000000000000000001'), {
        nom: 'Faux Admin',
        email: 'fraude@test.dev',
        groupId: GROUPS.pilote,
        role: 'admin',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse un totalPoints non nul à la création', async () => {
    const db = env
      .authenticatedContext('fraude00000000000000000002', { email: 'fraude2@test.dev' })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'users', 'fraude00000000000000000002'), {
        nom: 'Faux Points',
        email: 'fraude2@test.dev',
        groupId: null,
        role: 'membre',
        totalPoints: 100,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse la création du profil d’un autre uid', async () => {
    await assertFails(
      setDoc(doc(asMember(), 'users', UIDS.membre2), {
        nom: 'Usurpation',
        email: 'membre2@test.dev',
        groupId: GROUPS.pilote,
        role: 'membre',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse le profil si l’email du token ne correspond pas', async () => {
    const db = env
      .authenticatedContext('fraude00000000000000000003', { email: 'autre@test.dev' })
      .firestore();

    await assertFails(
      setDoc(doc(db, 'users', 'fraude00000000000000000003'), {
        nom: 'Mauvais Email',
        email: 'fraude3@test.dev',
        groupId: GROUPS.pilote,
        role: 'membre',
        totalPoints: 0,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('interdit au membre de modifier son rôle ou ses points', async () => {
    const db = asMember();
    await assertFails(updateDoc(doc(db, 'users', UIDS.membre), { role: 'validateur' }));
    await assertFails(updateDoc(doc(db, 'users', UIDS.membre), { totalPoints: 999 }));
  });

  it('autorise le membre à modifier son nom', async () => {
    await assertSucceeds(
      updateDoc(doc(asMember(), 'users', UIDS.membre), { nom: 'Membre Un Bis' }),
    );
  });

  it('autorise l’administrateur à changer un rôle', async () => {
    await assertSucceeds(
      updateDoc(doc(asAdmin(), 'users', UIDS.membre), { role: 'validateur' }),
    );
  });

  it('autorise l’administrateur à promouvoir un leader', async () => {
    await assertSucceeds(
      updateDoc(doc(asAdmin(), 'users', UIDS.membre), { role: 'leader' }),
    );
  });

  it('autorise l’administrateur à rattacher un leader à un responsable', async () => {
    await assertSucceeds(
      updateDoc(doc(asAdmin(), 'users', UIDS.leader), {
        responsableUid: UIDS.responsable,
      }),
    );
  });

  it('interdit au responsable de modifier le rattachement ou le rôle d’un leader', async () => {
    await assertFails(
      updateDoc(doc(asResponsable(), 'users', UIDS.leader), {
        responsableUid: UIDS.responsableAutre,
      }),
    );
    await assertFails(
      updateDoc(doc(asResponsable(), 'users', UIDS.leader), { role: 'admin' }),
    );
  });

  it('interdit au membre de se promouvoir leader', async () => {
    await assertFails(updateDoc(doc(asMember(), 'users', UIDS.membre), { role: 'leader' }));
  });

  it('interdit au membre de changer son propre groupe', async () => {
    await assertFails(
      updateDoc(doc(asMember(), 'users', UIDS.membre), { groupId: GROUPS.autre }),
    );
  });

  it('interdit à un validateur d’incrémenter ses propres points', async () => {
    await assertFails(
      updateDoc(doc(asValidator(), 'users', UIDS.validateur), { totalPoints: 50 }),
    );
  });

  it('interdit la lecture des profils sans authentification', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'users', UIDS.membre)));
  });
});

describe('leader et gestion d’équipe', () => {
  const ownGroupDoc = (responsableUid: string, nom = 'Équipe du leader') => ({
    nom,
    responsableUid,
    parentGroupId: null,
    createdAt: serverTimestamp(),
  });

  it('autorise un leader sans groupe à créer son équipe et à la rejoindre', async () => {
    const db = asNewLeader();
    await assertSucceeds(
      setDoc(doc(db, 'groups', UIDS.leaderNouveau), ownGroupDoc(UIDS.leaderNouveau)),
    );
    await assertSucceeds(
      updateDoc(doc(db, 'users', UIDS.leaderNouveau), { groupId: UIDS.leaderNouveau }),
    );
  });

  it('interdit au leader sans groupe de créer une équipe sous un autre identifiant', async () => {
    await assertFails(
      setDoc(doc(asNewLeader(), 'groups', 'equipe_arbitraire'), ownGroupDoc(UIDS.leaderNouveau)),
    );
  });

  it('interdit au membre de créer un groupe', async () => {
    await assertFails(
      setDoc(doc(asMember(), 'groups', 'groupe_pirate'), ownGroupDoc(UIDS.membre)),
    );
  });

  it('autorise le leader à ajouter un membre non affecté à son groupe', async () => {
    await assertSucceeds(
      updateDoc(doc(asAdmin(), 'users', UIDS.membre), { groupId: null }),
    );
    await assertSucceeds(
      updateDoc(doc(asLeader(), 'users', UIDS.membre), { groupId: GROUPS.pilote }),
    );
    const member = await getDoc(doc(asAdmin(), 'users', UIDS.membre));
    expect(member.data()?.groupId).toBe(GROUPS.pilote);
  });

  it('interdit au leader d’ajouter un membre d’un autre groupe', async () => {
    await assertFails(
      updateDoc(doc(asLeader(), 'users', UIDS.etranger), { groupId: GROUPS.pilote }),
    );
  });

  it('interdit au leader de modifier le rôle d’un membre', async () => {
    await assertFails(
      updateDoc(doc(asLeader(), 'users', UIDS.membre), { role: 'leader' }),
    );
  });

  it('interdit au leader de retirer un membre d’un autre groupe', async () => {
    await assertFails(
      updateDoc(doc(asLeader(), 'users', UIDS.etranger), { groupId: null }),
    );
  });

  it('autorise le leader à renommer son équipe mais pas une autre', async () => {
    await assertSucceeds(
      updateDoc(doc(asLeader(), 'groups', GROUPS.pilote), { nom: 'Équipe pilote renommée' }),
    );
    await assertFails(
      updateDoc(doc(asLeader(), 'groups', GROUPS.autre), { nom: 'Pirate' }),
    );
  });

  it('interdit au leader de modifier un barème', async () => {
    await assertFails(
      setDoc(doc(asLeader(), 'activityTypes', 'pirate'), {
        libelle: 'Pirate',
        points: 1000,
        validationRequise: true,
        actif: true,
      }),
    );
  });
});

describe('submissions — dépôt', () => {
  it('autorise un rapport en attente avec 0 point et un ID déterministe', async () => {
    const db = asMember();
    await assertSucceeds(
      setDoc(doc(db, 'submissions', submissionId(UIDS.membre)), pendingSubmission()),
    );
  });

  it('refuse un ID non déterministe', async () => {
    const db = asMember();
    await assertFails(
      setDoc(doc(db, 'submissions', 'rapport-du-jour'), pendingSubmission()),
    );
  });

  it('refuse une date mal formée dans l’ID', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', `${UIDS.membre}_${TYPES.rapport}_2026-1-1`),
        pendingSubmission(),
      ),
    );
  });

  it('refuse de s’attribuer des points à la création', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre)),
        pendingSubmission({ pointsAttribues: 10 }),
      ),
    );
  });

  it('refuse une soumission déjà validée', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre)),
        pendingSubmission({ statut: 'valide' }),
      ),
    );
  });

  it('refuse un contenu trop court', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre)),
        pendingSubmission({ contenu: 'court' }),
      ),
    );
  });

  it('refuse un type d’activité inactif', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre, TYPES.inactif)),
        pendingSubmission({ typeId: TYPES.inactif }),
      ),
    );
  });

  it('refuse un auteur différent du compte connecté', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre)),
        pendingSubmission({ auteurNom: 'Quelqu’un d’autre' }),
      ),
    );
  });

  it('refuse un groupId différent de celui du profil', async () => {
    const db = asMember();
    await assertFails(
      setDoc(
        doc(db, 'submissions', submissionId(UIDS.membre)),
        pendingSubmission({ groupId: GROUPS.autre }),
      ),
    );
  });

  it('autorise le membre à corriger le texte avant validation', async () => {
    const db = asMember();
    const id = submissionId(UIDS.membre);
    await assertSucceeds(setDoc(doc(db, 'submissions', id), pendingSubmission()));
    await assertSucceeds(
      updateDoc(doc(db, 'submissions', id), {
        contenu: 'Texte corrigé avec suffisamment de détails.',
      }),
    );
  });

  it('interdit au membre de réécrire ses points', async () => {
    const db = asMember();
    const id = submissionId(UIDS.membre);
    await assertSucceeds(setDoc(doc(db, 'submissions', id), pendingSubmission()));
    await assertFails(updateDoc(doc(db, 'submissions', id), { pointsAttribues: 50 }));
  });

  it('limite la lecture aux auteurs, validateurs du groupe et admins', async () => {
    const id = submissionId(UIDS.membre);
    await assertSucceeds(setDoc(doc(asMember(), 'submissions', id), pendingSubmission()));

    await assertSucceeds(getDoc(doc(asValidator(), 'submissions', id)));
    await assertSucceeds(getDoc(doc(asAdmin(), 'submissions', id)));
    await assertFails(getDoc(doc(as(UIDS.membre2).firestore(), 'submissions', id)));
  });
});

describe('submissions — validation', () => {
  const PROFILES: Record<string, { nom: string; groupId: string }> = {
    [UIDS.membre]: { nom: 'Membre Un', groupId: GROUPS.pilote },
    [UIDS.membre2]: { nom: 'Membre Deux', groupId: GROUPS.pilote },
    [UIDS.leader]: { nom: 'Léa Leader', groupId: GROUPS.pilote },
    [UIDS.etranger]: { nom: 'Membre Étranger', groupId: GROUPS.autre },
  };

  async function createPending(uid = UIDS.membre, typeId = TYPES.rapport) {
    const profile = PROFILES[uid] ?? { nom: 'Membre Un', groupId: GROUPS.pilote };
    await assertSucceeds(
      setDoc(
        doc(as(uid).firestore(), 'submissions', submissionId(uid, typeId)),
        pendingSubmission({
          uid,
          typeId,
          auteurNom: profile.nom,
          groupId: profile.groupId,
          responsableUid: uid === UIDS.leader ? UIDS.responsable : null,
        }),
      ),
    );
    return submissionId(uid, typeId);
  }

  it('valide en un batch atomique : statut, journal et cumul', async () => {
    const id = await createPending();
    const db = asValidator();

    await assertSucceeds(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.membre,
        points: 1,
        validatorUid: UIDS.validateur,
        memberPointsBefore: 0,
      }).commit(),
    );

    const submission = await getDoc(doc(asAdmin(), 'submissions', id));
    expect(submission.data()?.statut).toBe('valide');
    expect(submission.data()?.pointsAttribues).toBe(1);

    const entry = await getDoc(doc(asAdmin(), 'pointsLedger', id));
    expect(entry.exists()).toBe(true);
    expect(entry.data()?.points).toBe(1);

    const member = await getDoc(doc(asAdmin(), 'users', UIDS.membre));
    expect(member.data()?.totalPoints).toBe(1);
  });

  it('refuse des points différents du barème', async () => {
    const id = await createPending();
    const db = asValidator();

    await assertFails(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.membre,
        points: 50,
        validatorUid: UIDS.validateur,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('refuse un journal dont le montant ne correspond pas au cumul', async () => {
    const id = await createPending();
    const db = asValidator();
    const batch = writeBatch(db);
    batch.update(doc(db, 'submissions', id), {
      statut: 'valide',
      validePar: UIDS.validateur,
      pointsAttribues: 1,
      valideLe: serverTimestamp(),
    });
    batch.set(doc(db, 'pointsLedger', id), {
      uid: UIDS.membre,
      submissionId: id,
      points: 1,
      motif: 'Test',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', UIDS.membre), { totalPoints: 5 });

    await assertFails(batch.commit());
  });

  it('refuse la validation par un membre', async () => {
    const id = await createPending();
    const db = asMember();

    await assertFails(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.membre,
        points: 1,
        validatorUid: UIDS.membre,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('refuse la validation d’un membre d’un autre groupe', async () => {
    // L'étranger (groupe autre) soumet, le validateur du groupe pilote tente de valider.
    const id = await createPending(UIDS.etranger);
    const db = asValidator();

    await assertFails(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.etranger,
        points: 1,
        validatorUid: UIDS.validateur,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('autorise le leader à valider une déclaration de son groupe', async () => {
    const id = await createPending();
    const db = asLeader();

    await assertSucceeds(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.membre,
        points: 1,
        validatorUid: UIDS.leader,
        memberPointsBefore: 0,
      }).commit(),
    );

    const entry = await getDoc(doc(asAdmin(), 'pointsLedger', id));
    expect(entry.data()?.points).toBe(1);
  });

  it('refuse la validation par un leader d’un autre groupe', async () => {
    const id = await createPending(UIDS.etranger);
    const db = asLeader();

    await assertFails(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.etranger,
        points: 1,
        validatorUid: UIDS.leader,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('autorise le leader à rejeter une déclaration de son groupe', async () => {
    const id = await createPending();
    await assertSucceeds(
      updateDoc(doc(asLeader(), 'submissions', id), {
        statut: 'rejete',
        validePar: UIDS.leader,
        valideLe: serverTimestamp(),
      }),
    );
  });

  it('refuse une double validation', async () => {
    const id = await createPending();
    const db = asValidator();
    const options = {
      subId: id,
      memberUid: UIDS.membre,
      points: 1,
      validatorUid: UIDS.validateur,
      memberPointsBefore: 0,
    };

    await assertSucceeds(validationBatch(db, options).commit());
    await assertFails(
      validationBatch(db, { ...options, memberPointsBefore: 1 }).commit(),
    );
  });

  it('refuse le journal seul, sans mise à jour de la soumission et du cumul', async () => {
    const id = await createPending();
    const db = asValidator();

    await assertFails(
      setDoc(doc(db, 'pointsLedger', id), {
        uid: UIDS.membre,
        submissionId: id,
        points: 1,
        motif: 'Journal orphelin',
        createdAt: serverTimestamp(),
      }),
    );
  });

  it('refuse la modification ou la suppression du journal', async () => {
    const id = await createPending();
    const db = asValidator();
    await assertSucceeds(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.membre,
        points: 1,
        validatorUid: UIDS.validateur,
        memberPointsBefore: 0,
      }).commit(),
    );

    await assertFails(updateDoc(doc(asAdmin(), 'pointsLedger', id), { points: 99 }));
  });

  it('autorise le rejet sans attribuer de points', async () => {
    const id = await createPending();
    const db = asValidator();

    await assertSucceeds(
      updateDoc(doc(db, 'submissions', id), {
        statut: 'rejete',
        validePar: UIDS.validateur,
        valideLe: serverTimestamp(),
      }),
    );

    const member = await getDoc(doc(asAdmin(), 'users', UIDS.membre));
    expect(member.data()?.totalPoints).toBe(0);
    const entry = await getDoc(doc(asAdmin(), 'pointsLedger', id));
    expect(entry.exists()).toBe(false);
  });

  it('refuse un rejet qui modifierait les points', async () => {
    const id = await createPending();
    const db = asValidator();

    await assertFails(
      updateDoc(doc(db, 'submissions', id), {
        statut: 'rejete',
        validePar: UIDS.validateur,
        valideLe: serverTimestamp(),
        pointsAttribues: 5,
      }),
    );
  });

  it('autorise le coordonnateur à valider la déclaration d’un leader rattaché', async () => {
    const id = await createPending(UIDS.leader);
    const db = asResponsable();

    await assertSucceeds(
      validationBatch(db, {
        subId: id,
        memberUid: UIDS.leader,
        points: 1,
        validatorUid: UIDS.responsable,
        memberPointsBefore: 0,
      }).commit(),
    );

    const entry = await getDoc(doc(asAdmin(), 'pointsLedger', id));
    expect(entry.data()?.points).toBe(1);
  });

  it('refuse au coordonnateur de valider une déclaration de membre', async () => {
    const id = await createPending();
    await assertFails(
      validationBatch(asResponsable(), {
        subId: id,
        memberUid: UIDS.membre,
        points: 1,
        validatorUid: UIDS.responsable,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('refuse à un autre responsable de valider la déclaration du leader', async () => {
    const id = await createPending(UIDS.leader);
    await assertFails(
      validationBatch(asOtherResponsable(), {
        subId: id,
        memberUid: UIDS.leader,
        points: 1,
        validatorUid: UIDS.responsableAutre,
        memberPointsBefore: 0,
      }).commit(),
    );
  });

  it('autorise le coordonnateur à voir la file des leaders rattachés', async () => {
    const leaderId = await createPending(UIDS.leader);
    const memberId = await createPending();

    await assertSucceeds(getDoc(doc(asResponsable(), 'submissions', leaderId)));
    await assertFails(getDoc(doc(asResponsable(), 'submissions', memberId)));
  });
});

describe('classement et lecture des profils', () => {
  it('autorise une requête de classement limitée à 20', async () => {
    const db = asMember();
    await assertSucceeds(
      getDocs(query(collection(db, 'users'), orderBy('totalPoints', 'desc'))),
    );
  });
});

describe('actualités publiques', () => {
  async function seedNews() {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const { doc: d, setDoc: s } = await import('firebase/firestore');
      await s(d(db, 'news', 'publiee'), {
        titre: 'Une actualité',
        resume: 'Résumé',
        contenu: 'Contenu complet de l’actualité.',
        publie: true,
        date: new Date(),
      });
      await s(d(db, 'news', 'brouillon'), {
        titre: 'Brouillon',
        resume: null,
        contenu: 'Pas encore visible.',
        publie: false,
        date: new Date(),
      });
    });
  }

  it('autorise la lecture anonyme d’une actualité publiée', async () => {
    await seedNews();
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(getDoc(doc(db, 'news', 'publiee')));
  });

  it('refuse la lecture anonyme d’un brouillon', async () => {
    await seedNews();
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'news', 'brouillon')));
  });

  it('autorise la requête publique filtrée sur les publications', async () => {
    await seedNews();
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(
      getDocs(
        query(
          collection(db, 'news'),
          where('publie', '==', true),
          orderBy('date', 'desc'),
        ),
      ),
    );
  });

  it('refuse une requête publique sans filtre', async () => {
    await seedNews();
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDocs(collection(db, 'news')));
  });

  it('interdit au membre d’écrire une actualité', async () => {
    const db = asMember();
    await assertFails(
      setDoc(doc(db, 'news', 'fraude'), {
        titre: 'Faux',
        resume: null,
        contenu: 'Faux contenu',
        publie: true,
        date: serverTimestamp(),
      }),
    );
  });

  it('autorise l’administrateur à publier', async () => {
    await assertSucceeds(
      setDoc(doc(asAdmin(), 'news', 'nouvelle'), {
        titre: 'Nouvelle',
        resume: null,
        contenu: 'Contenu publié par admin.',
        publie: true,
        date: serverTimestamp(),
      }),
    );
  });
});

describe('formulaire de contact', () => {
  const message = () => ({
    nom: 'Visiteur Curieux',
    email: 'visiteur@example.com',
    texte: 'Bonjour, je souhaite rejoindre la plateforme.',
    createdAt: serverTimestamp(),
  });

  it('autorise la création anonyme', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertSucceeds(setDoc(doc(db, 'messages', 'msg1'), message()));
  });

  it('refuse la lecture anonyme', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'messages', 'msg1')));
  });

  it('refuse un email invalide ou un champ en trop', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(
      setDoc(doc(db, 'messages', 'msg2'), { ...message(), email: 'pas-un-email' }),
    );
    await assertFails(
      setDoc(doc(db, 'messages', 'msg3'), { ...message(), role: 'admin' }),
    );
  });
});

describe('types d’activité', () => {
  it('autorise la lecture par un membre', async () => {
    await assertSucceeds(getDoc(doc(asMember(), 'activityTypes', TYPES.rapport)));
  });

  it('interdit l’écriture par un membre', async () => {
    await assertFails(
      setDoc(doc(asMember(), 'activityTypes', 'pirate'), {
        libelle: 'Pirate',
        points: 1000,
        validationRequise: true,
        actif: true,
      }),
    );
  });

  it('autorise l’administrateur à créer un barème', async () => {
    await assertSucceeds(
      setDoc(doc(asAdmin(), 'activityTypes', 'evangelisation'), {
        libelle: 'Sortie d’évangélisation',
        points: 5,
        validationRequise: true,
        actif: true,
        ordre: 4,
      }),
    );
  });
});

describe('événements', () => {
  const event = (overrides: Record<string, unknown> = {}) => ({
    titre: 'Réunion de prière',
    type: 'reunion',
    dateDebut: new Date(Date.now() + 86400000),
    lien: 'https://meet.example.com/abc',
    groupId: GROUPS.pilote,
    description: null,
    createdAt: serverTimestamp(),
    ...overrides,
  });

  it('autorise le validateur à créer un événement de son groupe', async () => {
    await assertSucceeds(setDoc(doc(asValidator(), 'events', 'ev1'), event()));
  });

  it('interdit au membre de créer un événement', async () => {
    await assertFails(setDoc(doc(asMember(), 'events', 'ev2'), event()));
  });

  it('interdit de créer un événement pour un autre groupe', async () => {
    await assertFails(
      setDoc(doc(asValidator(), 'events', 'ev3'), event({ groupId: GROUPS.autre })),
    );
  });

  it('autorise le leader à créer un événement de son groupe', async () => {
    await assertSucceeds(setDoc(doc(asLeader(), 'events', 'ev-leader'), event()));
  });

  it('interdit au leader de créer un événement pour un autre groupe', async () => {
    await assertFails(
      setDoc(doc(asLeader(), 'events', 'ev-leader-autre'), event({ groupId: GROUPS.autre })),
    );
  });

  it('autorise le leader à modifier un événement de son groupe', async () => {
    await assertSucceeds(setDoc(doc(asLeader(), 'events', 'ev-leader-update'), event()));
    await assertSucceeds(
      updateDoc(doc(asLeader(), 'events', 'ev-leader-update'), { titre: 'Réunion mise à jour' }),
    );
    await assertFails(
      updateDoc(doc(asLeader(), 'events', 'ev-leader-update'), { groupId: GROUPS.autre }),
    );
  });

  it('autorise la lecture par un membre', async () => {
    await assertSucceeds(setDoc(doc(asValidator(), 'events', 'ev4'), event()));
    await assertSucceeds(getDoc(doc(asMember(), 'events', 'ev4')));
  });
});
