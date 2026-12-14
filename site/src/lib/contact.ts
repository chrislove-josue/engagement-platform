import { getDb } from './firebase';

export interface ContactInput {
  nom: string;
  email: string;
  texte: string;
}

export const CONTACT_NOT_CONFIGURED = 'CONTACT_NOT_CONFIGURED';

/**
 * Enregistre un message de contact dans Firestore (création seule).
 * Les règles Firestore valident les champs et interdisent toute lecture publique.
 */
export async function sendContactMessage(input: ContactInput): Promise<void> {
  const db = getDb();
  if (!db) throw new Error(CONTACT_NOT_CONFIGURED);

  const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');

  await addDoc(collection(db, 'messages'), {
    nom: input.nom.trim(),
    email: input.email.trim(),
    texte: input.texte.trim(),
    createdAt: serverTimestamp(),
  });
}
