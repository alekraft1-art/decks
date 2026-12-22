// Tests for engine.js and random.js. Run by opening engine.test.html,
// or in Node with: node tests/run-node.mjs
import * as E from '../js/engine.js';
import { randInt, shuffle } from '../js/random.js';

export function runTests() {
  const results = [];
  const test = (name, fn) => {
    try { fn(); results.push({ name, ok: true }); }
    catch (e) { results.push({ name, ok: false, msg: e.message }); }
  };
  const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

  const deck1 = { id: 'd1', twoSided: false, fixedOrder: false };
  const deck2 = { id: 'd2', twoSided: true, fixedOrder: false };
  const ids = (n) => Array.from({ length: n }, (_, i) => 'c' + i);

  // Every card is in exactly one place: draw pile, discard or current.
  const placesOk = (s, all, held = []) => {
    const where = [...s.drawPile, ...s.discardPile.map((e) => e.cardId), ...(s.current ? [s.current.cardId] : [])];
    const set = new Set(where);
    assert(where.length === set.size, 'a card is in two places');
    for (const id of all) {
      if (held.includes(id)) assert(!set.has(id), 'held card ' + id + ' is in a pile');
      else assert(set.has(id), 'card ' + id + ' is missing');
    }
    assert(where.length === all.length - held.length, 'wrong number of cards');
  };

  test('randInt stays in range', () => {
    for (let i = 0; i < 2000; i++) { const x = randInt(7); assert(x >= 0 && x < 7 && Number.isInteger(x), 'out of range'); }
  });

  test('shuffle is fair: 1,000 shuffles of 10 cards', () => {
    const counts = Array.from({ length: 10 }, () => Array(10).fill(0));
    for (let t = 0; t < 1000; t++) shuffle(ids(10)).forEach((id, pos) => counts[Number(id.slice(1))][pos]++);
    // Expected 100 per cell; allow a wide band so the test doesn't flake.
    for (const row of counts) for (const c of row) assert(c > 55 && c < 150, 'position count ' + c + ' is far from 100');
  });

  test('draw, put back, back and reshuffle keep every card in one place', () => {
    const all = ids(12);
    let s = E.reconcile(null, deck2, all);
    placesOk(s, all);
    for (let i = 0; i < 400; i++) {
      const r = randInt(5);
      if (r === 0 || r === 1) s = E.draw(s, deck2);
      else if (r === 2) s = E.putBack(s, deck2);
      else if (r === 3) s = E.back(s);
      else if (randInt(10) === 0) s = E.reshuffle(s);
      else s = E.flip(s);
      placesOk(s, all);
    }
  });

  test('drawing through the deck finishes it', () => {
    const all = ids(5);
    let s = E.reconcile(null, deck1, all);
    for (let i = 0; i < 5; i++) { s = E.draw(s, deck1); assert(s.current, 'expected a card'); }
    s = E.draw(s, deck1);
    assert(!s.current && !s.drawPile.length && s.discardPile.length === 5, 'deck should be finished');
  });

  test('put back never lands in the top 3 of a big pile', () => {
    const all = ids(20);
    for (let t = 0; t < 300; t++) {
      let s = E.draw(E.reconcile(null, deck1, all), deck1);
      const id = s.current.cardId;
      s = E.putBack(s, deck1);
      assert(s.current.cardId !== id, 'card came straight back');
      assert(s.drawPile.indexOf(id) >= 2, 'card landed too near the top');
    }
  });

  test('back restores the same card and face', () => {
    const all = ids(6);
    let s = E.draw(E.reconcile(null, deck2, all), deck2);
    const was = { ...s.current };
    s = E.draw(s, deck2);
    s = E.back(s);
    assert(s.current.cardId === was.cardId && s.current.face === was.face, 'back gave a different card');
  });

  test('one-sided decks always show face A; fixed order too', () => {
    const all = ids(30);
    let s = E.reconcile(null, deck1, all);
    for (let i = 0; i < 30; i++) { s = E.draw(s, deck1); assert(s.current.face === 'A', 'one-sided showed B'); }
    const fixed = { ...deck2, fixedOrder: true };
    s = E.reconcile(null, fixed, all);
    for (let i = 0; i < 30; i++) { s = E.draw(s, fixed); assert(s.current.face === 'A', 'fixed order showed B'); }
  });

  test('two-sided decks show both faces', () => {
    const all = ids(60);
    let s = E.reconcile(null, deck2, all), a = 0, b = 0;
    for (let i = 0; i < 60; i++) { s = E.draw(s, deck2); s.current.face === 'A' ? a++ : b++; }
    assert(a > 10 && b > 10, 'faces look lopsided: ' + a + ' / ' + b);
  });

  test('reconcile drops deleted cards and adds new ones', () => {
    let s = E.draw(E.reconcile(null, deck1, ids(8)), deck1);
    s = E.draw(s, deck1);
    const next = [...ids(8).slice(2), 'new1', 'new2'];
    s = E.reconcile(s, deck1, next);
    placesOk(s, next);
  });

  test('reconcile keeps held cards out of the piles', () => {
    const all = ids(8);
    const s = E.reconcile(E.reconcile(null, deck1, all), deck1, all, new Set(['c1', 'c2']));
    placesOk(s, all, ['c1', 'c2']);
  });

  test('a 2-card deck used twice in a spread never repeats in one spread', () => {
    const all = ids(2);
    let s = E.reconcile(null, deck2, all);
    let slots = [null, null];
    for (let round = 0; round < 200; round++) {
      for (let i = 0; i < 2; i++) if (slots[i]) { s = E.discardFromSpread(s, slots[i]); slots[i] = null; }
      for (let i = 0; i < 2; i++) {
        const held = new Set(slots.filter(Boolean).map((x) => x.cardId));
        s = E.reconcile(s, deck2, all, held);
        const r = E.takeForSpread(s, deck2, held);
        s = r.state; slots[i] = r.slot;
      }
      assert(slots[0] && slots[1], 'a slot came up empty');
      assert(slots[0].cardId !== slots[1].cardId, 'same card twice in one spread');
    }
  });

  test('a spread leaves the current card alone until it is the only one left', () => {
    let s = E.draw(E.reconcile(null, deck1, ids(2)), deck1);
    const cur = s.current.cardId;
    const one = E.takeForSpread(s, deck1);
    assert(one.state.current?.cardId === cur && one.slot.cardId !== cur, 'took the current card too early');
    const two = E.takeForSpread(one.state, deck1, new Set([one.slot.cardId]));
    assert(two.slot?.cardId === cur && !two.state.current, 'should fall back to the current card');
  });

  return results;
}
