import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  connectFirestoreEmulator,
  memoryLocalCache,
  setLogLevel,
  Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { TRIAL_FIREBASE_CONFIG, TRIAL_AUTH_URL, TRIAL_FIRESTORE_HOST, TRIAL_FIRESTORE_PORT } from './firebaseTrial';

// Vite dev builds always target the local emulators. There is no fallback to the
// production project: if the emulators are not running, requests fail instead.
const isTrial = Boolean((import.meta as any).env?.DEV);
const config: any = isTrial ? TRIAL_FIREBASE_CONFIG : firebaseConfig;

const app = getApps().length === 0 ? initializeApp(config) : getApps()[0];

export const auth = getAuth(app);

// Silence internal Firestore SDK console errors (such as multi-tab lease contention or idle stream disconnects)
try {
  setLogLevel('silent');
} catch {}

let dbInstance: Firestore;
try {
  // Use in-memory local cache with auto-detect long polling to avoid IndexedDB
  // primary lease contention ('Apply remote event', 'Backfill Indexes', 'Collect garbage')
  // across preview iframes and multiple tabs while maintaining reliable connections.
  dbInstance = initializeFirestore(
    app,
    {
      localCache: memoryLocalCache(),
      experimentalAutoDetectLongPolling: true,
    },
    config.firestoreDatabaseId || '(default)'
  );
} catch {
  // Fall back to getFirestore if already initialized or not supported in this runtime
  dbInstance = getFirestore(app, config.firestoreDatabaseId || '(default)');
}

if (isTrial) {
  // Guarded: HMR re-evaluation would otherwise throw "already connected".
  try {
    connectAuthEmulator(auth, TRIAL_AUTH_URL, { disableWarnings: true });
    connectFirestoreEmulator(dbInstance, TRIAL_FIRESTORE_HOST, TRIAL_FIRESTORE_PORT);
  } catch (e) {
    console.warn('[trial] Firebase emulators already connected:', e);
  }
}

export const db = dbInstance;

export default app;
