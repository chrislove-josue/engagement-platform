import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import {
  asDate,
  ledgerMotif,
  submissionId,
  type ActivityTypeDoc,
  type EventDoc,
  type GroupDoc,
  type NewsDoc,
  type PointsEntryDoc,
  type Role,
  type SubmissionDoc,
  type UserDoc,
} from '@engagement/shared';

import type { UserProfile } from './auth-context';
import { getDb } from './firebase';

export type ActivityType = ActivityTypeDoc & { id: string };
export type Submission = SubmissionDoc & { id: string };
export type LedgerEntry = PointsEntryDoc & { id: string };
export type EventItem = EventDoc & { id: string };
export type NewsItem = NewsDoc & { id: string };
export type GroupItem = GroupDoc & { id: string };
export type MemberItem = UserDoc & { id: string };

function byDateDesc<T extends { createdAt: { seconds: number } | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
}

/* -------------------------------------------------------------------------- */
/* Profil                                                                      */
/* -------------------------------------------------------------------------- */

export async function updateProfileName(uid: string, nom: string): Promise<void> {
  await updateDoc(doc(getDb(), 'users', uid), { nom: nom.trim() });
}

/* -------------------------------------------------------------------------- */
/* Types d'activité                                                            */
/* -------------------------------------------------------------------------- */

export function subscribeActivityTypes(
  onChange: (types: ActivityType[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(collection(getDb(), 'activityTypes'), orderBy('ordre', 'asc'));
  return onSnapshot(
    ref,
    (snapshot) => {
      const types = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as ActivityTypeDoc),
      }));
      onChange(types.sort((a, b) => (a.ordre ?? 99) - (b.ordre ?? 99)));
    },
    (error) => onError?.(error),
  );
}

/* -------------------------------------------------------------------------- */
/* Déclarations                                                                */
/* -------------------------------------------------------------------------- */

export type DeclareResult = 'created' | 'duplicate';

export async function declareActivity(input: {
  profile: UserProfile;
  type: ActivityType;
  contenu: string;
}): Promise<DeclareResult> {
  const db = getDb();
  const id = submissionId(input.profile.id, input.type.id);
  const ref = doc(db, 'submissions', id);
  const existing = await getDoc(ref);
  if (existing.exists()) return 'duplicate';

  try {
    const payload = {
      uid: input.profile.id,
      auteurNom: input.profile.nom,
      groupId: input.profile.groupId,
      responsableUid: input.profile.role === 'leader' ? (input.profile.responsableUid ?? null) : null,
      typeId: input.type.id,
      contenu: input.contenu.trim(),
      statut: 'en_attente' as const,
      pointsAttribues: 0,
      validePar: null,
      createdAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    if ((error as { code?: string }).code === 'permission-denied') {
      return 'duplicate';
    }
    throw error;
  }

  return 'created';
}

export function subscribeOwnSubmissions(
  uid: string,
  onChange: (items: Submission[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(
    collection(getDb(), 'submissions'),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(
        snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as SubmissionDoc) })),
      );
    },
    (error) => onError?.(error),
  );
}

export function subscribeOwnLedger(
  uid: string,
  onChange: (items: LedgerEntry[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(
    collection(getDb(), 'pointsLedger'),
    where('uid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(100),
  );
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(
        snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as PointsEntryDoc) })),
      );
    },
    (error) => onError?.(error),
  );
}

/* -------------------------------------------------------------------------- */
/* Validation                                                                  */
/* -------------------------------------------------------------------------- */

export function subscribeValidationQueue(
  profile: UserProfile,
  onChange: (items: Submission[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const db = getDb();
  const base = collection(db, 'submissions');
  const constraints =
    profile.role === 'admin'
      ? [where('statut', '==', 'en_attente'), limit(100)]
      : profile.role === 'responsable'
        ? [
            where('responsableUid', '==', profile.id),
            where('statut', '==', 'en_attente'),
            limit(100),
          ]
        : [
            where('groupId', '==', profile.groupId),
            where('statut', '==', 'en_attente'),
            limit(100),
          ];

  return onSnapshot(
    query(base, ...constraints),
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as SubmissionDoc),
      }));
      onChange(byDateDesc(items));
    },
    (error) => onError?.(error),
  );
}

/** Valide une déclaration : journal + cumul + statut dans une transaction atomique. */
export async function approveSubmission(
  validator: UserProfile,
  submission: Submission,
): Promise<number> {
  const db = getDb();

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
  await updateDoc(doc(getDb(), 'submissions', submission.id), {
    statut: 'rejete',
    validePar: validator.id,
    valideLe: serverTimestamp(),
  });
}

/* -------------------------------------------------------------------------- */
/* Événements                                                                  */
/* -------------------------------------------------------------------------- */

export function subscribeUpcomingEvents(
  onChange: (items: EventItem[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(
    collection(getDb(), 'events'),
    where('dateDebut', '>=', new Date()),
    orderBy('dateDebut', 'asc'),
    limit(30),
  );
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(
        snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as EventDoc) })),
      );
    },
    (error) => onError?.(error),
  );
}

