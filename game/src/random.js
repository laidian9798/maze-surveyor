// A tiny seeded generator (mulberry32) so a seed always draws the same
// building: ?seed=1 is the same sheet on every visit, which is what makes
// the staged screenshots reproducible.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n). */
export function randInt(next, n) {
  return Math.floor(next() * n);
}

/** Fisher-Yates shuffle driven by the seeded generator. */
export function shuffle(next, list) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randInt(next, i + 1);
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}
