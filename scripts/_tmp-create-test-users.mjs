import { readFileSync } from 'node:fs';
import { cert, initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = 'engagement-platform-ea7f7';
const certPath = 'C:/Users/HP/secrets/engagement-platform-adminsdk.json';
if (!getApps().length) {
  initializeApp({ projectId, credential: cert(JSON.parse(readFileSync(certPath, 'utf8'))) });
}
const auth = getAuth();
const db = getFirestore();
const password = 'Test12345!';

const users = [
  { email: 'test-coord-hier@example.com', nom: 'Coordonnateur Test', role: 'responsable', groupId: null, responsableUid: null },
  { email: 'test-leader-hier@example.com', nom: 'Leader Test', role: 'leader', groupId: 'groupe_test_hier', responsableUid: null },
  { email: 'test-member-hier@example.com', nom: 'Membre Test', role: 'membre', groupId: 'groupe_test_hier', responsableUid: null },
];

const uids = {};
for (const spec of users) {
  let record;
  try {
    record = await auth.getUserByEmail(spec.email);
  } catch {
    record = await auth.createUser({ email: spec.email, password, displayName: spec.nom });
  }
  await auth.updateUser(record.uid, { password, displayName: spec.nom });
  uids[spec.role] = record.uid;
  await db.collection('users').doc(record.uid).set({
    nom: spec.nom,
    email: spec.email,
    role: spec.role,
    groupId: spec.groupId,
    responsableUid: spec.role === 'leader' ? uids.responsable : null,
    totalPoints: 0,
    createdAt: new Date(),
  }, { merge: true });
  console.log(spec.role, record.uid, spec.email);
}

await db.collection('groups').doc('groupe_test_hier').set({
  nom: 'Groupe test hiérarchie',
  responsableUid: uids.leader,
  parentGroupId: null,
  createdAt: new Date(),
}, { merge: true });
console.log('groupe_test_hier prêt');
