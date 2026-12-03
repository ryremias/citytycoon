// Three save slots. Each slot is kept in this browser (always) and, when the page runs as a
// Claude artifact for a signed-in person, in their private cloud folder too
// (data/users/<their id>/slotN, which nobody else can read). The newer copy wins.

export const SLOTS = [1, 2, 3];
const LOCAL = n => `city-tycoon-slot-${n}`;
const LEGACY = 'city-tycoon-save-v1';
const sleep = ms => new Promise(r => setTimeout(r, ms));

let db = null, uid = null;
const writing = {}, pending = {};

function readLocal(n) {
  try { return JSON.parse(localStorage.getItem(LOCAL(n)) || 'null'); } catch { return null; }
}
function writeLocal(n, rec) {
  try { rec ? localStorage.setItem(LOCAL(n), JSON.stringify(rec)) : localStorage.removeItem(LOCAL(n)); } catch {}
}

// The game used to keep one save; move it into slot 1.
export function migrateLegacy() {
  try {
    const old = localStorage.getItem(LEGACY);
    if (old && !readLocal(1)) writeLocal(1, { data: JSON.parse(old), updatedAt: Date.now() });
    localStorage.removeItem(LEGACY);
  } catch {}
}

// Resolves true when cloud saves are available for this viewer.
export async function connectCloud() {
  if (!window.claude || typeof window.claude.use !== 'function') return false;
  try {
    const both = Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const [d, u] = await Promise.race([both, sleep(10000).then(() => [null, null])]);
    if (!d || !u) return false;
    const id = await u.id();
    if (!id) return false;
    db = d; uid = id;
    return true;
  } catch { return false; }
}
export const cloudOn = () => !!db;
const ref = n => db.collection('data/users/' + uid).doc('slot' + n);

// One cloud write at a time per slot; a newer save replaces any write still waiting.
async function push(n, rec) {
  if (!db) return;
  pending[n] = rec;
  if (writing[n]) return;
  writing[n] = true;
  while (pending[n]) {
    const r = pending[n];
    pending[n] = null;
    try { await ref(n).set(r); }
    catch (e) {
      if (e?.code === 'unavailable') { await sleep(600 + Math.random() * 900); try { await ref(n).set(r); } catch {} }
    }
  }
  writing[n] = false;
}

// All three slots, newest copy of each. Copies the newer side over the older one.
export async function listSlots() {
  const out = {};
  for (const n of SLOTS) out[n] = readLocal(n);
  if (!db) return out;
  await Promise.all(SLOTS.map(async n => {
    try {
      const snap = await ref(n).get();
      const cloud = snap.exists ? snap.data() : null;
      const local = out[n];
      if (cloud && (!local || (cloud.updatedAt || 0) > (local.updatedAt || 0))) { out[n] = cloud; writeLocal(n, cloud); }
      else if (local && (!cloud || (local.updatedAt || 0) > (cloud.updatedAt || 0))) push(n, local);
    } catch {}
  }));
  return out;
}

export function saveSlot(n, data) {
  const rec = { data: JSON.parse(JSON.stringify(data)), updatedAt: Date.now() };
  writeLocal(n, rec);
  push(n, rec);
}

// Wait (up to a few seconds) for cloud writes still in flight.
export async function flush(ms = 4000) {
  const end = Date.now() + ms;
  while (SLOTS.some(n => writing[n]) && Date.now() < end) await sleep(100);
}

export async function deleteSlot(n) {
  writeLocal(n, null);
  pending[n] = null;
  if (db) { try { await ref(n).delete(); } catch {} }
}
