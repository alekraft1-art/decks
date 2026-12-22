// Unbiased random helpers built on the browser's strong random numbers.
// Nothing here touches the page or storage, so it is easy to test.

// A whole number from 0 to n - 1, with no modulo bias.
export function randInt(n) {
  if (n <= 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % n); // reject values past the last full block of n
  const buf = new Uint32Array(1);
  let x;
  do {
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return x % n;
}

// Fisher–Yates shuffle. Returns a new array; the input is left alone.
export function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const coin = () => randInt(2) === 0;
