// Deck settings and its card list. Routes:
//   newdeck            a new loose deck
//   newdeck-<folderId> a new deck inside a folder
//   editdeck-<deckId>  an existing deck (changes save as you make them)

import * as db from '../db.js';
import * as store from '../store.js';
import { backHTML } from '../cards.js';
import { COLORS, EMBLEMS, EMBLEM_NAMES, emblemSVG } from '../emblems.js';
import { topbar, nav, esc, confirmDialog, plural, toast } from '../ui.js';

export function render(root, mode, id) {
  const isNew = mode === 'new';
  const deck = isNew
    ? { name: '', folderId: id || null, twoSided: false, fixedOrder: false, color: 'green', emblem: 'star' }
    : db.data.decks.get(id);
  if (!deck) return nav.replace('home');
  const folders = store.folders();

  root.innerHTML = `
    ${topbar({
      title: isNew ? 'New deck' : 'Edit deck',
      back: isNew ? (id ? 'folder-' + id : 'home') : 'deck-' + deck.id,
      right: isNew ? '' : `<button class="bar-btn text" data-act="done">Done</button>`,
    })}
    <main class="form">
      <div class="preview-row">
        <div class="preview mini cq">${backHTML(deck)}</div>
        <label class="grow">
          <span class="label">Name</span>
          <input class="field" id="deck-name" type="text" maxlength="60" value="${esc(deck.name)}" placeholder="Spanish verbs">
        </label>
      </div>

      <label>
        <span class="label">Folder</span>
        <select class="field" id="deck-folder">
          <option value="">None (home screen)</option>
          ${folders.map((f) => `<option value="${f.id}" ${f.id === deck.folderId ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
        </select>
      </label>

      <label class="switch-row">
        <span><span class="label-inline">Two-sided cards</span><small>Each card has a front and a back.</small></span>
        <input type="checkbox" class="switch" id="deck-two" ${deck.twoSided ? 'checked' : ''}>
      </label>
      <label class="switch-row" id="fixed-row" ${deck.twoSided ? '' : 'hidden'}>
        <span><span class="label-inline">Always show side A first</span><small>Off: a drawn card lands on a random side.</small></span>
        <input type="checkbox" class="switch" id="deck-fixed" ${deck.fixedOrder ? 'checked' : ''}>
      </label>

      <fieldset>
        <legend class="label">Color</legend>
        <div class="swatches">
          ${COLORS.map((c) => `<label class="swatch" title="${c.name}"><input type="radio" name="color" value="${c.id}" ${c.id === deck.color ? 'checked' : ''}><span style="--c:${c.hex}"></span><span class="sr">${c.name}</span></label>`).join('')}
        </div>
      </fieldset>

      <fieldset>
        <legend class="label">Emblem</legend>
        <div class="emblems">
          ${Object.keys(EMBLEMS).map((k) => `<label class="emblem-pick" title="${EMBLEM_NAMES[k]}"><input type="radio" name="emblem" value="${k}" ${k === deck.emblem ? 'checked' : ''}><span>${emblemSVG(k)}</span><span class="sr">${EMBLEM_NAMES[k]}</span></label>`).join('')}
        </div>
      </fieldset>

      ${isNew ? `<button class="btn primary wide" data-act="create">Create deck</button>` : cardsSection(deck)}
    </main>`;

  const $ = (s) => root.querySelector(s);
  const read = () => ({
    name: $('#deck-name').value.trim(),
    folderId: $('#deck-folder').value || null,
    twoSided: $('#deck-two').checked,
    fixedOrder: $('#deck-fixed').checked,
    color: root.querySelector('input[name=color]:checked')?.value || 'green',
    emblem: root.querySelector('input[name=emblem]:checked')?.value || 'star',
  });

  const refreshPreview = () => {
    const v = read();
    $('.preview').innerHTML = backHTML(v);
    $('#fixed-row').hidden = !v.twoSided;
  };

  root.addEventListener('input', () => {
    refreshPreview();
    if (!isNew) {
      const v = read();
      store.updateDeck(deck.id, { ...v, name: v.name || deck.name });
    }
  });
  root.addEventListener('change', (e) => {
    // Switching two-sided changes how the card list reads.
    if (!isNew && e.target.id === 'deck-two') {
      $('#card-list').outerHTML = cardList(db.data.decks.get(deck.id));
      loadThumbs();
    }
  });

  root.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    const row = e.target.closest('[data-card]');
    if (row) return nav.go(`card-${deck.id}-${row.dataset.card}`);
    if (act === 'create') {
      const v = read();
      if (!v.name) { $('#deck-name').focus(); return toast('Give the deck a name'); }
      const d = store.createDeck(v);
      nav.replace('editdeck-' + d.id);
    } else if (act === 'done') nav.back('deck-' + deck.id);
    else if (act === 'addcard') nav.go(`card-${deck.id}-new`);
    else if (act === 'paste') nav.go('paste-' + deck.id);
    else if (act === 'delete') {
      const n = store.cardsOf(deck.id).length;
      const ok = await confirmDialog(`Delete “${deck.name}”?`, `This deletes the deck and its ${plural(n, 'card')}. It can't be undone.`, 'Delete deck', true);
      if (!ok) return;
      await store.deleteDeck(deck.id);
      nav.replace(deck.folderId ? 'folder-' + deck.folderId : 'home');
    }
  });

  function loadThumbs() {
    root.querySelectorAll('img[data-img]').forEach((img) => {
      db.getImageUrl(img.dataset.img).then((u) => { if (u) img.src = u; });
    });
  }
  loadThumbs();
}

function cardsSection(deck) {
  return `
    <section class="cards-section">
      <div class="section-head">
        <h2 class="section">Cards</h2>
        <div class="row-gap">
          <button class="btn small" data-act="paste">Paste a list</button>
          <button class="btn small primary" data-act="addcard">Add card</button>
        </div>
      </div>
      ${cardList(deck)}
    </section>
    <button class="btn danger wide" data-act="delete">Delete deck</button>`;
}

function faceLine(face) {
  if (!face) return '';
  const text = face.text?.trim();
  return text ? esc(text) : (face.imageId ? '<em>Photo</em>' : '');
}

function cardList(deck) {
  const cards = store.cardsOf(deck.id);
  if (!cards.length) return `<div id="card-list"><p class="muted">No cards yet. Add them one at a time, or paste a list with one card per line.</p></div>`;
  return `<div id="card-list" class="card-list">
    <p class="muted small">${plural(cards.length, 'card')}</p>
    ${cards.map((c) => {
      const img = c.faceA?.imageId || (deck.twoSided && c.faceB?.imageId);
      return `<button class="card-row" data-card="${c.id}">
        ${img ? `<img class="thumb" data-img="${img}" alt="">` : ''}
        <span class="row-text">
          <span class="row-a">${faceLine(c.faceA)}</span>
          ${deck.twoSided ? `<span class="row-b">${faceLine(c.faceB) || '<em>Side B is empty</em>'}</span>` : ''}
        </span>
      </button>`;
    }).join('')}
  </div>`;
}
