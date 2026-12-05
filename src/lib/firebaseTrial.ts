// Local trial target: Firebase emulators on a demo project.
// Used by the client (Vite dev), the server (SENZU_TRIAL=1) and the trial scripts.
// Nothing here is a credential: the emulators accept any API key.
export const TRIAL_PROJECT_ID = 'demo-senzu-trial';
export const TRIAL_FIRESTORE_HOST = '127.0.0.1';
export const TRIAL_FIRESTORE_PORT = 8187;
export const TRIAL_FIRESTORE_DATABASE_ID = '(default)';
export const TRIAL_AUTH_URL = 'http://127.0.0.1:9099';

export const TRIAL_FIREBASE_CONFIG = {
  projectId: TRIAL_PROJECT_ID,
  firestoreDatabaseId: TRIAL_FIRESTORE_DATABASE_ID,
  apiKey: 'demo-api-key',
  authDomain: `${TRIAL_PROJECT_ID}.firebaseapp.com`,
  storageBucket: `${TRIAL_PROJECT_ID}.appspot.com`,
  appId: `1:000000000000:web:${TRIAL_PROJECT_ID}`,
  messagingSenderId: '000000000000',
  measurementId: '',
  oAuthClientId: '',
  recaptchaSiteKey: '',
};
