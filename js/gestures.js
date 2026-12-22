// Turns touches on a card into three gestures: tap, swipe left, swipe down.
// While dragging, the card follows the finger. A short or slow drag springs back.
//
// Callbacks get the element and decide what happens next (usually an animation
// that carries the card off from where the finger left it).

const DIST = 60;      // px of travel that always counts as a swipe
const FLICK = 0.45;   // px per ms: a fast flick counts with less travel

export function attachGestures(el, { onTap, onLeft, onDown } = {}) {
  let g = null;

  const reset = () => {
    el.style.transition = 'transform .25s ease';
    el.style.transform = '';
    g = null;
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || el.dataset.busy) return;
    g = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, dx: 0, dy: 0, axis: null };
    try { el.setPointerCapture(e.pointerId); } catch { /* fine */ }
    el.style.transition = 'none';
  });

  el.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    g.dx = e.clientX - g.x;
    g.dy = e.clientY - g.y;
    if (!g.axis && Math.hypot(g.dx, g.dy) > 8) g.axis = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y';
    if (!g.axis) return;
    // Left and down move freely; the other directions resist.
    const tx = g.axis === 'x' ? (g.dx < 0 ? g.dx : g.dx * 0.2) : 0;
    // Without a down gesture (spreads), up and down belong to page scrolling.
    const ty = g.axis === 'y' && onDown ? (g.dy > 0 ? g.dy : g.dy * 0.2) : 0;
    el.style.transform = `translate(${tx}px, ${ty}px) rotate(${tx / 22}deg)`;
  });

  el.addEventListener('pointerup', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const { dx, dy, axis } = g;
    const ms = Math.max(1, performance.now() - g.t);
    const dist = Math.hypot(dx, dy);
    const fast = dist / ms > FLICK;
    if (!axis && dist < 8 && ms < 500) { g = null; el.style.transform = ''; onTap?.(e); return; }
    if (axis === 'x' && onLeft && (dx < -DIST || (dx < -25 && fast))) { g = null; onLeft(dx, dy); return; }
    if (axis === 'y' && onDown && (dy > DIST || (dy > 25 && fast))) { g = null; onDown(dx, dy); return; }
    reset();
  });

  // The browser took over (for example, to scroll long card text).
  el.addEventListener('pointercancel', () => { if (g) reset(); });
}
