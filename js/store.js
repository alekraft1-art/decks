// App-level data operations, built on db.js (storage) and engine.js (draw logic).
// Screens call these instead of editing records by hand.

import * as db from './db.js';
import * as E from './engine.js';

const { data } = db;
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0);
const nextOrder = (list) => list.reduce((m, x) => Math.max(m, x.order ?? 0), 0) + 1;

// --- Lookups ---

export const folders = () => [...data.folders.values()].sort(byOrder);
export const decks = () => [...data.decks.values()].sort(byOrder);
export const combos = () => [...data.combos.values()].sort(byOrder);
export const decksIn = (folderId) => decks().filter((d) => (d.folderId || null) === (folderId || null));
export const cardsOf = (deckId) => [...data.cards.values()].filter((c) => c.deckId === deckId).sort(byOrder);

// Cards of this deck that sit in any spread right now.
export function heldFor(deckId) {
  const held = new Set();
  for (const cs of data.comboState.values())
    for (const slot of cs.slots) if (slot && slot.deckId === deckId) held.add(slot.cardId);
  return held;
}

// --- Folders ---

export function createFolder(name) {
  const f = { id: db.newId(), name, order: nextOrder(folders()) };
  db.put('folders', f);
  return f;
}

export function renameFolder(id, name) {
  const f = data.folders.get(id);
  if (f) db.put('folders', { ...f, name });
}

// mode: 'move' sends its decks to the home screen, 'delete' deletes them too.
export async function deleteFolder(id, mode) {
  for (const d of decksIn(id)) {
    if (mode === 'delete') await deleteDeck(d.id);
    else db.put('decks', { ...d, folderId: null });
  }
  await db.del('folders', id);
}

// --- Decks ---

export function createDeck(fields) {
  const d = {
    id: db.newId(), name: 'New deck', folderId: null, twoSided: false, fixedOrder: false,
    color: 'green', emblem: 'star', order: nextOrder(decks()), ...fields,
  };
  db.put('decks', d);
  return d;
}

export function updateDeck(id, changes) {
  const d = data.decks.get(id);
  if (d) db.put('decks', { ...d, ...changes });
}

export async function deleteDeck(id) {
  for (const c of cardsOf(id)) await deleteCard(c.id, { keepState: true });
  // Take the deck out of every spread that uses it.
  // Cards from the other decks stay where they are on the table.
  for (const combo of combos()) {
    if (!combo.deckIds.includes(id)) continue;
    if (data.comboState.has(combo.id)) {
      const cs = getComboState(combo); // one slot per deck, in the same order
      db.put('comboState', { ...cs, slots: cs.slots.filter((_, i) => combo.deckIds[i] !== id) });
    }
    db.put('combos', { ...combo, deckIds: combo.deckIds.filter((x) => x !== id) });
  }
  await db.del('deckState', id);
  await db.del('decks', id);
}

// --- Cards ---

// Throws if the card couldn't be saved.
export async function saveCard(card) {
  if (!card.id) {
    card.id = db.newId();
    card.order = nextOrder(cardsOf(card.deckId));
  }
  await db.putAll('cards', [card]);
  return card;
}

// All of the cards are saved, or none are (and it throws).
export async function addCards(deckId, faces) {
  let order = nextOrder(cardsOf(deckId));
  await db.putAll('cards', faces.map(([faceA, faceB]) => (
    { id: db.newId(), deckId, order: order++, faceA, faceB: faceB || null })));
}

export async function deleteCard(id, { keepState = false } = {}) {
  const c = data.cards.get(id);
  if (!c) return;
  await db.deleteImage(c.faceA?.imageId);
  await db.deleteImage(c.faceB?.imageId);
  await db.del('cards', id);
  if (!keepState) {
    // Drop it from any spread showing it.
    for (const cs of data.comboState.values()) {
      if (cs.slots.some((s) => s && s.cardId === id)) {
        db.put('comboState', { ...cs, slots: cs.slots.map((s) => (s && s.cardId === id ? null : s)) });
      }
    }
  }
}

// --- Deck state (draw piles) ---

// The deck's piles, repaired against its current cards. Saved if repair changed anything.
export function getDeckState(deck) {
  const raw = data.deckState.get(deck.id) || null;
  const s = E.reconcile(raw, deck, cardsOf(deck.id).map((c) => c.id), heldFor(deck.id));
  if (JSON.stringify(s) !== JSON.stringify(raw)) db.put('deckState', s);
  return s;
}

