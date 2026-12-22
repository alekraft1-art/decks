// Storage: the only file that talks to IndexedDB.
// Everything is loaded into memory at startup (decks are small), and every
// change is written through to IndexedDB. Photos stay in IndexedDB as Blobs
// and are loaded on demand.
//
// If IndexedDB is unavailable, the app still runs from memory, and
// `persistent` is false so the screens can warn that nothing is saved.

const DB_NAME = 'card-decks';
const DB_VERSION = 1;
const KEYS = {
  folders: 'id', decks: 'id', cards: 'id', combos: 'id',
  deckState: 'deckId', comboState: 'comboId', images: 'id', meta: 'key',
};
const RECORD_STORES = ['folders', 'decks', 'cards', 'combos', 'deckState', 'comboState'];

export const data = {
  folders: new Map(), decks: new Map(), cards: new Map(),
  combos: new Map(), deckState: new Map(), comboState: new Map(),
};
const meta = new Map();
const memoryImages = new Map(); // id -> Blob, used when IndexedDB is unavailable
const imageUrls = new Map();    // id -> object URL cache

let idb = null;
export let persistent = false;

const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const keyOf = (store, obj) => obj[KEYS[store]];

export function newId() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

export async function init() {
  try {
    idb = await new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, DB_VERSION);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const [name, keyPath] of Object.entries(KEYS)) {
          if (!d.objectStoreNames.contains(name)) d.createObjectStore(name, { keyPath });
        }
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('Database blocked'));
    });
    for (const store of RECORD_STORES) {
      const all = await req(idb.transaction(store).objectStore(store).getAll());
      for (const obj of all) data[store].set(keyOf(store, obj), obj);
    }
    for (const m of await req(idb.transaction('meta').objectStore('meta').getAll())) meta.set(m.key, m.value);
    persistent = true;
    try { navigator.storage?.persist?.(); } catch { /* not supported */ }
  } catch (e) {
    console.warn('IndexedDB unavailable; running from memory only.', e);
    idb = null;
    persistent = false;
  }
}

// Run fn inside one transaction: either all of its changes are saved or none are.
// Resolves true if saved, false if not. A failure also fires 'app:savefailed',
// so the user hears about it even when the caller isn't waiting for the answer.
function write(stores, fn) {
  if (!idb) return Promise.resolve(true);
  return new Promise((res, rej) => {
    const tx = idb.transaction(stores, 'readwrite');
    tx.oncomplete = () => res(true);
    tx.onabort = () => rej(tx.error); // every failure ends here, including a full phone
    try {
      fn((name) => tx.objectStore(name));
    } catch (e) {
      rej(e);
      tx.abort();
    }
  }).catch((e) => {
    console.error('Save failed', stores, e);
    window.dispatchEvent(new Event('app:savefailed'));
    return false;
  });
}

// --- Records ---

function stamp(store, obj) {
  if (store === 'deckState' || store === 'comboState') return;
  obj.updatedAt = Date.now();
  if (!obj.createdAt) obj.createdAt = obj.updatedAt;
}

// Updates memory at once, then saves in the background.
export function put(store, obj) {
  stamp(store, obj);
  data[store].set(keyOf(store, obj), obj);
  return write(store, (s) => s(store).put(obj));
}

// Saves first and updates memory only if that worked; throws if it didn't.
// For things the user typed, so a failed save can be retried.
export async function putAll(store, list) {
  list.forEach((obj) => stamp(store, obj));
  if (!await write(store, (s) => list.forEach((o) => s(store).put(o)))) throw new Error("Couldn't save");
  for (const obj of list) data[store].set(keyOf(store, obj), obj);
}

export function del(store, key) {
  data[store].delete(key);
  return write(store, (s) => s(store).delete(key));
}

export const getMeta = (key) => meta.get(key);
export function setMeta(key, value) {
  meta.set(key, value);
  return write('meta', (s) => s('meta').put({ key, value }));
}

// --- Photos ---

export async function putImage(blob) {
  const id = newId();
  if (!idb) memoryImages.set(id, blob);
  else if (!await write('images', (s) => s('images').put({ id, blob }))) throw new Error("Couldn't save that photo");
  return id;
}

export async function getImageBlob(id) {
  if (!id) return null;
  if (!idb) return memoryImages.get(id) || null;
  const rec = await req(idb.transaction('images').objectStore('images').get(id));
  return rec ? rec.blob : null;
}

export async function getImageUrl(id) {
  if (!id) return null;
  if (imageUrls.has(id)) return imageUrls.get(id);
  const blob = await getImageBlob(id);
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  imageUrls.set(id, url);
  return url;
}

export function deleteImage(id) {
  if (!id) return Promise.resolve();
  const url = imageUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  imageUrls.delete(id);
  memoryImages.delete(id);
  return write('images', (s) => s('images').delete(id));
}

export async function allImageIds() {
  if (!idb) return [...memoryImages.keys()];
  return req(idb.transaction('images').objectStore('images').getAllKeys());
}

// Shrink a photo so its long edge is at most 1600 px, saved as JPEG.
// Drawing through an <img> applies the photo's EXIF rotation.
export function resizeImage(file, maxEdge = 1600, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not read that photo'))), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}

// --- Backup support ---

// Swap everything in the app for a backup's contents, in one transaction.
// If any part fails, nothing changes and the current data stays.
// records: { folders: [...], decks: [...], ... }; images: [{ id, blob }]
export async function replaceAll(records, images) {
  const saved = await write([...RECORD_STORES, 'images'], (s) => {
    for (const store of RECORD_STORES) {
      s(store).clear();
      for (const obj of records[store]) s(store).put(obj);
    }
    s('images').clear();
    for (const img of images) s('images').put(img);
  });
  if (!saved) throw new Error("Couldn't restore that backup. Nothing was changed.");

  for (const store of RECORD_STORES) {
    data[store].clear();
    for (const obj of records[store]) data[store].set(keyOf(store, obj), obj);
  }
  for (const url of imageUrls.values()) URL.revokeObjectURL(url);
  imageUrls.clear();
  memoryImages.clear();
  if (!idb) for (const img of images) memoryImages.set(img.id, img.blob);
}
