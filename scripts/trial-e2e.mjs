// End-to-end trial check against the local Firebase emulators + the dev server.
// Real Firebase Auth + Firestore client SDK, real HTTP calls to server.ts.
// Run after `node scripts/trial-emulators.mjs` and `bun run dev`.
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, collection, getDocs, addDoc, doc, getDoc,
  updateDoc, setDoc, query, where, serverTimestamp,
} from 'firebase/firestore';
import { TRIAL_FIREBASE_CONFIG, TRIAL_AUTH_URL, TRIAL_FIRESTORE_HOST, TRIAL_FIRESTORE_PORT } from '../src/lib/firebaseTrial.ts';

const APP = process.env.TRIAL_APP_URL || 'http://127.0.0.1:3200';
const PASSWORD = 'Trial12345!';
const app = initializeApp(TRIAL_FIREBASE_CONFIG);
const auth = getAuth(app);
connectAuthEmulator(auth, TRIAL_AUTH_URL, { disableWarnings: true });
const db = getFirestore(app);
connectFirestoreEmulator(db, TRIAL_FIRESTORE_HOST, TRIAL_FIRESTORE_PORT);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};
const login = async (email) => {
  const cred = await signInWithEmailAndPassword(auth, email, PASSWORD);
  return { uid: cred.user.uid, token: await cred.user.getIdToken() };
};
const api = async (path, token, body) => {
  const res = await fetch(APP + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
};

// 1x1 PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const customer = await login('customer@trial.test');
check('customer login via Auth emulator', Boolean(customer.uid), customer.uid);

// Customer registration (new account) against the Auth emulator + customers doc
const newEmail = `trial+${Date.now()}@trial.test`;
const created = await createUserWithEmailAndPassword(auth, newEmail, PASSWORD);
await setDoc(doc(db, 'customers', created.user.uid), {
  authUserId: created.user.uid, customerAuthUid: created.user.uid, name: 'Pelanggan Baru TRIAL',
  email: newEmail, role: 'customer', isActive: true, createdAt: serverTimestamp(),
}, { merge: true });
check('customer registration (auth + profile)', created.user.uid !== customer.uid);
await signOut(auth);
await signInWithEmailAndPassword(auth, 'customer@trial.test', PASSWORD);

const services = await getDocs(collection(db, 'services'));
check('customer reads services from emulator', services.size >= 2, `${services.size} services`);

const bookingRef = await addDoc(collection(db, 'bookings'), {
  bookingCode: 'TRL-' + Date.now(),
  customerId: customer.uid,
  customerAuthUid: customer.uid,
  customerName: 'Pelanggan Trial',
  customerWhatsApp: '6280000000001',
  customerEmail: 'customer@trial.test',
  serviceId: 'svc_trial_60',
  serviceName: 'Massage Therapy 60 Menit (TRIAL)',
  serviceDuration: 60,
  servicePrice: 160000,
  homeServiceFee: 0,
  totalAmount: 160000,
  discountAmount: 0,
  pointsDiscount: 0,
  pointsRedeemed: 0,
  genderPreference: 'Laki-laki',
  scheduleDate: new Date().toISOString().slice(0, 10),
  scheduleTime: '10:00',
  scheduleAt: new Date().toISOString(),
  address: 'Alamat simulasi lokal',
  area: 'TRIAL',
  paymentMethod: 'Transfer BNI',
  paymentStatus: 'unpaid',
  status: 'Menunggu Pembayaran',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});
console.log('bookingId', bookingRef.id);
const bookingSnap = await getDoc(doc(db, 'bookings', bookingRef.id));
check('booking created + read back', bookingSnap.exists() && bookingSnap.data().status === 'Menunggu Pembayaran');

const init = await api('/api/payments/initialize', customer.token, { bookingId: bookingRef.id, methodType: 'bni' });
check('payment initialize (server)', init.status === 200 && Boolean(init.data?.payment?.id), `status=${init.status} ${init.data?.error || ''}`);
const paymentId = init.data?.payment?.id;

if (paymentId) {
  const proof = await api(`/api/payments/${paymentId}/proof`, customer.token, {
    bookingId: bookingRef.id, dataUrl: PNG, mimeType: 'image/png', fileName: 'trial.png',
  });
  check('payment proof upload -> pending verification (server)', proof.status === 200 && proof.data?.payment?.status === 'pending_manual_verification', `status=${proof.status} ${proof.data?.error || ''}`);
}

// Staff role + verification
await signOut(auth);
const manager = await login('manager@trial.test');
check('manager login via Auth emulator', Boolean(manager.uid), manager.uid);

if (paymentId) {
  const lookup = await api('/api/payments/lookup', manager.token, { bookingId: bookingRef.id });
  check('manager sees payment (staff role read)', lookup.status === 200 && lookup.data?.payment?.id === paymentId, `status=${lookup.status} ${lookup.data?.error || ''}`);

  const verify = await api(`/api/payments/${paymentId}/verify`, manager.token, { bookingId: bookingRef.id, note: 'trial verification' });
  check('manager verifies payment (server)', verify.status === 200, `status=${verify.status} ${verify.data?.error || ''}`);

  const after = await getDoc(doc(db, 'payments', paymentId));
  check('payment status = paid in emulator', after.data()?.status === 'paid', String(after.data()?.status));
}

// Booking status transition (manager)
await updateDoc(doc(db, 'bookings', bookingRef.id), { status: 'Confirmed', updatedAt: serverTimestamp() });
const confirmed = await getDoc(doc(db, 'bookings', bookingRef.id));
check('booking status transition persisted', confirmed.data()?.status === 'Confirmed');

// Transaction history written by the payment flow
const history = await getDocs(query(collection(db, 'payment_status_history'), where('bookingId', '==', bookingRef.id)));
check('transaction history records exist', history.size >= 2, `${history.size} records`);

// Xendit live must be impossible from this configuration
const live = await api('/api/integrations/xendit/live/availability', null);
check('xendit live availability disabled', live.status === 200 && live.data?.available === false, JSON.stringify(live.data));
const liveCheckout = await api('/api/integrations/xendit/live/checkout', customer.token, { bookingId: bookingRef.id });
check('xendit live checkout refused', liveCheckout.status >= 400, `status=${liveCheckout.status} ${liveCheckout.data?.error || ''}`);

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
