import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

const config = {
  apiKey: 'AIzaSyBAVqk7BeWYVw0i_cNoJXqNwx1sOOoa_y0',
  authDomain: 'engagement-platform-ea7f7.firebaseapp.com',
  projectId: 'engagement-platform-ea7f7',
  storageBucket: 'engagement-platform-ea7f7.firebasestorage.app',
  messagingSenderId: '643327021928',
  appId: '1:643327021928:web:cb0e57560babf52cf1fcdd',
};
const app = initializeApp(config, 'test-client');
const auth = getAuth(app);
const db = getFirestore(app);
const creds = await signInWithEmailAndPassword(auth, 'test-member-hier@example.com', 'Test12345!');
console.log('connecté', creds.user.uid);
const snap = await getDoc(doc(db, 'users', creds.user.uid));
console.log('profil', snap.data());
