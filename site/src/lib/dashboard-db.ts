import {
  asDate,
  canCreateOwnGroup,
  canValidate,
  formatDateTime,
  formatPoints,
  formatShortDate,
  isAdmin,
  isResponsable,
  ledgerMotif,
  levelForPoints,
  levelProgress,
  nextLevel,
  pointsToNextLevel,
  submissionId,
  type ActivityTypeDoc,
  type EventDoc,
  type EventType,
  type GroupDoc,
  type PointsEntryDoc,
  type Role,
  type SubmissionDoc,
  type SubmissionStatus,
  type UserDoc,
} from '@engagement/shared';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  initializeAuth,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';

import { ACTIVITIES } from '../data/activities';
import { loadProfile, type UserProfile } from './dashboard-auth';
import { getDb, getFirebaseApp } from './firebase';

export type ActivityType = ActivityTypeDoc & { id: string };
export type Submission = SubmissionDoc & { id: string };
export type LedgerEntry = PointsEntryDoc & { id: string };
export type EventItem = EventDoc & { id: string };
export type GroupItem = GroupDoc & { id: string };
export type MemberItem = UserDoc & { id: string };

function database(): Firestore {
  const instance = getDb();
  if (!instance) throw new Error('Firebase n’est pas configuré sur cet environnement.');
  return instance;
}

function byDateDesc<T extends { createdAt: UserDoc['createdAt'] }>(items: T[]): T[] {
  return [...items].sort(
    (a, b) => (asDate(b.createdAt)?.getTime() ?? 0) - (asDate(a.createdAt)?.getTime() ?? 0),
  );
}

/* -------------------------------------------------------------------------- */
/* Lecture (toutes les requêtes sont limitées pour le plan Spark)              */
/* -------------------------------------------------------------------------- */

export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  return loadProfile(uid);
}

export async function fetchGroup(groupId: string | null): Promise<GroupItem | null> {
  if (!groupId) return null;
  const snapshot = await getDoc(doc(database(), 'groups', groupId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...(snapshot.data() as GroupDoc) };
}

export async function fetchActivityTypes(): Promise<ActivityType[]> {
  const snapshot = await getDocs(
    query(collection(database(), 'activityTypes'), orderBy('ordre', 'asc'), limit(50)),
  );
  const types = snapshot.docs.map((item) => ({
    id: item.id,
    ...(item.data() as ActivityTypeDoc),
  }));
  return types.sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99));
}

export async function fetchOwnSubmissions(uid: string): Promise<Submission[]> {
  const snapshot = await getDocs(
    query(
      collection(database(), 'submissions'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    ),
  );
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as SubmissionDoc) }));
}

export async function fetchOwnLedger(uid: string): Promise<LedgerEntry[]> {
  const snapshot = await getDocs(
    query(
      collection(database(), 'pointsLedger'),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    ),
  );
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as PointsEntryDoc) }));
}

/** Rapports d'un groupe (tri côté client : pas d'index composite supplémentaire). */
export async function fetchGroupSubmissions(groupId: string): Promise<Submission[]> {
  const snapshot = await getDocs(
    query(collection(database(), 'submissions'), where('groupId', '==', groupId), limit(60)),
  );
  return byDateDesc(
    snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as SubmissionDoc) })),
  );
}

/** File de validation : admin = tout ; responsable = leaders rattachés ; leader/validateur = son groupe. */
export async function fetchValidationQueue(profile: UserProfile): Promise<Submission[]> {
  if (!canValidate(profile.role)) return [];

  let constraints: QueryConstraint[];
  if (isAdmin(profile.role)) {
    constraints = [where('statut', '==', 'en_attente'), limit(60)];
  } else if (isResponsable(profile.role)) {
    // Le rattachement est copié sur la soumission (responsableUid) ; pas de filtre groupId.
    // NOTE: Firestore peut exiger un index composite (responsableUid + statut + createdAt/order client).
    constraints = [
      where('responsableUid', '==', profile.id),
      where('statut', '==', 'en_attente'),
      limit(60),
    ];
  } else {
    if (!profile.groupId) return [];
    constraints = [
      where('groupId', '==', profile.groupId),
      where('statut', '==', 'en_attente'),
      limit(60),
    ];
  }

  const snapshot = await getDocs(query(collection(database(), 'submissions'), ...constraints));
  return byDateDesc(
    snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as SubmissionDoc) })),
  );
}

