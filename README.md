# Decks

A personal card-drawing web app for iPhone. Build decks, tap or swipe to draw a random card.
Plain HTML, CSS and JavaScript: no build step, no server, no accounts.

## Put it on your iPhone (GitHub Pages, free)

1. Create a GitHub account if you don't have one, then a new **public** repository (for example `decks`).
2. Upload everything in this folder to the repository (Add file → Upload files), keeping the folder structure.
3. In the repository, open **Settings → Pages**. Under "Build and deployment", choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
4. After a minute, the site is live at `https://<your-username>.github.io/decks/`.
5. On your iPhone, open that address **in Safari**, tap **Share → Add to Home Screen**.
6. Always open the app from the home-screen icon. Its saved decks are separate from the Safari tab's.

Netlify Drop (drag the folder onto app.netlify.com/drop) or Cloudflare Pages work too.

## Updating the app

After changing any file, open `sw.js` and bump the cache name (for example `decks-v3` → `decks-v4`).
That tells installed copies to fetch the new files. Close and reopen the app once or twice to pick it up.

## Backups

Your decks live only on your phone. Use **Settings → Export backup** now and then, and save the file to Files or iCloud Drive.
**Import backup** replaces everything in the app with the file's contents.

## Where things are

- `js/engine.js` holds the draw logic (pure functions); `js/random.js` holds the fair shuffle.
- `js/db.js` handles storage (IndexedDB) and photo resizing; `js/store.js` is the layer the screens use.
- `js/cards.js` renders card backs, faces and the flip; `js/gestures.js` handles tap and swipes.
- `js/screens/` has one file per screen. `css/` has the styles.
- `tests/engine.test.html` runs the tests in a browser (serve the folder, then open it). `node tests/run-node.mjs` runs them in Node.

## Differences from the design doc

- Routes are `#deck-<id>` instead of `#/deck/<id>`, so they also work in embedded previews.
- A backup is a single `.json` file (photos included) instead of a `.zip`, so no zip library is needed.
- Discard pile entries remember which face was showing, so Back restores the card exactly as it was.
- With three or fewer cards left, Put back avoids the very top, so the same card doesn't come straight back.
- Reduced motion skips the animations instead of using fades.
- A spread takes a deck's current card only when that deck has nothing else left to draw.
- Reordering tiles on the home screen isn't in this first version.
