// A small seeded generator (mulberry32) so a match is reproducible: the
// same seed always plays the same match, which is what makes the staged
// screenshot scenes and the play-tests deterministic. Nothing in the world
// uses Math.random; the renderer may, only for cosmetic sparkle.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number in [min, max) from a seeded generator. */
export function range(random, min, max) {
  return min + random() * (max - min);
}

/** Pick one item from an array with a seeded generator. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}
