// A folder: its decks, plus rename and delete.

import * as db from '../db.js';
import * as store from '../store.js';
import { deckTile } from './tiles.js';
import { topbar, nav, dialog, promptDialog, plural, rerender } from '../ui.js';

export function render(root, folderId) {
  const folder = db.data.folders.get(folderId);
  if (!folder) return nav.replace('home');
  const decks = store.decksIn(folder.id);

  root.innerHTML = `
    ${topbar({ title: folder.name, back: 'home', right: `<button class="bar-btn text" data-act="menu" aria-label="Folder options">•••</button>` })}
    <main class="home">
      <div class="tiles">
        ${decks.map(deckTile).join('')}
        <button class="tile add-tile" data-act="newdeck">
          <div class="tile-art"><div class="fan one"><div class="mini outline"><span>+</span></div></div></div>
          <div class="tile-name">New deck</div>
        </button>
      </div>
      ${decks.length ? '' : `<p class="muted center">This folder is empty. Add a deck, or move one in from its settings.</p>`}
    </main>`;

  root.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'newdeck') nav.go('newdeck-' + folder.id);
    if (act !== 'menu') return;
    const r = await dialog({ sheet: true, title: folder.name, buttons: [
      { label: 'Rename folder', value: 'rename' },
      { label: 'Delete folder', value: 'delete', kind: 'danger' },
      { label: 'Cancel', value: null, kind: 'quiet' },
    ] });
    if (r.value === 'rename') {
      const name = await promptDialog('Rename folder', folder.name);
      if (name) { store.renameFolder(folder.id, name); rerender(); }
    } else if (r.value === 'delete') {
      if (!decks.length) {
        await store.deleteFolder(folder.id, 'move');
        return nav.back('home');
      }
      const d = await dialog({
        title: `Delete “${folder.name}”?`,
        message: `It holds ${plural(decks.length, 'deck')}. Move them to the home screen, or delete them too?`,
        buttons: [
          { label: 'Move decks to home', value: 'move', kind: 'primary' },
          { label: 'Delete decks too', value: 'delete', kind: 'danger' },
          { label: 'Cancel', value: null, kind: 'quiet' },
        ],
      });
      if (!d.value) return;
      await store.deleteFolder(folder.id, d.value);
      nav.back('home');
    }
  });
}
