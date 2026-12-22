// The table for one deck: the current card, the draw pile, the discard pile.
// Swipe left to draw, tap to flip, swipe down to put a card back.

import * as db from '../db.js';
import * as E from '../engine.js';
import * as store from '../store.js';
import { createCard, faceEl, backHTML, fitText, hasFace, shownFace } from '../cards.js';
import { attachGestures } from '../gestures.js';
import { topbar, nav, wait, confirmDialog, plural } from '../ui.js';

export function render(root, deckId) {
  const deck = db.data.decks.get(deckId);
  if (!deck) return nav.replace('home');
  const total = store.cardsOf(deck.id).length;

  root.innerHTML = `
    ${topbar({ title: deck.name, back: deck.folderId ? 'folder-' + deck.folderId : 'home',
      right: `<button class="bar-btn text" data-act="edit">Edit</button>` })}
    <main class="table">
      <div class="stage"></div>
      <div class="tray">
        <div class="pile draw-pile" aria-hidden="true"><div class="stack"></div></div>
        <div class="tray-mid">
          <p class="count" aria-live="polite"></p>
          <div class="actions">
            <button class="btn" data-act="back">Back</button>
            <button class="btn" data-act="shuffle">Shuffle</button>
            <button class="btn" data-act="putback">Put back</button>
            <button class="btn primary" data-act="draw">Draw</button>
          </div>
        </div>
        <div class="pile discard-pile" aria-hidden="true"><div class="discard"></div></div>
      </div>
    </main>`;

  const stage = root.querySelector('.stage');
  const stackEl = root.querySelector('.stack');
  const discardEl = root.querySelector('.discard');
  const countEl = root.querySelector('.count');
  let state = store.getDeckState(deck);
  let card = null;     // the card component on the stage, if any
  let busy = false;

  const cardData = (id) => db.data.cards.get(id);
  const faceOf = (entry) => {
    const c = cardData(entry.cardId);
    return c ? shownFace(deck, c, entry.face) : { text: '' };
  };
  const save = (s) => { state = s; store.saveDeckState(s); updateTray(); };

  function updateTray() {
    const left = state.drawPile.length;
    countEl.textContent = total ? `${left} of ${total} left` : 'No cards yet';
    // The stack thins as cards are drawn.
    const layers = left === 0 ? 0 : Math.min(6, 1 + Math.ceil((left / Math.max(total, 1)) * 5));
    stackEl.innerHTML = layers
      ? Array.from({ length: layers }, (_, i) => `<div class="layer cq" style="--i:${i}">${backHTML(deck)}</div>`).join('')
      : '<div class="slot-empty"></div>';
    const top = state.discardPile[state.discardPile.length - 1];
    discardEl.replaceChildren();
    if (top) {
      const m = document.createElement('div');
      m.className = 'mini cq';
      m.append(faceEl(faceOf(top), { mini: true }));
      discardEl.append(m);
    } else {
      discardEl.innerHTML = '<div class="slot-empty"></div>';
    }
    root.querySelector('[data-act="back"]').disabled = !state.discardPile.length;
    root.querySelector('[data-act="putback"]').disabled = !state.current;
    root.querySelector('[data-act="draw"]').disabled = !state.current && !state.drawPile.length;
    root.querySelector('[data-act="shuffle"]').disabled = !state.current && !left && !top;
  }

  // --- What sits on the stage ---

  function mountCard(enterClass) {
    const c = createCard(deck);
    if (enterClass) c.el.classList.add(enterClass);
    stage.append(c.el);
    attachGestures(c.el, {
      onTap: () => onTap(c),
      onLeft: (dx, dy) => doDraw(dx, dy),
      onDown: (dx, dy) => (state.current ? doPutBack(dx, dy) : springBack(c)),
    });
    return c;
  }

  function springBack(c) {
    c.el.style.transition = 'transform .25s ease';
    c.el.style.transform = '';
  }

  function showNotice(html) {
    const n = document.createElement('div');
    n.className = 'notice';
    n.innerHTML = html;
    stage.append(n);
  }

  // Draw the stage from the saved state, without animation.
  function showStage() {
    stage.replaceChildren();
    card = null;
    if (state.current) {
      card = mountCard();
      card.setNow(faceEl(faceOf(state.current)));
    } else if (state.drawPile.length) {
      card = mountCard();
      root.classList.add('ready');
    } else if (state.discardPile.length) {
      const held = store.heldFor(deck.id).size;
      showNotice(`<p class="notice-title">Deck finished</p><p>You've drawn all ${plural(total - held, 'card')}${held ? `. ${held} more ${held === 1 ? 'is' : 'are'} out in a spread` : ''}.</p><button class="btn primary" data-act="shuffle">Reshuffle</button>`);
    } else if (total) {
      showNotice(`<p class="notice-title">All in a spread</p><p>Every card from this deck is out in a spread. Taking them back leaves gaps there until you draw again.</p><button class="btn primary" data-act="recall">Take them back</button>`);
    } else {
      showNotice(`<p class="notice-title">No cards yet</p><p>Add some cards to start drawing.</p><button class="btn primary" data-act="edit">Add cards</button>`);
    }
    updateTray();
  }

  async function fling(c, dir, dx = 0, dy = 0) {
    if (!c) return;
    c.el.dataset.busy = '1';
    c.el.style.transition = 'transform .34s ease-in, opacity .34s ease-in';
    c.el.style.transform = dir === 'left'
      ? `translate(calc(-110vw + ${dx}px), ${dy - 20}px) rotate(-16deg)`
      : dir === 'down'
        ? `translate(${dx}px, 75vh) scale(.5)`
        : `translate(0, 60vh) scale(.5)`;
    c.el.style.opacity = '0';
    await wait(340);
    c.el.remove();
  }

  // --- Actions ---

  async function onTap(c) {
    if (busy) return;
    if (!state.current) return doDraw();
    if (!deck.twoSided || !hasFace(cardData(state.current.cardId)?.faceB)) return c.wobble();
    busy = true;
    save(E.flip(state));
    await c.turnTo(faceEl(faceOf(state.current)));
    busy = false;
  }

  async function doDraw(dx = 0, dy = 0) {
    if (busy) return;
    if (!state.current && !state.drawPile.length) return;
    busy = true;
    stage.querySelector('.hint')?.remove();
    const wasReady = !state.current; // the card on stage is face down
    save(E.draw(state, deck));
    root.classList.remove('ready');
    if (wasReady && card) {
      springBack(card);
      await card.turnTo(faceEl(faceOf(state.current)));
    } else {
      const old = card;
      card = null;
      const gone = fling(old, 'left', dx, dy);
      if (state.current) {
        await wait(120);
        card = mountCard('enter');
        await wait(260);
        await card.turnTo(faceEl(faceOf(state.current)));
      }
      await gone;
      if (!state.current) showStage();
    }
    busy = false;
  }

  async function doPutBack(dx = 0, dy = 0) {
    if (busy || !state.current) return;
    busy = true;
    const old = card;
    card = null;
    save(E.putBack(state, deck));
    pulse(stackEl);
    const gone = fling(old, 'down', dx, dy);
    if (state.current) {
      await wait(120);
      card = mountCard('enter');
      await wait(260);
      await card.turnTo(faceEl(faceOf(state.current)));
    }
    await gone;
    busy = false;
  }

  async function doBack() {
    if (busy || !state.discardPile.length) return;
    busy = true;
    const old = card;
    card = null;
    save(E.back(state));
    stage.querySelector('.notice')?.remove();
    root.classList.remove('ready');
    const gone = old ? fling(old, 'away') : Promise.resolve();
    card = mountCard('enter-right');
    card.setNow(faceEl(faceOf(state.current)));
    await gone;
    busy = false;
  }

  async function doShuffle() {
    if (busy) return;
    const midDeck = state.current || state.discardPile.length;
    if (midDeck && state.drawPile.length) {
      const ok = await confirmDialog('Reshuffle the deck?', `All ${plural(total, 'card')} go back into the deck.`, 'Reshuffle');
      if (!ok) return;
    }
    busy = true;
    save(E.reshuffle(state, store.heldFor(deck.id)));
    const old = card;
    card = null;
    stage.querySelector('.notice')?.remove();
    if (old) await fling(old, 'away');
    stackEl.classList.add('shuffling');
    await wait(650);
    stackEl.classList.remove('shuffling');
    showStage();
    busy = false;
  }

  // Bring this deck's cards back from its spreads, then shuffle them.
  function doRecall() {
    if (busy) return;
    store.recallFromSpreads(deck.id);
    state = store.getDeckState(deck);
    return doShuffle();
  }

  function pulse(el) {
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  root.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'draw') doDraw();
    else if (act === 'putback') doPutBack();
    else if (act === 'back') doBack();
    else if (act === 'shuffle') doShuffle();
    else if (act === 'recall') doRecall();
    else if (act === 'edit') nav.go('editdeck-' + deck.id);
  });

  // Keep text fitted if the window size changes (rotation, split view).
  const ro = new ResizeObserver(() => fitText(stage));
  ro.observe(stage);

  showStage();
  if (state.drawPile.length && !state.current && total) {
    stage.insertAdjacentHTML('beforeend', `<p class="hint">Tap or swipe left to draw</p>`);
  }
  return () => ro.disconnect();
}
