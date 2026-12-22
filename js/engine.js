// The draw engine: pure functions, no page and no storage.
// Each function takes a deck state and returns a new one; the caller saves it.
//
// Deck state:
//   deckId
//   drawPile:    [cardId, ...]           index 0 is the top card
//   discardPile: [{ cardId, face }, ...] the last item is the top card
//   current:     { cardId, face } | null the card on the table
//
// Faces are 'A' or 'B'. "Held" cards are cards sitting in a spread (combo);
// they belong to no pile until the spread lets them go.

import { randInt, shuffle, coin } from './random.js';

const clone = (s) => JSON.parse(JSON.stringify(s));

// Which face a freshly drawn card shows.
export function pickFace(deck) {
  if (!deck.twoSided || deck.fixedOrder) return 'A';
  return coin() ? 'A' : 'B';
}

// A brand-new shuffled deck.
export function freshShuffle(deckId, cardIds, held = new Set()) {
  return {
    deckId,
    drawPile: shuffle(cardIds.filter((id) => !held.has(id))),
    discardPile: [],
    current: null,
  };
}

// Make the piles agree with the deck's actual cards.
// Deleted cards are dropped, new cards are slipped into the draw pile at random,
// held cards are taken out, and duplicates are removed.
export function reconcile(state, deck, cardIds, held = new Set()) {
  if (!state) return freshShuffle(deck.id, cardIds, held);
  const s = clone(state);
  s.deckId = deck.id;
  const valid = new Set(cardIds);
  const seen = new Set();
  const keep = (id) => {
    if (!valid.has(id) || held.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  };
  if (s.current && !keep(s.current.cardId)) s.current = null;
  s.drawPile = (s.drawPile || []).filter(keep);
  s.discardPile = (s.discardPile || []).filter((e) => e && keep(e.cardId));
  if (!deck.twoSided) {
    if (s.current) s.current.face = 'A';
    s.discardPile.forEach((e) => (e.face = 'A'));
  }
  for (const id of cardIds) {
    if (seen.has(id) || held.has(id)) continue;
    s.drawPile.splice(randInt(s.drawPile.length + 1), 0, id);
    seen.add(id);
  }
  return s;
}

// Gather every card (draw pile, discard, current) into one shuffled draw pile.
export function reshuffle(state, held = new Set()) {
  const ids = [
    ...(state.current ? [state.current.cardId] : []),
    ...state.drawPile,
    ...state.discardPile.map((e) => e.cardId),
  ].filter((id) => !held.has(id));
  return { deckId: state.deckId, drawPile: shuffle(ids), discardPile: [], current: null };
}

// Swipe left: the current card goes to the discard pile, the top card comes up.
// With an empty draw pile the deck is finished: current becomes null.
export function draw(state, deck) {
  const s = clone(state);
  if (s.current) s.discardPile.push(s.current);
  s.current = null;
  if (s.drawPile.length) {
    const id = s.drawPile.shift();
    s.current = { cardId: id, face: pickFace(deck) };
  }
  return s;
}

// Tap: show the other face. Piles do not change.
export function flip(state) {
  if (!state.current) return state;
  const s = clone(state);
  s.current.face = s.current.face === 'A' ? 'B' : 'A';
  return s;
}

// Swipe down: slip the current card back into the draw pile, then draw.
// It never lands in the top 3, so it doesn't come straight back
// (with 3 or fewer cards left it only avoids the very top).
export function putBack(state, deck) {
  if (!state.current) return state;
  const s = clone(state);
  const id = s.current.cardId;
  s.current = null;
  const n = s.drawPile.length;
  const min = n > 3 ? 3 : n > 0 ? 1 : 0;
  s.drawPile.splice(min + randInt(n - min + 1), 0, id);
  return draw(s, deck);
}

// Back: the current card returns to the top of the draw pile and the
// last discarded card comes back to the table, on the same face.
export function back(state) {
  if (!state.discardPile.length) return state;
  const s = clone(state);
  if (s.current) s.drawPile.unshift(s.current.cardId);
  s.current = s.discardPile.pop();
  return s;
}

// --- Spreads (combos) ---

// Take one card for a spread slot. If the draw pile is empty, quietly
// reshuffle the discard pile into it. Held cards are never touched. The
// deck's own current card is left alone too, unless it is the only card left
// to take. Cards in `avoid` (ones just taken off the table) go to the bottom
// after a reshuffle so they don't come straight back.
export function takeForSpread(state, deck, held = new Set(), avoid = new Set()) {
  const s = clone(state);
  let reshuffled = false;
  if (!s.drawPile.length) {
    const ids = s.discardPile.map((e) => e.cardId).filter((id) => !held.has(id));
    if (ids.length) {
      const mixed = shuffle(ids);
      s.drawPile = [...mixed.filter((id) => !avoid.has(id)), ...mixed.filter((id) => avoid.has(id))];
      s.discardPile = [];
      reshuffled = true;
    } else if (s.current && !held.has(s.current.cardId)) {
      s.drawPile = [s.current.cardId];
      s.current = null;
      reshuffled = true;
    }
  }
  if (!s.drawPile.length) return { state: s, slot: null, reshuffled };
  const id = s.drawPile.shift();
  return { state: s, slot: { deckId: deck.id, cardId: id, face: pickFace(deck) }, reshuffled };
}

// A slot's card leaves the spread and lands on its deck's discard pile.
export function discardFromSpread(state, slot) {
  const s = clone(state);
  s.discardPile.push({ cardId: slot.cardId, face: slot.face });
  return s;
}
