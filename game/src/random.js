// A tiny seeded RNG (mulberry32) so a world built from one seed always plays the same way:
// the same seed gives the same frame, which is how the screenshot scenes stay honest.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one item from `items` using `rand`, weighted by `weight` when present. */
export function pickWeighted(rand, items, weight) {
  let total = 0;
  for (const item of items) total += weight ? weight(item) : 1;
  let roll = rand() * total;
  for (const item of items) {
    roll -= weight ? weight(item) : 1;
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}
