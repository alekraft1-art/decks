// Add many cards at once: one card per line.
// Two-sided decks split each line on a separator, " = " by default.

import * as db from '../db.js';
import * as store from '../store.js';
import { topbar, nav, esc, plural, toast } from '../ui.js';

export function render(root, deckId) {
  const deck = db.data.decks.get(deckId);
  if (!deck) return nav.replace('home');

  root.innerHTML = `
    ${topbar({ title: 'Paste a list', back: 'editdeck-' + deckId })}
    <main class="form">
      <p class="muted">${deck.twoSided
        ? 'One card per line, with side A and side B split by the separator.'
        : 'One card per line. Blank lines are skipped.'}</p>
      ${deck.twoSided ? `<label><span class="label">Separator</span><input class="field short" id="sep" type="text" value=" = "></label>` : ''}
      <textarea class="field tall" id="lines" rows="12" placeholder="${esc(deck.twoSided ? 'la manzana = the apple\nel perro = the dog' : 'train tracks at 4am\na letter never sent')}"></textarea>
      <p class="muted small" id="summary" aria-live="polite"></p>
      <button class="btn primary wide" data-act="add" disabled>Add cards</button>
    </main>`;

  const $ = (s) => root.querySelector(s);

  function parse() {
    const lines = $('#lines').value.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!deck.twoSided) return { cards: lines.map((l) => [{ text: l, imageId: null }, null]), bad: [] };
    const sep = $('#sep').value || ' = ';
    const cards = [], bad = [];
    lines.forEach((l, i) => {
      const at = l.indexOf(sep.trim() ? sep.trim() : sep);
      if (at < 0) return bad.push(i + 1);
      const a = l.slice(0, at).trim();
      const b = l.slice(at + (sep.trim() || sep).length).trim();
      if (!a || !b) return bad.push(i + 1);
      cards.push([{ text: a, imageId: null }, { text: b, imageId: null }]);
    });
    return { cards, bad };
  }

  function update() {
    const { cards, bad } = parse();
    $('#summary').textContent = cards.length || bad.length
      ? `${plural(cards.length, 'card')} ready.` + (bad.length ? ` ${plural(bad.length, 'line')} without both sides will be skipped (line ${bad.slice(0, 5).join(', ')}${bad.length > 5 ? '…' : ''}).` : '')
      : '';
    $('[data-act=add]').disabled = !cards.length;
  }

  root.addEventListener('input', update);
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act]')?.dataset.act !== 'add') return;
    const { cards } = parse();
    if (!cards.length) return;
    try { await store.addCards(deck.id, cards); }
    catch { return; } // the app has already said the save failed; keep the list on screen
    toast(`Added ${plural(cards.length, 'card')}`);
    nav.back('editdeck-' + deckId);
  });
}
