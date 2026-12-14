import { getDb } from './firebase';

export interface PublicNewsItem {
  id: string;
  titre: string;
  resume: string | null;
  contenu: string;
  date: Date | null;
}

/** Lit les actualités publiées (lecture publique, filtrée par les règles Firestore). */
export async function loadPublicNews(max = 6): Promise<PublicNewsItem[]> {
  const db = getDb();
  if (!db) return [];

  const { collection, getDocs, limit, orderBy, query, where, Timestamp } = await import(
    'firebase/firestore'
  );

  const snapshot = await getDocs(
    query(
      collection(db, 'news'),
      where('publie', '==', true),
      orderBy('date', 'desc'),
      limit(max),
    ),
  );

  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    const date =
      data.date instanceof Timestamp
        ? data.date.toDate()
        : data.date?.seconds
          ? new Date(data.date.seconds * 1000)
          : null;
    return {
      id: docSnap.id,
      titre: typeof data.titre === 'string' ? data.titre : 'Actualité',
      resume: typeof data.resume === 'string' ? data.resume : null,
      contenu: typeof data.contenu === 'string' ? data.contenu : '',
      date,
    };
  });
}
