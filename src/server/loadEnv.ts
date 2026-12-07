// Loads .env before any other module (server.ts imports this first) so that
// firebase-admin sees the emulator/credential variables at initialization time.
// Also refuses to start in a configuration that could reach production data.
import dotenv from 'dotenv';

dotenv.config();

const isTrial = process.env.SENZU_TRIAL === '1';
const isProductionLike =
  process.env.NODE_ENV === 'production' ||
  process.env.npm_lifecycle_event === 'start' ||
  Boolean(process.env.K_SERVICE) ||
  Boolean(process.env.K_REVISION);

export const TRIAL_MODE = isTrial;

if (isTrial && isProductionLike) {
  throw new Error('[trial] SENZU_TRIAL=1 is refused in a production-like environment (NODE_ENV/K_SERVICE/K_REVISION/npm run start).');
}

if (!isTrial && !isProductionLike) {
  throw new Error(
    '[safety] Refusing to start outside production without SENZU_TRIAL=1. ' +
      'Development must run against the Firebase emulators; set SENZU_TRIAL=1 in .env and start them with `bun run trial:emulators`.'
  );
}

if (isTrial) {
  const problems: string[] = [];
  if (process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8187') problems.push('FIRESTORE_EMULATOR_HOST must be 127.0.0.1:8187');
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST !== '127.0.0.1:9099') problems.push('FIREBASE_AUTH_EMULATOR_HOST must be 127.0.0.1:9099');
  if (process.env.GCLOUD_PROJECT !== 'demo-senzu-trial') problems.push('GCLOUD_PROJECT must be demo-senzu-trial');
  if (process.env.FIREBASE_SERVICE_ACCOUNT) problems.push('FIREBASE_SERVICE_ACCOUNT must be empty in trial mode');
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) problems.push('GOOGLE_APPLICATION_CREDENTIALS must be unset in trial mode');
  if (process.env.XENDIT_LIVE_ENABLED === 'true') problems.push('XENDIT_LIVE_ENABLED must be false');
  if (process.env.XENDIT_LIVE_SECRET_KEY) problems.push('XENDIT_LIVE_* keys must be empty in trial mode');
  if (problems.length) {
    throw new Error('[trial] Unsafe local configuration, startup refused:\n - ' + problems.join('\n - '));
  }
}
