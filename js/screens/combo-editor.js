// Build a spread from decks. Routes: newcombo, editcombo-<id>.

import * as db from '../db.js';
import * as store from '../store.js';
import { backHTML } from '../cards.js';
import { topbar, nav, esc, confirmDialog, toast } from '../ui.js';

export function render(root, comboId) {
  const isNew = !comboId;
  const combo = isNew ? { name: '', deckIds: [] } : db.data.combos.get(comboId);
  if (!combo) return nav.replace('home');
  let deckIds = [...combo.deckIds];
  let name = combo.name;

  const deckName = (id) => db.data.decks.get(id)?.name || 'Missing deck';
  const folderName = (d) => (d.folderId ? db.data.folders.get(d.folderId)?.name : '') || '';

  function draw() {
    const all = store.decks();
    root.innerHTML = `
      ${topbar({ title: isNew ? 'New spread' : 'Edit spread', back: isNew ? 'home' : 'combo-' + combo.id,
        right: `<button class="bar-btn text strong" data-act="save">Save</button>` })}
      <main class="form">
        <label><span class="label">Name</span>
          <input class="field" id="combo-name" type="text" maxlength="60" value="${esc(name)}" placeholder="Story seed"></label>

        <h2 class="section">Cards in this spread</h2>
        ${deckIds.length ? `<ol class="order-list">${deckIds.map((id, i) => `
          <li>
            <span class="order-name">${esc(deckName(id))}</span>
            <button class="icon-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
            <button class="icon-btn" data-down="${i}" ${i === deckIds.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
            <button class="icon-btn" data-remove="${i}" aria-label="Remove">✕</button>
          </li>`).join('')}</ol>` : `<p class="muted">Pick decks below. Each one adds a card to the spread, and a deck can be added more than once.</p>`}

        <h2 class="section">Add a deck</h2>
        ${all.length ? `<div class="deck-picks">${all.map((d) => `
          <button class="deck-pick" data-add="${d.id}">
            <span class="mini cq">${backHTML(d)}</span>
            <span><span class="pick-name">${esc(d.name)}</span>${folderName(d) ? `<small>${esc(folderName(d))}</small>` : ''}</span>
          </button>`).join('')}</div>` : `<p class="muted">You don't have any decks yet.</p>`}

        ${isNew ? '' : `<button class="btn danger wide" data-act="delete">Delete spread</button>`}
      </main>`;
  }
  draw();

  root.addEventListener('input', (e) => { if (e.target.id === 'combo-name') name = e.target.value; });
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    const move = (from, to) => { const [x] = deckIds.splice(from, 1); deckIds.splice(to, 0, x); draw(); };
    if (t.dataset.add) { deckIds.push(t.dataset.add); draw(); }
    else if (t.dataset.up) move(Number(t.dataset.up), Number(t.dataset.up) - 1);
    else if (t.dataset.down) move(Number(t.dataset.down), Number(t.dataset.down) + 1);
    else if (t.dataset.remove) { deckIds.splice(Number(t.dataset.remove), 1); draw(); }
    else if (t.dataset.act === 'save') {
      if (!name.trim()) { root.querySelector('#combo-name').focus(); return toast('Give the spread a name'); }
      if (!deckIds.length) return toast('Add at least one deck');
      const saved = store.saveCombo({ ...combo, name: name.trim(), deckIds });
      if (isNew) nav.replace('combo-' + saved.id);
      else nav.back('combo-' + saved.id);
    } else if (t.dataset.act === 'delete') {
      if (await confirmDialog(`Delete “${combo.name}”?`, 'The decks themselves stay.', 'Delete spread', true)) {
        store.deleteCombo(combo.id);
        nav.replace('home');
      }
    }
  });
}
