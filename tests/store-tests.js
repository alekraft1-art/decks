// Tests for store.js: how decks and spreads share cards.
// These run in memory only (db.init is never called), so no saved data is touched.
import * as db from '../js/db.js';
import * as store from '../js/store.js';

export async function runStoreTests() {
  const results = [];
  const test = async (name, fn) => {
    try { await fn(); results.push({ name, ok: true }); }
    catch (e) { results.push({ name, ok: false, msg: e.message }); }
  };
  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
  const makeDeck = async (name, n) => {
    const d = store.createDeck({ name });
    await store.addCards(d.id, Array.from({ length: n }, (_, i) => [{ text: name + i, imageId: null }, null]));
    return d;
  };

  await test('deleting a deck keeps the rest of the spread on the table', async () => {
    const keep = await makeDeck('keep', 5), gone = await makeDeck('gone', 5);
    const combo = store.saveCombo({ name: 'x', deckIds: [gone.id, keep.id, gone.id] });
    const card = store.drawSpread(combo).cs.slots[1].cardId;
    await store.deleteDeck(gone.id);
    const now = db.data.combos.get(combo.id);
    const { slots } = store.getComboState(now);
    assert(now.deckIds.join() === keep.id, 'deck still listed in the spread');
    assert(slots.length === 1 && slots[0]?.cardId === card, 'the other card left the table');
    assert(!store.getDeckState(keep).drawPile.includes(card), 'card is also in the draw pile');
  });

  await test('cards can be taken back from a spread', async () => {
    const d = await makeDeck('pair', 2);
    const combo = store.saveCombo({ name: 'y', deckIds: [d.id, d.id] });
    store.drawSpread(combo);
    assert(store.getDeckState(d).drawPile.length === 0, 'the spread should hold both cards');
    store.recallFromSpreads(d.id);
    const s = store.getDeckState(d);
    assert(s.discardPile.length === 2 && store.heldFor(d.id).size === 0, 'cards did not come back');
  });

  return results;
}
