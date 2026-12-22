// Tiles for the home and folder screens.

import * as store from '../store.js';
import * as db from '../db.js';
import { backHTML } from '../cards.js';
import { esc, plural } from '../ui.js';

export function deckTile(deck) {
  const n = store.cardsOf(deck.id).length;
  return `<a class="tile" href="#deck-${deck.id}">
    <div class="tile-art"><div class="fan one"><div class="mini cq">${backHTML(deck)}</div></div></div>
    <div class="tile-name">${esc(deck.name)}</div>
    <div class="tile-sub">${plural(n, 'card')}${deck.twoSided ? ' · two-sided' : ''}</div>
  </a>`;
}

// Up to three card backs fanned out.
function fan(decks) {
  if (!decks.length) return '<div class="fan empty"><div class="mini outline"></div></div>';
  const list = decks.slice(0, 3);
  return `<div class="fan n${list.length}">${list.map((d, i) => `<div class="mini cq" style="--i:${i}">${backHTML(d)}</div>`).join('')}</div>`;
}

export function folderTile(folder) {
  const decks = store.decksIn(folder.id);
  return `<a class="tile" href="#folder-${folder.id}">
    <div class="tile-art folder-art">${fan(decks)}</div>
    <div class="tile-name">${esc(folder.name)}</div>
    <div class="tile-sub">Folder · ${plural(decks.length, 'deck')}</div>
  </a>`;
}

export function comboTile(combo) {
  const decks = combo.deckIds.map((id) => db.data.decks.get(id)).filter(Boolean);
  return `<a class="tile" href="#combo-${combo.id}">
    <div class="tile-art">${fan(decks)}</div>
    <div class="tile-name">${esc(combo.name)}</div>
    <div class="tile-sub">Spread · ${plural(combo.deckIds.length, 'card')}</div>
  </a>`;
}
