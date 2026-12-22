// Backup: one JSON file holding every record plus every photo (as base64).
// Export hands it to the iPhone share sheet (Save to Files / iCloud Drive),
// or downloads it where sharing isn't available. Import replaces everything.

import * as db from './db.js';

const STORES = ['folders', 'decks', 'cards', 'combos', 'deckState', 'comboState'];
const VERSION = 1;

const blobToBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

function base64ToBlob(b64, type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

function localDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function buildBackup() {
  const out = { app: 'card-decks', version: VERSION, exportedAt: new Date().toISOString(), images: [] };
  for (const s of STORES) out[s] = [...db.data[s].values()];
  for (const id of await db.allImageIds()) {
    const blob = await db.getImageBlob(id);
    if (blob) out.images.push({ id, type: blob.type || 'image/jpeg', data: await blobToBase64(blob) });
  }
  return new File([JSON.stringify(out)], `decks-backup-${localDate()}.json`, { type: 'application/json' });
}

// Returns 'shared', 'downloaded' or 'cancelled'. Throws if neither works.
export async function exportBackup() {
  const file = await buildBackup();
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Decks backup' });
      await db.setMeta('lastExport', Date.now());
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
      // Fall through to a download.
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  await db.setMeta('lastExport', Date.now());
  return 'downloaded';
}

// Read a backup file and check it looks right. Returns the parsed data.
export async function readBackup(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); }
  catch { throw new Error("That file isn't a Decks backup."); }
  if (obj?.app !== 'card-decks' || !Array.isArray(obj.decks)) throw new Error("That file isn't a Decks backup.");
  if (obj.version > VERSION) throw new Error('That backup comes from a newer version of the app.');
  return obj;
}

// Everything is unpacked and checked before any current data is touched.
export async function importBackup(obj) {
  const records = {};
  let images;
  try {
    for (const s of STORES) records[s] = Array.isArray(obj[s]) ? obj[s] : [];
    images = (obj.images || []).map((img) => ({ id: img.id, blob: base64ToBlob(img.data, img.type) }));
  } catch {
    throw new Error('That backup is damaged. Nothing was changed.');
  }
  await db.replaceAll(records, images);
}
