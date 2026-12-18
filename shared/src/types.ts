export type Role = 'membre' | 'validateur' | 'leader' | 'responsable' | 'admin';

export type SubmissionStatus = 'en_attente' | 'valide' | 'rejete';

export type EventType =
  | 'programme'
  | 'reunion'
  | 'mobilisation'
  | 'evangelisation'
  | 'autre';

/**
 * Timestamp Firestore (structurel : évite de dépendre du SDK firebase dans shared).
 * Un `Timestamp` Firestore est assignable à ce type.
 */
export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  toDate?: () => Date;
}

export interface UserDoc {
  /** Nom affiché (2 à 80 caractères). */
  nom: string;
  email: string;
  /** Groupe d'appartenance (document groups/{groupId}), null si non affecté. */
  groupId: string | null;
  /**
   * Coordonnateur qui pilote ce leader (UID d'un compte `responsable`).
   * Null pour les autres rôles. Défini par l'administrateur.
   */
  responsableUid?: string | null;
  role: Role;
  /** Cumul du journal des points. Non modifiable par le membre. */
  totalPoints: number;
  createdAt: TimestampLike | null;
}

export interface GroupDoc {
  nom: string;
  /** UID du responsable (validateur) du groupe. */
  responsableUid: string | null;
  parentGroupId: string | null;
  createdAt?: TimestampLike | null;
}

export interface ActivityTypeDoc {
  /** Libellé affiché dans l'application. */
  libelle: string;
  /** Barème attribué après validation. */
  points: number;
  /** Si false, le type peut être déclaré sans validation (attribution directe). */
  validationRequise: boolean;
  actif: boolean;
  ordre?: number;
}

export interface SubmissionDoc {
  uid: string;
  /** Nom de l'auteur au moment du dépôt (dénormalisé pour la file de validation). */
  auteurNom: string;
  groupId: string | null;
  /** Coordonnateur du leader auteur, ou null pour les autres rôles. */
  responsableUid: string | null;
  typeId: string;
  contenu: string;
  statut: SubmissionStatus;
  validePar: string | null;
  pointsAttribues: number;
  createdAt: TimestampLike | null;
  /** Renseigné lors de la validation ou du rejet (absent tant que la déclaration est en attente). */
  valideLe?: TimestampLike | null;
}

export interface PointsEntryDoc {
  uid: string;
  /** ID de la soumission validée (le journal est immuable). */
  submissionId: string;
  points: number;
  motif: string;
  createdAt: TimestampLike | null;
}

export interface EventDoc {
  titre: string;
  type: EventType;
  dateDebut: TimestampLike | null;
  lien: string | null;
  groupId: string | null;
  description: string | null;
  createdAt?: TimestampLike | null;
}

export interface NewsDoc {
  titre: string;
  resume: string | null;
  contenu: string;
  publie: boolean;
  date: TimestampLike | null;
  imageUrl?: string | null;
}

export interface ContactMessageDoc {
  nom: string;
  email: string;
  texte: string;
  createdAt: TimestampLike | null;
}

export const COLLECTIONS = {
  users: 'users',
  groups: 'groups',
  activityTypes: 'activityTypes',
  submissions: 'submissions',
  pointsLedger: 'pointsLedger',
  events: 'events',
  news: 'news',
  messages: 'messages',
} as const;
