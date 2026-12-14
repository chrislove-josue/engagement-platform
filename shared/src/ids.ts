/**
 * Identifiants déterministes.
 * Une soumission est unique par membre, type d'activité et jour :
 * `{uid}_{typeId}_{YYYY-MM-DD}`. Création seule => aucun doublon possible.
 */
export function dateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function submissionId(uid: string, typeId: string, date: Date = new Date()): string {
  return `${uid}_${typeId}_${dateKey(date)}`;
}

/** Motif par défaut inscrit dans le journal des points. */
export function ledgerMotif(typeLibelle: string, date: Date = new Date()): string {
  return `${typeLibelle} — ${dateKey(date)}`;
}
