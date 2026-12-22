// The card component: a deck's back, card faces, and the 3D turn between them.
//
// A card has two physical sides (s1, s2) inside a rotating wrapper. To show
// something new, we put it on the side facing away and turn the card over.
// That way the same mechanics cover back -> face and face -> face.

import * as db from './db.js';
import { colorHex, emblemSVG } from './emblems.js';
import { wait } from './ui.js';

// The deck's card back: its color, a woven pattern, a framed medallion and its emblem.
export function backHTML(deck) {
  return `<div class="back" style="--deck:${colorHex(deck.color)}">
    <div class="medallion">${emblemSVG(deck.emblem)}</div>
  </div>`;
}

// Does this face have anything on it?
export const hasFace = (face) => !!(face?.text?.trim() || face?.imageId);

// The face to display. Side B only shows if the deck is two-sided and the card has one.
export function shownFace(deck, card, face) {
  return face === 'B' && deck.twoSided && hasFace(card.faceB) ? card.faceB : card.faceA;
}

// A face element: an optional framed photo and text. The photo loads in after.
export function faceEl(face, { mini = false } = {}) {
  const el = document.createElement('div');
  const hasImg = !!face?.imageId;
  const hasText = !!face?.text?.trim();
  el.className = 'face' + (hasImg && !hasText ? ' photo-only' : '') + (!hasImg ? ' text-only' : '');
  if (hasImg) {
    const ph = document.createElement('div');
    ph.className = 'photo';
    const img = document.createElement('img');
    img.alt = '';
    ph.append(img);
    el.append(ph);
    db.getImageUrl(face.imageId).then((url) => { if (url) img.src = url; });
  }
  if (hasText || !hasImg) {
    const tx = document.createElement('div');
    tx.className = 'text';
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = hasText ? face.text.trim() : '';
    tx.append(t);
    el.append(tx);
  }
  if (!mini) el.insertAdjacentHTML('beforeend', '<span class="orn top"></span><span class="orn bottom"></span>');
  return el;
}

// A plain message on a face, such as "No cards left".
export function noticeFaceEl(text) {
  return faceEl({ text });
}

// Size text to fit its box: large for a short phrase, smaller for a few sentences.
// Past a readable minimum, the text scrolls instead of shrinking further.
export function fitText(root) {
  root.querySelectorAll('.text').forEach((box) => {
    const t = box.querySelector('.t');
    if (!t || !box.clientWidth) return;
    box.classList.remove('scroll');
    const len = t.textContent.length;
    const scale = box.clientWidth / 260;
    let size = Math.round((len < 25 ? 34 : len < 60 ? 28 : len < 120 ? 23 : len < 220 ? 20 : 18) * Math.min(Math.max(scale, 0.75), 1.5));
    const min = Math.max(14, Math.round(15 * Math.min(scale, 1)));
    t.style.fontSize = size + 'px';
    while (size > min && box.scrollHeight > box.clientHeight + 1) {
      size -= 1;
      t.style.fontSize = size + 'px';
    }
    if (box.scrollHeight > box.clientHeight + 1) box.classList.add('scroll');
  });
}

// Refit every card on screen once the card fonts have loaded.
export function refitWhenFontsReady(root) {
  if (document.fonts?.ready) document.fonts.ready.then(() => fitText(root));
}

export function createCard(deck, { shape = 'portrait' } = {}) {
  const el = document.createElement('div');
  el.className = 'card ' + shape;
  el.innerHTML = '<div class="card-inner"><div class="side s1"></div><div class="side s2"></div></div>';
  const inner = el.firstElementChild;
  const [s1, s2] = inner.children;
  let rot = 0;
  let showingBack = true;
  let turnTimer = null;
  s1.innerHTML = backHTML(deck);
  s2.style.visibility = 'hidden';

  const facing = () => ((Math.round(rot / 180) % 2 === 0) ? s1 : s2);
  const away = () => (facing() === s1 ? s2 : s1);

  // Safari can let parts of the far side (like the deck's medallion) show
  // through the near side, even with backface-visibility: hidden. So the far
  // side is also hidden outright, and swapped at the halfway point of a turn.
  function showOnly(side) {
    clearTimeout(turnTimer);
    side.style.visibility = 'visible';
    (side === s1 ? s2 : s1).style.visibility = 'hidden';
  }

  // Put content on the far side and turn the card over.
  async function turnTo(content, isBack = false) {
    const from = facing();
    const to = away();
    to.replaceChildren(content);
    to.style.visibility = 'hidden'; // still laid out, so the text can be sized
    fitText(to);
    rot += 180;
    inner.style.transform = `rotateY(${rot}deg)`;
    showingBack = isBack;
    clearTimeout(turnTimer);
    // Edge-on at the halfway point: swap which side is shown.
    turnTimer = setTimeout(() => {
      to.style.visibility = 'visible';
      from.style.visibility = 'hidden';
    }, 260);
    await wait(520);
    showOnly(to);
  }

  // Show content immediately, no turn.
  function setNow(content, isBack = false) {
    const side = facing();
    side.replaceChildren(content);
    showOnly(side);
    showingBack = isBack;
    requestAnimationFrame(() => fitText(side));
  }

  function backEl() {
    const d = document.createElement('div');
    d.innerHTML = backHTML(deck);
    return d.firstElementChild;
  }

  return {
    el,
    turnTo,
    setNow,
    get showingBack() { return showingBack; },
    showBackNow: () => setNow(backEl(), true),
    turnToBack: () => turnTo(backEl(), true),
    // Deal a face: turn from the back, or via the back if a face is showing.
    async deal(content) {
      if (!showingBack) await turnTo(backEl(), true);
      await turnTo(content);
    },
    wobble() {
      el.classList.remove('wobble');
      void el.offsetWidth;
      el.classList.add('wobble');
    },
    refit: () => fitText(el),
  };
}
