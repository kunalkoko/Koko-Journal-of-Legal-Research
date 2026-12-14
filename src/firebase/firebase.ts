import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  setLogLevel,
} from 'firebase/firestore';

// Web app's Firebase configuration (kunal-koko)
const firebaseConfig = {
  apiKey: 'AIzaSyBEknjRuklaUfye28lvTi0K24dXg30ZKBY',
  authDomain: 'kunal-koko.firebaseapp.com',
  projectId: 'kunal-koko',
  storageBucket: 'kunal-koko.firebasestorage.app',
  messagingSenderId: '95799676835',
  appId: '1:95799676835:web:ec78b1ba45b10189455416',
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
function createFirestoreDb() {
  try {
    return initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    return getFirestore(app);
  }
}
export const db = createFirestoreDb();
export const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback safely if browser storage persistence is restricted
});
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kunal2005singhh@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithEmail(params: {
  fullName: string;
  email: string;
  password: string;
}) {
  const cred = await createUserWithEmailAndPassword(auth, params.email.trim(), params.password);
  const cleanName = params.fullName.trim().slice(0, 160);
  if (cleanName) {
    await updateProfile(cred.user, { displayName: cleanName });
  }
  await sendEmailVerification(cred.user).catch(() => {
    // Non-blocking if email delivery is throttled
  });
  return cred;
}

export async function sendPasswordReset(email: string) {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail() {
  if (!auth.currentUser) return;
  await sendEmailVerification(auth.currentUser);
}

export async function reloadCurrentUser() {
  if (!auth.currentUser) return null;
  await auth.currentUser.reload();
  return auth.currentUser;
}

export async function signOutUser() {
  return signOut(auth);
}

let connectionTestPromise: Promise<boolean> | null = null;
export function testConnection(): Promise<boolean> {
  if (connectionTestPromise) return connectionTestPromise;
  connectionTestPromise = (async () => {
    setLogLevel('silent');
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const probe = getDocFromServer(doc(db, 'test', 'connection'))
      .then(() => ({ online: true as const }))
      .catch((error: unknown) => {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? String((error as { code?: unknown }).code || '')
            : '';
        const msg = error instanceof Error ? error.message : String(error || '');
        // A permission-denied response proves Cloud Firestore is enabled and rules are active.
        if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
          return { online: true as const };
        }
        return { online: false as const };
      });

    const timeout = new Promise<{ online: false }>((resolve) => {
      timeoutId = setTimeout(() => resolve({ online: false }), 6000);
    });

    const result = await Promise.race([probe, timeout]);
    if (timeoutId !== undefined) clearTimeout(timeoutId);

    if (result.online) {
      setLogLevel('error');
      return true;
    }

    console.warn(
      'Cloud Firestore is not yet enabled or reachable on project "kunal-koko". Firebase Authentication remains active; enable Cloud Firestore in Firebase Console to activate cloud sync.'
    );
    return false;
  })();
  return connectionTestPromise;
}