export async function fetchAllSubmissions(): Promise<Submission[]> {
  const snapshot = await getDocs(query(collection(database(), 'submissions'), limit(60)));
  return byDateDesc(
    snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as SubmissionDoc) })),
  );
}

export async function fetchUpcomingEvents(): Promise<EventItem[]> {
  const snapshot = await getDocs(
    query(
      collection(database(), 'events'),
      where('dateDebut', '>=', new Date()),
      orderBy('dateDebut', 'asc'),
      limit(30),
    ),
  );
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as EventDoc) }));
}

export async function fetchGroups(): Promise<GroupItem[]> {
  const snapshot = await getDocs(query(collection(database(), 'groups'), limit(100)));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as GroupDoc) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export async function fetchMembers(): Promise<MemberItem[]> {
  const snapshot = await getDocs(
    query(collection(database(), 'users'), orderBy('nom', 'asc'), limit(200)),
  );
  return snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as UserDoc) }));
}

export async function fetchGroupMembers(groupId: string): Promise<MemberItem[]> {
  const snapshot = await getDocs(
    query(collection(database(), 'users'), where('groupId', '==', groupId), limit(100)),
  );
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as UserDoc) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/* -------------------------------------------------------------------------- */
/* Déclarations                                                                */
/* -------------------------------------------------------------------------- */

export type DeclareResult = 'created' | 'duplicate';

/** Une déclaration par membre, type et jour, avec ID déterministe. */
export async function declareActivity(input: {
  profile: UserProfile;
  type: ActivityType;
  contenu: string;
}): Promise<DeclareResult> {
  const db = database();
  const id = submissionId(input.profile.id, input.type.id);
  const ref = doc(db, 'submissions', id);
  const existing = await getDoc(ref);
  if (existing.exists()) return 'duplicate';

  // Les règles Firestore exigent responsableUid: pour un leader => son responsableUid, sinon null.
  const responsableUid = input.profile.role === 'leader' ? (input.profile.responsableUid ?? null) : null;

  try {
    await setDoc(ref, {
      uid: input.profile.id,
      auteurNom: input.profile.nom,
      groupId: input.profile.groupId,
      responsableUid,
      typeId: input.type.id,
      contenu: input.contenu.trim(),
      statut: 'en_attente',
      pointsAttribues: 0,
      validePar: null,
      createdAt: serverTimestamp(),
    } satisfies Omit<SubmissionDoc, 'createdAt'> & { createdAt: unknown });
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') return 'duplicate';
    throw error;
  }

  return 'created';
}

/** Validation atomique : soumission + journal des points + cumul exact. */
export async function approveSubmission(
  validator: UserProfile,
  submission: Submission,
): Promise<number> {
  const db = database();

  return runTransaction(db, async (transaction) => {
    const submissionRef = doc(db, 'submissions', submission.id);
    const submissionSnap = await transaction.get(submissionRef);
    if (!submissionSnap.exists()) {
      throw new Error('Cette déclaration n’existe plus.');
    }

    const current = submissionSnap.data() as SubmissionDoc;
    if (current.statut !== 'en_attente') {
      throw new Error('Cette déclaration a déjà été traitée.');
    }

    const typeSnap = await transaction.get(doc(db, 'activityTypes', current.typeId));
    if (!typeSnap.exists()) {
      throw new Error('Le barème de cette activité est introuvable.');
    }
    const type = typeSnap.data() as ActivityTypeDoc;
    if (!type.actif || type.points <= 0) {
      throw new Error('Ce type d’activité n’est plus actif.');
    }

    const memberRef = doc(db, 'users', current.uid);
    const memberSnap = await transaction.get(memberRef);
    if (!memberSnap.exists()) {
      throw new Error('Le profil du membre est introuvable.');
    }
    const member = memberSnap.data() as UserDoc;

    transaction.update(submissionRef, {
      statut: 'valide',
      validePar: validator.id,
      pointsAttribues: type.points,
      valideLe: serverTimestamp(),
    });

    transaction.set(doc(db, 'pointsLedger', submission.id), {
      uid: current.uid,
      submissionId: submission.id,
      points: type.points,
      motif: ledgerMotif(type.libelle),
      createdAt: serverTimestamp(),
    });

    transaction.update(memberRef, {
      totalPoints: (member.totalPoints ?? 0) + type.points,
    });

    return type.points;
  });
}

