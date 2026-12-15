import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SearchBehavior, SearchEngineId, ThemeId } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function subscribeToAuthChanges(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch {
    return null;
  }
}

export async function verifyGoogleSessionOnServer(
  user: User,
  recaptchaVerificationToken?: string | null
): Promise<{
  ok: boolean;
  emailVerified: boolean;
  signInProvider: string;
  recaptchaVerified: boolean;
  recaptchaProvider: string | null;
  recaptchaVerifiedAt: number | null;
}> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/auth/verify-session', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      verificationToken: recaptchaVerificationToken || undefined,
    }),
  });
  if (!res.ok) {
    const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || 'Server Google session verification failed.');
  }
  return (await res.json()) as {
    ok: boolean;
    emailVerified: boolean;
    signInProvider: string;
    recaptchaVerified: boolean;
    recaptchaProvider: string | null;
    recaptchaVerifiedAt: number | null;
  };
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function formatGoogleAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing Google authentication.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Allow popups or use the redirect fallback below.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in request was cancelled. Please try clicking Sign in with Google once.';
    case 'auth/unauthorized-domain':
      return 'This preview domain is not authorized yet in Firebase Auth settings.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Authentication providers for this project.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled in Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Google Sign-In. Check your connection and retry.';
    default:
      return error instanceof Error ? error.message : 'Unable to sign in with Google right now.';
  }
}

export interface UserPreferencesRecord {
  uid: string;
  displayName: string;
  photoUrl?: string;
  themeId: ThemeId;
  searchEngineId: SearchEngineId;
  searchBehavior: SearchBehavior;
}

const VALID_THEMES: ThemeId[] = ['cyberpunk', 'flower-hill', 'city', 'mountain-sunset', 'beach'];
const VALID_ENGINES: SearchEngineId[] = [
  'freddys',
  'google',
  'duckduckgo',
  'bing',
  'brave',
  'wikipedia',
];

function sanitizeDisplayName(name: string | null | undefined, email: string | null | undefined): string {
  const candidate = (name || email?.split('@')[0] || 'Freddy Explorer').trim();
  return (candidate || 'Freddy Explorer').slice(0, 60);
}

function sanitizePhotoUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 512) return undefined;
  return trimmed;
}

export async function loadUserPreferences(uid: string): Promise<UserPreferencesRecord | null> {
  if (!auth.currentUser || auth.currentUser.uid !== uid) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: typeof data.uid === 'string' ? data.uid : uid,
      displayName: sanitizeDisplayName(
        typeof data.displayName === 'string' ? data.displayName : undefined,
        auth.currentUser.email
      ),
      photoUrl: sanitizePhotoUrl(typeof data.photoUrl === 'string' ? data.photoUrl : undefined),
      themeId: VALID_THEMES.includes(data.themeId as ThemeId)
        ? (data.themeId as ThemeId)
        : 'cyberpunk',
      searchEngineId: VALID_ENGINES.includes(data.searchEngineId as SearchEngineId)
        ? (data.searchEngineId as SearchEngineId)
        : 'freddys',
      searchBehavior: data.searchBehavior === 'new-tab' ? 'new-tab' : 'in-tab',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncUserPreferences(params: {
  user: User;
  themeId: ThemeId;
  searchEngineId: SearchEngineId;
  searchBehavior: SearchBehavior;
}): Promise<void> {
  const { user, themeId, searchEngineId, searchBehavior } = params;
  if (!auth.currentUser || auth.currentUser.uid !== user.uid || !user.emailVerified) {
    return;
  }

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = sanitizeDisplayName(user.displayName, user.email);
  const photoUrl = sanitizePhotoUrl(user.photoURL);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        themeId: VALID_THEMES.includes(themeId) ? themeId : 'cyberpunk',
        searchEngineId: VALID_ENGINES.includes(searchEngineId) ? searchEngineId : 'freddys',
        searchBehavior: searchBehavior === 'new-tab' ? 'new-tab' : 'in-tab',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoUrl) {
        payload.photoUrl = photoUrl;
      }
      await setDoc(ref, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        displayName,
        themeId: VALID_THEMES.includes(themeId) ? themeId : 'cyberpunk',
        searchEngineId: VALID_ENGINES.includes(searchEngineId) ? searchEngineId : 'freddys',
        searchBehavior: searchBehavior === 'new-tab' ? 'new-tab' : 'in-tab',
        updatedAt: serverTimestamp(),
      };
      if (photoUrl) {
        updatePayload.photoUrl = photoUrl;
      }
      await updateDoc(ref, updatePayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
