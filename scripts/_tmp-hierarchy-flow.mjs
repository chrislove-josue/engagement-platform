const API_KEY = 'AIzaSyBAVqk7BeWYVw0i_cNoJXqNwx1sOOoa_y0';
const PROJECT = 'engagement-platform-ea7f7';
const DOC_BASE = `projects/${PROJECT}/databases/(default)/documents`;
const BASE = `https://firestore.googleapis.com/v1/${DOC_BASE}`;
const PASSWORD = 'Test12345!';

const str = (value) => ({ stringValue: value });
const int = (value) => ({ integerValue: String(value) });
const nullable = (value) => (value == null ? { nullValue: null } : str(value));
const nowTransform = (fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' });

async function signIn(email) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
    },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(`${email}: ${JSON.stringify(data)}`);
  return { uid: data.localId, token: data.idToken };
}

function headers(token) {
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

async function getDoc(path, token) {
  const response = await fetch(`${BASE}/${path}`, { headers: headers(token) });
  const data = await response.json();
  if (!response.ok) throw new Error(`GET ${path}: ${JSON.stringify(data)}`);
  return data.fields ?? {};
}

function decode(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if ('stringValue' in value) out[key] = value.stringValue;
    else if ('integerValue' in value) out[key] = Number(value.integerValue);
    else if ('nullValue' in value) out[key] = null;
    else out[key] = value;
  }
  return out;
}

async function createSubmission(session, profile, typeId, contenu, date) {
  const id = `${session.uid}_${typeId}_${date}`;
  const response = await fetch(`${BASE}:commit`, {
    method: 'POST',
    headers: headers(session.token),
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${DOC_BASE}/submissions/${id}`,
            fields: {
              uid: str(session.uid),
              auteurNom: str(profile.nom),
              groupId: nullable(profile.groupId),
              responsableUid: nullable(profile.responsableUid ?? null),
              typeId: str(typeId),
              contenu: str(contenu),
              statut: str('en_attente'),
              pointsAttribues: int(0),
              validePar: { nullValue: null },
            },
          },
          currentDocument: { exists: false },
        },
        {
          transform: {
            document: `${DOC_BASE}/submissions/${id}`,
            fieldTransforms: [nowTransform('createdAt')],
          },
        },
      ],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`CREATE ${id}: ${JSON.stringify(data)}`);
  console.log('création soumission OK', id);
  return id;
}

async function validateSubmission(validator, submissionId, memberUid, points, motif) {
  const submission = decode(await getDoc(`submissions/${submissionId}`, validator.token));
  const member = decode(await getDoc(`users/${memberUid}`, validator.token));
  const total = Number(member.totalPoints ?? 0) + points;
  const response = await fetch(`${BASE}:commit`, {
    method: 'POST',
    headers: headers(validator.token),
    body: JSON.stringify({
      writes: [
        {
          update: {
            name: `${DOC_BASE}/submissions/${submissionId}`,
            fields: {
              statut: str('valide'),
              validePar: str(validator.uid),
              pointsAttribues: int(points),
            },
          },
          fieldTransforms: [nowTransform('valideLe')],
          updateMask: { fieldPaths: ['statut', 'validePar', 'pointsAttribues'] },
          currentDocument: { exists: true },
        },
        {
          transform: {
            document: `${DOC_BASE}/submissions/${submissionId}`,
            fieldTransforms: [nowTransform('valideLe')],
          },
        },
        {
          update: {
            name: `${DOC_BASE}/pointsLedger/${submissionId}`,
            fields: {
              uid: str(memberUid),
              submissionId: str(submissionId),
              points: int(points),
              motif: str(motif),
            },
          },
          currentDocument: { exists: false },
        },
        {
          transform: {
            document: `${DOC_BASE}/pointsLedger/${submissionId}`,
            fieldTransforms: [nowTransform('createdAt')],
          },
        },
        {
          update: {
            name: `${DOC_BASE}/users/${memberUid}`,
            fields: { totalPoints: int(total) },
          },
          updateMask: { fieldPaths: ['totalPoints'] },
          currentDocument: { exists: true },
        },
      ],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`VALIDATE ${submissionId}: ${JSON.stringify(data)}`);
  console.log('validation OK', submissionId, '+', points, 'pour', memberUid);
  console.log('  soumission avant:', submission.statut, '→ valide');
}

const coord = await signIn('test-coord-hier@example.com');
const leader = await signIn('test-leader-hier@example.com');
const member = await signIn('test-member-hier@example.com');

const coordProfile = decode(await getDoc(`users/${coord.uid}`, coord.token));
const leaderProfile = decode(await getDoc(`users/${leader.uid}`, leader.token));
const memberProfile = decode(await getDoc(`users/${member.uid}`, member.token));
console.log('profils', { coord: coordProfile.role, leader: leaderProfile.role, member: memberProfile.role });

const date = '2026-12-18';
const memberSubmission = await createSubmission(member, memberProfile, 'rapport', 'Rapport de test hiérarchie membre.', date);
const leaderSubmission = await createSubmission(leader, leaderProfile, 'rapport', 'Rapport de test hiérarchie leader.', date);

await validateSubmission(leader, memberSubmission, member.uid, 10, 'Rapport d’activité — test');
await validateSubmission(coord, leaderSubmission, leader.uid, 10, 'Rapport d’activité — test');

const finalMember = decode(await getDoc(`users/${member.uid}`, member.token));
const finalLeader = decode(await getDoc(`users/${leader.uid}`, leader.token));
console.log('cumuls finaux', { member: finalMember.totalPoints, leader: finalLeader.totalPoints });