export async function rejectSubmission(
  validator: UserProfile,
  submission: Submission,
): Promise<void> {
  await updateDoc(doc(database(), 'submissions', submission.id), {
    statut: 'rejete',
    validePar: validator.id,
    valideLe: serverTimestamp(),
  });
}

export async function updateProfileName(uid: string, nom: string): Promise<void> {
  await updateDoc(doc(database(), 'users', uid), { nom: nom.trim() });
}

/* -------------------------------------------------------------------------- */
/* Événements                                                                  */
/* -------------------------------------------------------------------------- */

export async function createEvent(input: {
  profile: UserProfile;
  titre: string;
  type: EventType;
  dateDebut: Date;
  lien: string | null;
  description: string | null;
}): Promise<void> {
  const ref = doc(collection(database(), 'events'));
  await setDoc(ref, {
    titre: input.titre.trim(),
    type: input.type,
    dateDebut: input.dateDebut,
    lien: input.lien?.trim() || null,
    groupId: input.profile.groupId,
    description: input.description?.trim() || null,
    createdAt: serverTimestamp(),
  });
}

/** La portée reste inchangée : `groupId` n'est jamais envoyé lors d'une mise à jour. */
export async function updateEvent(
  eventId: string,
  input: {
    titre: string;
    type: EventType;
    dateDebut: Date;
    lien: string | null;
    description: string | null;
  },
): Promise<void> {
  await updateDoc(doc(database(), 'events', eventId), {
    titre: input.titre.trim(),
    type: input.type,
    dateDebut: input.dateDebut,
    lien: input.lien?.trim() || null,
    description: input.description?.trim() || null,
  });
}

export async function deleteEvent(eventId: string): Promise<void> {
  await deleteDoc(doc(database(), 'events', eventId));
}

/* -------------------------------------------------------------------------- */
/* Administration                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Crée un compte avec une instance Firebase secondaire éphémère : la session
 * de l'administrateur/leader connecté n'est jamais remplacée. Le profil est
 * créé avec groupId:null et role:'membre', comme l'application mobile.
 */
