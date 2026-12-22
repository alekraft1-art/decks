// Small shared UI helpers: escaping, navigation, the top bar, dialogs, toasts.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 60) : ms));

// Ask the app to draw the current screen again.
export const rerender = () => window.dispatchEvent(new Event('app:rerender'));

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// --- Navigation ---
// Routes are plain hash names, such as #home, #deck-<id>, #card-<deckId>-<cardId>.
// We keep our own history stack so Back can use the browser's back when possible.

const stack = [];
let replacing = false;

export const nav = {
  go(route) { location.hash = route; },
  replace(route) {
    if ((location.hash.slice(1) || 'home') === route) return rerender();
    replacing = true;
    location.replace('#' + route);
  },
  // Go up to the parent screen: the browser's back when that's where we came
  // from, otherwise straight to the parent.
  back(parent = 'home') {
    if (stack.length > 1 && stack[stack.length - 2] === parent) history.back();
    else nav.replace(parent);
  },
  // Called by the router on every route change.
  track(route) {
    if (replacing) { stack[stack.length - 1] = route; replacing = false; return; }
    if (stack.length > 1 && stack[stack.length - 2] === route) stack.pop();
    else if (stack[stack.length - 1] !== route) stack.push(route);
  },
};

// The top bar. `back` is the parent route for the back arrow.
export function topbar({ title, back, right = '' }) {
  return `<header class="bar">
    ${back ? `<button class="bar-btn bar-back" data-back="${esc(back)}" aria-label="Back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : '<span class="bar-spacer"></span>'}
    <h1>${esc(title)}</h1>
    <div class="bar-right">${right}</div>
  </header>`;
}

// --- Dialogs ---
// dialog({ title, message, input, buttons: [{ label, value, kind }] })
// Resolves with { value, text }. Tapping outside or Cancel resolves value null.

export function dialog({ title = '', message = '', input = null, buttons = [{ label: 'OK', value: true, kind: 'primary' }], sheet = false }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'overlay' + (sheet ? ' as-sheet' : '');
    wrap.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">
      ${title ? `<h2>${esc(title)}</h2>` : ''}
      ${message ? `<p>${esc(message)}</p>` : ''}
      ${input ? `<input class="field" id="dialog-input" type="text" maxlength="80" value="${esc(input.value || '')}" placeholder="${esc(input.placeholder || '')}">` : ''}
      <div class="dialog-buttons ${buttons.length > 2 || sheet ? 'stacked' : ''}">
        ${buttons.map((b, i) => `<button class="btn ${b.kind || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}
      </div>
    </div>`;
    const field = wrap.querySelector('input');
    const done = (value) => {
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 160);
      resolve({ value, text: field ? field.value.trim() : '' });
    };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return done(null);
      const b = e.target.closest('[data-i]');
      if (b) done(buttons[Number(b.dataset.i)].value);
    });
    field?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); const p = buttons.find((b) => b.kind === 'primary'); done(p ? p.value : true); }
    });
    document.body.append(wrap);
    if (field) setTimeout(() => { field.focus(); field.select(); }, 50);
  });
}

export async function confirmDialog(title, message, okLabel = 'OK', danger = false) {
  const r = await dialog({ title, message, buttons: [
    { label: 'Cancel', value: false },
    { label: okLabel, value: true, kind: danger ? 'danger' : 'primary' },
  ] });
  return r.value === true;
}

export async function promptDialog(title, value = '', placeholder = '', okLabel = 'Save') {
  const r = await dialog({ title, input: { value, placeholder }, buttons: [
    { label: 'Cancel', value: false },
    { label: okLabel, value: true, kind: 'primary' },
  ] });
  return r.value === true && r.text ? r.text : null;
}

export function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.classList.add('gone'), 2200);
  setTimeout(() => t.remove(), 2600);
}
