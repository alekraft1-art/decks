// A spread: one card from each deck in the combo, laid out together.
// Draw a whole spread, or redraw one card and keep the rest.

import * as db from '../db.js';
import * as store from '../store.js';
import { createCard, faceEl, noticeFaceEl, fitText, hasFace, shownFace } from '../cards.js';
import { attachGestures } from '../gestures.js';
import { topbar, nav, wait, esc } from '../ui.js';

export function render(root, comboId) {
  const combo = db.data.combos.get(comboId);
  if (!combo) return nav.replace('home');
  let cs = store.getComboState(combo);
  let busy = false;

  const decks = combo.deckIds.map((id) => db.data.decks.get(id));
  root.innerHTML = `
    ${topbar({ title: combo.name, back: 'home', right: `<button class="bar-btn text" data-act="edit">Edit</button>` })}
    <main class="spread">
      ${decks.length ? decks.map((d, i) => `
        <section class="slot" data-i="${i}">
          <div class="slot-head">
            <span class="slot-name">${esc(d?.name || 'Missing deck')}</span>
            <button class="link-btn" data-redraw="${i}">Redraw</button>
          </div>
          <div class="slot-card"></div>
        </section>`).join('') : `<div class="notice"><p class="notice-title">This spread has no decks</p><button class="btn primary" data-act="edit">Add decks</button></div>`}
    </main>
    ${decks.length ? `<div class="spread-bar"><button class="btn primary wide" data-act="deal">Draw spread</button></div>` : ''}`;

  const faceFor = (slot) => {
    const c = slot && db.data.cards.get(slot.cardId);
    if (!c) return null;
    return shownFace(db.data.decks.get(slot.deckId), c, slot.face);
  };

  const cards = decks.map((deck, i) => {
    const holder = root.querySelector(`.slot[data-i="${i}"] .slot-card`);
    if (!deck) return null;
    const c = createCard(deck, { shape: 'landscape' });
    holder.append(c.el);
    const f = faceFor(cs.slots[i]);
    if (f) c.setNow(faceEl(f));
    attachGestures(c.el, { onTap: () => tapSlot(i), onLeft: () => redraw(i) });
    return c;
  });

  async function show(i, reshuffled) {
    const c = cards[i];
    if (!c) return;
    c.el.style.transition = 'transform .25s ease';
    c.el.style.transform = '';
    if (reshuffled) {
      c.el.classList.remove('flicker');
      void c.el.offsetWidth;
      c.el.classList.add('flicker');
    }
    const f = faceFor(cs.slots[i]);
    await c.deal(f ? faceEl(f) : noticeFaceEl('No cards available in this deck'));
  }

  async function deal() {
    if (busy || !decks.length) return;
    busy = true;
    const r = store.drawSpread(combo);
    cs = r.cs;
    await Promise.all(cards.map(async (c, i) => { await wait(i * 140); await show(i, r.reshuffled.has(i)); }));
    busy = false;
  }

  async function redraw(i) {
    if (busy || !cards[i]) return;
    busy = true;
    const r = store.redrawSlot(combo, i);
    cs = r.cs;
    await show(i, r.reshuffled);
    busy = false;
  }

  async function tapSlot(i) {
    if (busy) return;
    const deck = decks[i];
    const c = cards[i];
    if (!cs.slots[i]) return redraw(i);
    if (!deck.twoSided || !hasFace(db.data.cards.get(cs.slots[i].cardId)?.faceB)) return c.wobble();
    busy = true;
    cs = store.flipSlot(combo, i);
    await c.turnTo(faceEl(faceFor(cs.slots[i])));
    busy = false;
  }

  root.addEventListener('click', (e) => {
    const r = e.target.closest('[data-redraw]');
    if (r) return redraw(Number(r.dataset.redraw));
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'deal') deal();
    else if (act === 'edit') nav.go('editcombo-' + combo.id);
  });

  const ro = new ResizeObserver(() => fitText(root.querySelector('.spread')));
  ro.observe(root.querySelector('.spread'));
  return () => ro.disconnect();
}