export async function createEvent(input: {
  profile: UserProfile;
  titre: string;
  type: EventDoc['type'];
  dateDebut: Date;
  lien: string | null;
  description: string | null;
}): Promise<void> {
  const ref = doc(collection(getDb(), 'events'));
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

export async function updateEvent(
  eventId: string,
  input: {
    titre: string;
    type: EventDoc['type'];
    dateDebut: Date;
    lien: string | null;
    description: string | null;
  },
): Promise<void> {
  await updateDoc(doc(getDb(), 'events', eventId), {
    titre: input.titre.trim(),
    type: input.type,
    dateDebut: input.dateDebut,
    lien: input.lien?.trim() || null,
    description: input.description?.trim() || null,
  });
}

export async function deleteEvent(eventId: string): Promise<void> {
  await deleteDoc(doc(getDb(), 'events', eventId));
}

/* -------------------------------------------------------------------------- */
/* Actualités                                                                  */
/* -------------------------------------------------------------------------- */

export function subscribePublishedNews(
  onChange: (items: NewsItem[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(
    collection(getDb(), 'news'),
    where('publie', '==', true),
    orderBy('date', 'desc'),
    limit(10),
  );
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as NewsDoc) })));
    },
    (error) => onError?.(error),
  );
}

/* -------------------------------------------------------------------------- */
/* Classement                                                                  */
/* -------------------------------------------------------------------------- */

export function subscribeLeaderboard(
  onChange: (items: MemberItem[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(collection(getDb(), 'users'), orderBy('totalPoints', 'desc'), limit(10));
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as UserDoc) })));
    },
    (error) => onError?.(error),
  );
}

/* -------------------------------------------------------------------------- */
/* Administration                                                              */
/* -------------------------------------------------------------------------- */

export async function fetchGroups(): Promise<GroupItem[]> {
  const snapshot = await getDocs(collection(getDb(), 'groups'));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...(item.data() as GroupDoc) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

export function subscribeMembers(
  onChange: (items: MemberItem[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const ref = query(collection(getDb(), 'users'), orderBy('nom', 'asc'), limit(200));
  return onSnapshot(
    ref,
    (snapshot) => {
      onChange(snapshot.docs.map((item) => ({ id: item.id, ...(item.data() as UserDoc) })));
    },
    (error) => onError?.(error),
  );
}

export async function setMemberRole(uid: string, role: Role): Promise<void> {
  await updateDoc(doc(getDb(), 'users', uid), { role });
}

export async function setMemberGroup(uid: string, groupId: string | null): Promise<void> {
  await updateDoc(doc(getDb(), 'users', uid), { groupId });
}

export async function setMemberResponsable(uid: string, responsableUid: string | null): Promise<void> {
  await updateDoc(doc(getDb(), 'users', uid), { responsableUid });
}

export async function saveActivityType(input: {
  id?: string;
  libelle: string;
  points: number;
  actif: boolean;
  ordre: number;
}): Promise<void> {
  const db = getDb();
  const id = input.id ?? `activite_${Date.now().toString(36)}`;
  await setDoc(doc(db, 'activityTypes', id), {
    libelle: input.libelle.trim(),
    points: input.points,
    validationRequise: true,
    actif: input.actif,
    ordre: input.ordre,
  });
}

export async function createGroup(nom: string, ownerUid?: string | null): Promise<string> {
  const db = getDb();
  const id = ownerUid ?? `groupe_${Date.now().toString(36)}`;
  await setDoc(doc(db, 'groups', id), {
    nom: nom.trim(),
    responsableUid: ownerUid ?? null,
    parentGroupId: null,
    createdAt: serverTimestamp(),
  });
  return id;
}

export async function createLeaderGroup(profile: UserProfile, nom: string): Promise<string> {
  const groupId = await createGroup(nom, profile.id);
  await setMemberGroup(profile.id, groupId);
  return groupId;
}

export async function updateGroupName(groupId: string, nom: string): Promise<void> {
  await updateDoc(doc(getDb(), 'groups', groupId), { nom: nom.trim() });
}

export function subscribeGroupSubmissions(
  groupId: string,
  onChange: (items: Submission[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  // Pas de orderBy serveur pour éviter un index composite : tri local.
  const ref = query(
    collection(getDb(), 'submissions'),
    where('groupId', '==', groupId),
    limit(200),
  );
  return onSnapshot(
    ref,
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        ...(item.data() as SubmissionDoc),
      }));
      onChange(byDateDesc(items));
    },
    (error) => onError?.(error),
  );
}

/* -------------------------------------------------------------------------- */
/* Utilitaires d'affichage                                                     */
/* -------------------------------------------------------------------------- */

export function eventTimestampToDate(value: EventItem['dateDebut']): Date | null {
  return asDate(value);
}
