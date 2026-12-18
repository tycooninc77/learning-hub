import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { collection, doc, getDocFromServer, getDocsFromServer, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, addDoc, deleteDoc, runTransaction } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const status = document.querySelector('#accountStatus');
const form = document.querySelector('#signIn');
const content = document.querySelector('#appContent');
const logout = document.querySelector('#signOut');
const parentPage = document.body.dataset.role === 'parent';
let activeUser;
export let studentId;
export const studentCollection = (uid, name) => collection(db, 'students', uid, name);

async function isParent() {
  try {
    await getDocFromServer(doc(db, 'admin', 'access-check'));
    return true;
  } catch (error) {
    if (error.code === 'permission-denied') return false;
    throw error;
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  form.querySelector('button').disabled = true;
  try {
    await signInWithEmailAndPassword(auth, form.email.value.trim(), form.password.value);
    form.reset();
  } catch {
    status.textContent = 'Could not sign in. Check the email, password and connection.';
  } finally {
    form.password.value = '';
    form.querySelector('button').disabled = false;
  }
});

logout.addEventListener('click', async () => {
  try {
    await signOut(auth);
  } catch {
    status.textContent = 'Sign-out failed. Please try again.';
  }
});

onAuthStateChanged(auth, async user => {
  if (activeUser && activeUser !== user?.uid) {
    content.hidden = true;
    location.reload();
    return;
  }
  form.hidden = Boolean(user);
  logout.hidden = !user;
  status.textContent = user ? 'Checking access…' : 'Sign in with your existing account.';
  if (!user) return;
  activeUser = user.uid;
  try {
    const parent = await isParent();
    if (parentPage !== parent) {
      status.textContent = parentPage ? 'This page requires the parent account.' : 'Use the student account here, or open Parent Dashboard.';
      return;
    }
    if (!parent) {
      studentId = user.uid;
      await getDocsFromServer(query(studentCollection(studentId, 'assignments'), limit(1)));
    }
    if (auth.currentUser?.uid !== user.uid) return;
    await import(new URL('./app.js', location.href));
    if (auth.currentUser?.uid !== user.uid) return;
    content.hidden = false;
    status.textContent = parent ? 'Signed in as parent.' : 'Signed in as student.';
  } catch (error) {
    status.textContent = error.code === 'permission-denied'
      ? 'This account does not have access.'
      : 'Could not verify access. Check the connection and reload.';
  }
});

export function watchRecords(uid, name, show, fail, { max = 100 } = {}) {
  const records = studentCollection(uid, name);
  const recent = name === "activities"
    ? query(records, orderBy("createdAt", "desc"), limit(max))
    : query(records, limit(100));
  return onSnapshot(recent, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    show(snapshot.docs.map(record => ({ ...record.data(), id: record.id })));
  }, fail);
}

export function addAssignment(uid, title, instructions) {
  return addDoc(studentCollection(uid, 'assignments'), {
    title, instructions, createdAt: serverTimestamp(),
  });
}

export function removeAssignment(uid, id) {
  return deleteDoc(doc(studentCollection(uid, 'assignments'), id));
}

export async function saveActivity(id, activity) {
  const ref = doc(studentCollection(studentId, 'activities'), id);
  // A retry can follow a committed write whose response was lost.
  const existing = await getDocFromServer(ref);
  if (existing.exists()) return;
  await setDoc(ref, { ...activity, createdAt: serverTimestamp() });
}

export function updateAssignment(uid, id, title, instructions) {
  return updateDoc(doc(studentCollection(uid, 'assignments'), id), { title, instructions });
}

export function watchCreative(uid, show, fail) {
  const records = studentCollection(uid, 'creativeAssignments');
  return onSnapshot(query(records, limit(20)), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    show(snapshot.docs.map(record => ({ ...record.data(), id: record.id })));
  }, fail);
}

export function saveCreative(id, data) {
  return setDoc(doc(studentCollection(studentId, 'creativeAssignments'), id), {
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export function ensureCreativeUnlocked(id, data) {
  const ref = doc(studentCollection(studentId, 'creativeAssignments'), id);
  return runTransaction(db, async transaction => {
    if ((await transaction.get(ref)).exists()) return;
    transaction.set(ref, { ...data, updatedAt: serverTimestamp() });
  });
}

export function updateCreativeReview(uid, id, review) {
  return setDoc(doc(studentCollection(uid, 'creativeAssignments'), id), {
    parentFeedback: review.parentFeedback,
    approved: review.approved,
    reviewedAt: serverTimestamp(),
  }, { merge: true });
}
