// Home: spreads, folders and loose decks.

import * as db from '../db.js';
import * as store from '../store.js';
import { deckTile, folderTile, comboTile } from './tiles.js';
import { topbar, nav, dialog, promptDialog } from '../ui.js';

const gear = `<button class="bar-btn" data-act="settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>`;

export function render(root) {
  const combos = store.combos();
  const folders = store.folders();
  const loose = store.decksIn(null);
  const empty = !combos.length && !folders.length && !loose.length;

  root.innerHTML = `
    ${topbar({ title: 'Decks', right: gear })}
    <main class="home">
      ${!db.persistent ? `<p class="warn">This browser isn't letting the app save. Anything you make will be lost when you close it.</p>` : ''}
      ${empty ? `
        <div class="welcome">
          <div class="welcome-art" aria-hidden="true"><div class="ghost g1"></div><div class="ghost g2"></div><div class="ghost g3"></div></div>
          <p class="welcome-title">Your table is empty</p>
          <p>Make a deck of cards, then tap to draw one at random.</p>
          <div class="welcome-actions">
            <button class="btn primary" data-act="newdeck">Create a deck</button>
            <button class="btn" data-act="newfolder">Create a folder</button>
          </div>
        </div>` : `
        ${combos.length ? `<h2 class="section">Spreads</h2><div class="tiles">${combos.map(comboTile).join('')}</div>` : ''}
        ${folders.length ? `<h2 class="section">Folders</h2><div class="tiles">${folders.map(folderTile).join('')}</div>` : ''}
        ${loose.length ? `<h2 class="section">Decks</h2><div class="tiles">${loose.map(deckTile).join('')}</div>` : ''}
      `}
    </main>
    ${empty ? '' : `<button class="fab" data-act="add" aria-label="Add"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`}`;

  root.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'settings') nav.go('settings');
    else if (act === 'newdeck') nav.go('newdeck');
    else if (act === 'newfolder') newFolder();
    else if (act === 'add') {
      const r = await dialog({ sheet: true, title: 'Add', buttons: [
        { label: 'New deck', value: 'deck', kind: 'primary' },
        { label: 'New folder', value: 'folder' },
        { label: 'New spread', value: 'combo' },
        { label: 'Cancel', value: null, kind: 'quiet' },
      ] });
      if (r.value === 'deck') nav.go('newdeck');
      else if (r.value === 'folder') newFolder();
      else if (r.value === 'combo') nav.go('newcombo');
    }
  });

  async function newFolder() {
    const name = await promptDialog('New folder', '', 'Spanish, Writing…', 'Create');
    if (!name) return;
    const f = store.createFolder(name);
    nav.go('folder-' + f.id);
  }
}
