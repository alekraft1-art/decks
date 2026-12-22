// Startup and routing. Each route draws a fresh screen into #app.

import * as db from './db.js';
import { nav, toast } from './ui.js';
import * as home from './screens/home.js';
import * as folder from './screens/folder.js';
import * as table from './screens/table.js';
import * as comboTable from './screens/combo-table.js';
import * as deckEditor from './screens/deck-editor.js';
import * as cardEditor from './screens/card-editor.js';
import * as pasteList from './screens/paste-list.js';
import * as comboEditor from './screens/combo-editor.js';
import * as settings from './screens/settings.js';

const app = document.getElementById('app');
let cleanup = null;

// Route names look like: home, folder-<id>, deck-<id>, combo-<id>,
// newdeck, newdeck-<folderId>, editdeck-<id>, card-<deckId>-<cardId|new>,
// paste-<deckId>, newcombo, editcombo-<id>, settings.
function draw(route) {
  const [name, a, b] = route.split('-');
  cleanup?.();
  cleanup = null;
  const screen = document.createElement('div');
  screen.className = 'screen screen-' + name;
  app.replaceChildren(screen);
  window.scrollTo(0, 0);
  let r;
  switch (name) {
    case 'folder': r = folder.render(screen, a); break;
    case 'deck': r = table.render(screen, a); break;
    case 'combo': r = comboTable.render(screen, a); break;
    case 'newdeck': r = deckEditor.render(screen, 'new', a); break;
    case 'editdeck': r = deckEditor.render(screen, 'edit', a); break;
    case 'card': r = cardEditor.render(screen, a, b); break;
    case 'paste': r = pasteList.render(screen, a); break;
    case 'newcombo': r = comboEditor.render(screen, null); break;
    case 'editcombo': r = comboEditor.render(screen, a); break;
    case 'settings': r = settings.render(screen); break;
    default: r = home.render(screen);
  }
  if (typeof r === 'function') cleanup = r;
}

const current = () => location.hash.slice(1) || 'home';

function onRoute() {
  const route = current();
  nav.track(route);
  draw(route);
}

// The back arrow in every top bar.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-back]');
  if (b) nav.back(b.dataset.back);
});

window.addEventListener('app:rerender', () => draw(current()));
window.addEventListener('app:savefailed', () => toast("Couldn't save. Your phone may be full."));

async function start() {
  await db.init();
  window.addEventListener('hashchange', onRoute);
  onRoute();
  // Offline support when installed from a real web address. Sandboxed previews
  // don't allow service workers, so failure here is expected and harmless.
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

start();
