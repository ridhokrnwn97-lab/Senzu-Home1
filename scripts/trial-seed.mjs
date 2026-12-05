// Seeds the local emulator project (demo-senzu-trial) with trial data only.
// Idempotent: safe to run repeatedly. Never touches a real project: it refuses
// unless the Firestore/Auth emulators are targeted by the environment.
import 'dotenv/config';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

const projectId = process.env.GCLOUD_PROJECT || '';
if (process.env.SENZU_TRIAL !== '1' || process.env.FIRESTORE_EMULATOR_HOST !== '127.0.0.1:8187' || projectId !== 'demo-senzu-trial') {
  console.error('[seed] Refusing: expected SENZU_TRIAL=1, FIRESTORE_EMULATOR_HOST=127.0.0.1:8187, GCLOUD_PROJECT=demo-senzu-trial.');
  process.exit(1);
}

const PASSWORD = 'Trial12345!';
const ACCOUNTS = [
  { email: 'customer@trial.test', name: 'Pelanggan Trial', role: 'customer' },
  { email: 'manager@trial.test', name: 'Manager Trial', role: 'manager' },
  { email: 'css@trial.test', name: 'CSS Trial', role: 'css' },
];

const app = initializeApp({ projectId }, 'trial-seed');
const db = getFirestore(app);
const auth = getAuth(app);

await db.doc('settings/payment').set({
  manualPaymentEnabled: true,
  bankAccounts: [
    { bankCode: 'BNI', bankName: 'BNI', accountNumber: '7009999772', accountHolder: 'PT KSBONE UNTUK KITA', enabled: true, sortOrder: 1 },
    { bankCode: 'MANDIRI', bankName: 'Bank Mandiri', accountNumber: '1120025626768', accountHolder: 'PT KSBONE UNTUK KITA', enabled: true, sortOrder: 2 },
    { bankCode: 'BRI', bankName: 'BRI', accountNumber: '005901003894560', accountHolder: 'PT KSBONE UNTUK KITA', enabled: true, sortOrder: 3 },
  ],
  qris: { enabled: true, merchantName: 'SENZU TRIAL QRIS (SIMULASI)', nmid: 'ID-TRIAL', accountHolder: 'TRIAL', acquirer: 'TRIAL', type: 'static', imageUrl: '', staticQrImageUrl: '', instruction: 'Data simulasi lokal.', sortOrder: 0 },
  updatedAt: new Date().toISOString(),
}, { merge: true });

await db.doc('services/svc_trial_60').set({
  name: 'Massage Therapy 60 Menit (TRIAL)',
  price: 160000,
  duration: 60,
  isActive: true,
  serviceType: 'HOME',
  description: 'Data simulasi lokal, bukan layanan nyata.',
}, { merge: true });

await db.doc('services/svc_trial_90').set({
  name: 'Massage Therapy 90 Menit (TRIAL)',
  price: 220000,
  duration: 90,
  isActive: true,
  serviceType: 'HOME',
  description: 'Data simulasi lokal, bukan layanan nyata.',
}, { merge: true });

const created = {};
for (const account of ACCOUNTS) {
  let user;
  try {
    user = await auth.getUserByEmail(account.email);
  } catch {
    user = await auth.createUser({ email: account.email, password: PASSWORD, displayName: account.name, emailVerified: true });
  }
  created[account.role] = user.uid;

  if (account.role === 'customer') {
    await db.doc(`customers/${user.uid}`).set({
      authUserId: user.uid, customerAuthUid: user.uid, name: account.name, email: account.email,
      whatsApp: '6280000000001', isActive: true, role: 'customer', totalBookings: 0,
      createdAt: new Date().toISOString(),
    }, { merge: true });
    continue;
  }

  // staff_users drives the startup sync (syncStaffRoles) that writes staff_roles.
  await db.doc(`staff_users/${user.uid}`).set({
    uid: user.uid, authUid: user.uid, authUserId: user.uid, name: account.name, email: account.email,
    role: account.role, status: 'ACTIVE', isActive: true, branchId: 'PLG001', accountType: 'STAFF',
    loginAccountStatus: 'AKTIF', updatedAt: new Date().toISOString(),
  }, { merge: true });
  await db.doc(`staff_roles/${user.uid}`).set({
    authUserId: user.uid, authUid: user.uid, staffId: user.uid, staffUserId: user.uid,
    role: account.role, name: account.name, email: account.email, status: 'active', isActive: true,
    branchId: 'PLG001', accountType: 'STAFF', updatedAt: new Date().toISOString(),
  }, { merge: true });
}

console.log('[seed] done. Accounts (password: ' + PASSWORD + '):');
for (const account of ACCOUNTS) console.log(`  ${account.email.padEnd(22)} role=${account.role} uid=${created[account.role]}`);