export async function createUserAccount(input: {
  nom: string;
  email: string;
  password: string;
}): Promise<string> {
  const primaryApp = getFirebaseApp();
  if (!primaryApp) throw new Error('Firebase n’est pas configuré sur cet environnement.');

  const appName = `creation-compte-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const secondaryApp = initializeApp(primaryApp.options, appName);
  const secondaryAuth = initializeAuth(secondaryApp, { persistence: inMemoryPersistence });
  const secondaryDb = getFirestore(secondaryApp);

  const cleanName = input.nom.trim();
  const cleanEmail = input.email.trim();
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
      responsableUid: null,
      role: 'membre',
      totalPoints: 0,
      createdAt: serverTimestamp(),
    } satisfies Omit<UserDoc, 'createdAt'> & { createdAt: unknown });

    try {
      await updateProfile(credential.user, { displayName: cleanName });
    } catch {
      // Le nom Auth est secondaire : le profil Firestore fait foi.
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
      await firebaseSignOut(secondaryAuth);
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

export async function createGroup(nom: string, ownerUid: string | null = null): Promise<string> {
  const id = `groupe_${Date.now().toString(36)}`;
  await setDoc(doc(database(), 'groups', id), {
    nom: nom.trim(),
    responsableUid: ownerUid,
    parentGroupId: null,
    createdAt: serverTimestamp(),
  } satisfies Omit<GroupDoc, 'createdAt'> & { createdAt: unknown });
  return id;
}

/** Un leader sans groupe crée son équipe (ID = son UID) puis la rejoint. */
export async function createLeaderGroup(profile: UserProfile, nom: string): Promise<string> {
  if (!canCreateOwnGroup(profile.role, profile.groupId)) {
    throw new Error('Vous ne pouvez créer qu’une seule équipe, et seulement si vous n’avez pas encore de groupe.');
  }

  const id = profile.id;
  await setDoc(doc(database(), 'groups', id), {
    nom: nom.trim(),
    responsableUid: profile.id,
    parentGroupId: null,
    createdAt: serverTimestamp(),
  } satisfies Omit<GroupDoc, 'createdAt'> & { createdAt: unknown });
  await setMemberGroup(profile.id, id);
  return id;
}

/** Un leader ne peut modifier que le nom de son propre groupe. */
export async function renameGroup(groupId: string, nom: string): Promise<void> {
  await updateDoc(doc(database(), 'groups', groupId), { nom: nom.trim() });
}

export async function setMemberGroup(uid: string, groupId: string | null): Promise<void> {
  await updateDoc(doc(database(), 'users', uid), { groupId });
}

export async function setMemberRole(uid: string, role: Role): Promise<void> {
  await updateDoc(doc(database(), 'users', uid), { role });
}

/** Définit le coordonnateur qui pilote un leader (admin). */
export async function setLeaderResponsable(uid: string, responsableUid: string | null): Promise<void> {
  await updateDoc(doc(database(), 'users', uid), { responsableUid });
}

/** Liste les comptes ayant le rôle `responsable` (pour rattacher un leader). */
export async function fetchResponsableAccounts(): Promise<MemberItem[]> {
  const snapshot = await getDocs(
    query(collection(database(), 'users'), where('role', '==', 'responsable'), limit(100)),
  );
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as UserDoc) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

/** Leaders rattachés à un responsable donné. */
export async function fetchLeadersForResponsable(responsableUid: string): Promise<MemberItem[]> {
  const snapshot = await getDocs(
    query(
      collection(database(), 'users'),
      where('role', '==', 'leader'),
      where('responsableUid', '==', responsableUid),
      limit(100),
    ),
  );
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as UserDoc) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export async function saveActivityType(input: {
  id?: string;
  libelle: string;
  points: number;
  actif: boolean;
  ordre: number;
}): Promise<void> {
  const id = input.id ?? `activite_${Date.now().toString(36)}`;
  await setDoc(doc(database(), 'activityTypes', id), {
    libelle: input.libelle.trim(),
    points: input.points,
    validationRequise: true,
    actif: input.actif,
    ordre: input.ordre,
  } satisfies ActivityTypeDoc);
}

/* -------------------------------------------------------------------------- */
/* Libellés et utilitaires d'affichage                                         */
/* -------------------------------------------------------------------------- */

export const statusLabels: Record<SubmissionStatus, string> = {
  en_attente: 'En attente',
  valide: 'Validée',
  rejete: 'Rejetée',
};

export const eventLabels: Record<EventType, string> = {
  programme: 'Programme',
  reunion: 'Réunion',
  mobilisation: 'Mobilisation',
  evangelisation: 'Évangélisation',
  autre: 'Autre',
};

export const eventTypes: readonly EventType[] = [
  'programme',
  'reunion',
  'mobilisation',
  'evangelisation',
  'autre',
];

export const activityLabels = new Map(ACTIVITIES.map((item) => [item.typeId, item.libelle]));

export function activityLabel(typeId: string): string {
  return activityLabels.get(typeId) ?? typeId;
}

/** Value prête pour une entrée `<input type="datetime-local">`. */
export function toDateTimeLocal(date: Date): string {
  const pad = (value: number) => `${value}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export {
  asDate,
  formatDateTime,
  formatPoints,
  formatShortDate,
  levelForPoints,
  levelProgress,
  nextLevel,
  pointsToNextLevel,
};
