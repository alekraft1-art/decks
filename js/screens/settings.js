// Settings: backup export and import.

import * as db from '../db.js';
import * as store from '../store.js';
import { exportBackup, readBackup, importBackup } from '../backup.js';
import { topbar, nav, confirmDialog, toast, plural, rerender } from '../ui.js';

function ago(ms) {
  if (!ms) return 'Never';
  const days = Math.floor((Date.now() - ms) / 86400000);
  const date = new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return days === 0 ? `Today (${date})` : days === 1 ? `Yesterday (${date})` : `${date}, ${days} days ago`;
}

export function render(root) {
  const last = db.getMeta('lastExport');
  const stale = !last || Date.now() - last > 14 * 86400000;
  const nDecks = store.decks().length;
  const nCards = db.data.cards.size;

  root.innerHTML = `
    ${topbar({ title: 'Settings', back: 'home' })}
    <main class="form">
      <section class="panel">
        <h2 class="section">Backup</h2>
        <p>Everything lives only on this phone: ${plural(nDecks, 'deck')} and ${plural(nCards, 'card')}. A backup file keeps it safe if the phone is lost, and moves it to a new one.</p>
        <p class="${stale && nCards ? 'warn-inline' : 'muted'}">Last backup: ${ago(last)}</p>
        <button class="btn primary wide" data-act="export">Export backup</button>
        <label class="btn wide">Import backup<input type="file" accept=".json,application/json" id="import" hidden></label>
        <p class="muted small">Import replaces everything in the app with the backup's contents.</p>
      </section>
      ${!db.persistent ? `<p class="warn">This browser isn't letting the app save, so nothing here will last.</p>` : ''}
    </main>`;

  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act]')?.dataset.act !== 'export') return;
    try {
      const r = await exportBackup();
      if (r !== 'cancelled') { toast('Backup saved'); rerender(); }
    } catch {
      toast("Export isn't available here");
    }
  });

  root.addEventListener('change', async (e) => {
    if (e.target.id !== 'import' || !e.target.files?.[0]) return;
    try {
      const obj = await readBackup(e.target.files[0]);
      const n = (obj.decks || []).length;
      const ok = await confirmDialog('Replace everything?', `This backup has ${plural(n, 'deck')}. Everything currently in the app will be replaced.`, 'Replace', true);
      if (!ok) return;
      await importBackup(obj);
      toast('Backup restored');
      nav.replace('home');
    } catch (err) {
      toast(err.message);
    } finally {
      e.target.value = '';
    }
  });
}
