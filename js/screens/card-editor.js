// Edit one card: text and an optional photo on each side.
// Route: card-<deckId>-<cardId>, or card-<deckId>-new.
// Photos are only stored when the card is saved.

import * as db from '../db.js';
import * as store from '../store.js';
import { hasFace } from '../cards.js';
import { topbar, nav, esc, confirmDialog, toast, rerender } from '../ui.js';

export function render(root, deckId, cardId) {
  const deck = db.data.decks.get(deckId);
  if (!deck) return nav.replace('home');
  const isNew = cardId === 'new';
  const card = isNew ? { deckId, faceA: { text: '', imageId: null }, faceB: { text: '', imageId: null } } : db.data.cards.get(cardId);
  if (!card) return nav.replace('editdeck-' + deckId);

  // Working copy of each side: text, saved imageId, and any new photo not yet saved.
  const sides = {
    A: { text: card.faceA?.text || '', imageId: card.faceA?.imageId || null, blob: null, removed: false },
    B: { text: card.faceB?.text || '', imageId: card.faceB?.imageId || null, blob: null, removed: false },
  };

  const sideHTML = (k, label) => `
    <section class="side-edit" data-side="${k}">
      <h2 class="section">${label}</h2>
      <textarea class="field" rows="4" maxlength="600" placeholder="${k === 'A' ? 'la manzana' : 'the apple'}">${esc(sides[k].text)}</textarea>
      <div class="photo-edit"></div>
    </section>`;

  root.innerHTML = `
    ${topbar({ title: isNew ? 'New card' : 'Edit card', back: 'editdeck-' + deckId,
      right: `<button class="bar-btn text strong" data-act="save">Save</button>` })}
    <main class="form">
      ${deck.twoSided ? sideHTML('A', 'Side A') + sideHTML('B', 'Side B') : sideHTML('A', 'Card')}
      ${isNew ? `<button class="btn primary wide" data-act="save-another">Save and add another</button>` : `<button class="btn danger wide" data-act="delete">Delete card</button>`}
    </main>`;

  function drawPhoto(k) {
    const box = root.querySelector(`[data-side="${k}"] .photo-edit`);
    const s = sides[k];
    const has = s.blob || (s.imageId && !s.removed);
    box.innerHTML = has
      ? `<div class="photo-thumb"><img alt=""><button class="btn small" data-remove="${k}">Remove photo</button></div>`
      : `<label class="btn small photo-add">Add photo<input type="file" accept="image/*" data-pick="${k}" hidden></label>`;
    if (has) {
      const img = box.querySelector('img');
      if (s.blob) img.src = URL.createObjectURL(s.blob);
      else db.getImageUrl(s.imageId).then((u) => { if (u) img.src = u; });
    }
  }
  drawPhoto('A');
  if (deck.twoSided) drawPhoto('B');

  root.addEventListener('input', (e) => {
    const sec = e.target.closest('[data-side]');
    if (sec && e.target.tagName === 'TEXTAREA') sides[sec.dataset.side].text = e.target.value;
  });

  root.addEventListener('change', async (e) => {
    const k = e.target.dataset.pick;
    if (!k || !e.target.files?.[0]) return;
    try {
      sides[k].blob = await db.resizeImage(e.target.files[0]);
      drawPhoto(k);
    } catch (err) {
      toast(err.message);
    }
  });

  root.addEventListener('click', async (e) => {
    const rm = e.target.closest('[data-remove]')?.dataset.remove;
    if (rm) { sides[rm].blob = null; sides[rm].removed = true; return drawPhoto(rm); }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'save' || act === 'save-another') {
      if (await save()) {
        if (act === 'save-another') { toast('Card saved'); rerender(); }
        else nav.back('editdeck-' + deckId);
      }
    } else if (act === 'delete') {
      if (await confirmDialog('Delete this card?', "It can't be undone.", 'Delete', true)) {
        await store.deleteCard(card.id);
        nav.back('editdeck-' + deckId);
      }
    }
  });

  const filled = (k) => sides[k].text.trim() || sides[k].blob || (sides[k].imageId && !sides[k].removed);

  async function save() {
    if (!filled('A')) { toast(deck.twoSided ? 'Side A needs text or a photo' : 'Add text or a photo'); return false; }
    if (deck.twoSided && !filled('B')) { toast('Side B needs text or a photo'); return false; }
    const added = [], replaced = []; // photo ids
    const face = async (k) => {
      const s = sides[k];
      let imageId = s.imageId;
      if ((s.removed || s.blob) && imageId) { replaced.push(imageId); imageId = null; }
      if (s.blob) added.push(imageId = await db.putImage(s.blob));
      return { text: s.text.trim(), imageId };
    };
    try {
      const faceA = await face('A');
      // A one-sided deck keeps any old side B untouched, in case it becomes two-sided again.
      const faceB = deck.twoSided ? await face('B') : (hasFace(card.faceB) ? card.faceB : null);
      await store.saveCard({ ...card, faceA, faceB });
    } catch {
      // Stay on this screen so nothing typed is lost. The app has already said why.
      for (const id of added) await db.deleteImage(id);
      return false;
    }
    // Old photos go only once the card no longer needs them.
    for (const id of replaced) await db.deleteImage(id);
    return true;
  }
}