export const saveDeckState = (s) => db.put('deckState', s);

// --- Combos (spreads) ---

export function saveCombo(combo) {
  const isNew = !combo.id;
  if (isNew) {
    combo.id = db.newId();
    combo.order = nextOrder(combos());
  } else {
    const old = data.combos.get(combo.id);
    // Changing the decks clears the spread on the table.
    if (old && old.deckIds.join() !== combo.deckIds.join()) releaseSpread(combo.id);
  }
  db.put('combos', combo);
  return combo;
}

export function deleteCombo(id) {
  releaseSpread(id);
  db.del('combos', id);
}

// Every card on this spread goes to its deck's discard pile.
function releaseSpread(comboId) {
  const cs = data.comboState.get(comboId);
  if (!cs) return;
  cs.slots.forEach((slot, i) => { if (slot) releaseSlot(cs, i); });
  db.del('comboState', comboId);
}

// One slot's card goes to its deck's discard pile and the slot empties.
// Order matters: discard first (while the card is still held), then free the slot,
// so the deck never sees the card as missing.
function releaseSlot(cs, i) {
  const slot = cs.slots[i];
  const deck = data.decks.get(slot.deckId);
  if (deck && data.cards.has(slot.cardId)) {
    saveDeckState(E.discardFromSpread(getDeckState(deck), slot));
  }
  cs.slots[i] = null;
  db.put('comboState', cs);
}

// Take this deck's cards out of every spread and onto its discard pile.
export function recallFromSpreads(deckId) {
  for (const cs of [...data.comboState.values()])
    cs.slots.forEach((slot, i) => { if (slot?.deckId === deckId) releaseSlot(cs, i); });
}

// The spread for this combo, repaired so it lines up with the combo's decks.
export function getComboState(combo) {
  let cs = data.comboState.get(combo.id);
  let changed = false;
  if (!cs || cs.slots.length !== combo.deckIds.length || cs.slots.some((s, i) => s && s.deckId !== combo.deckIds[i])) {
    if (cs) releaseSpread(combo.id);
    cs = { comboId: combo.id, slots: combo.deckIds.map(() => null) };
    changed = true;
  }
  cs = { ...cs, slots: cs.slots.map((s) => {
    if (s && data.cards.get(s.cardId)?.deckId === s.deckId) return s;
    if (s) changed = true;
    return null;
  }) };
  if (changed) db.put('comboState', cs);
  return cs;
}

// Take a card for slot i. Returns whether the deck quietly reshuffled.
function fillSlot(combo, cs, i, avoid) {
  const deck = data.decks.get(combo.deckIds[i]);
  if (!deck) return false;
  const held = heldFor(deck.id);
  const r = E.takeForSpread(getDeckState(deck), deck, held, avoid);
  saveDeckState(r.state);
  cs.slots[i] = r.slot;
  db.put('comboState', cs);
  return r.reshuffled;
}

// Deal a whole new spread. Returns { cs, reshuffled: Set of slot indexes }.
export function drawSpread(combo) {
  const cs = getComboState(combo);
  const avoid = new Set(cs.slots.filter(Boolean).map((s) => s.cardId));
  cs.slots.forEach((slot, i) => { if (slot) releaseSlot(cs, i); });
  const reshuffled = new Set();
  combo.deckIds.forEach((_, i) => { if (fillSlot(combo, cs, i, avoid)) reshuffled.add(i); });
  return { cs, reshuffled };
}

// Swap one card of the spread for a new one.
export function redrawSlot(combo, i) {
  const cs = getComboState(combo);
  const avoid = new Set(cs.slots[i] ? [cs.slots[i].cardId] : []);
  if (cs.slots[i]) releaseSlot(cs, i);
  const reshuffled = fillSlot(combo, cs, i, avoid);
  return { cs, reshuffled };
}

export function flipSlot(combo, i) {
  const cs = getComboState(combo);
  const s = cs.slots[i];
  if (!s) return cs;
  cs.slots[i] = { ...s, face: s.face === 'A' ? 'B' : 'A' };
  db.put('comboState', cs);
  return cs;
}
