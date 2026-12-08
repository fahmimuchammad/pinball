// Seeded random numbers. One job: deterministic randomness for the game.
// Every roll the game makes comes through here so a fixed seed replays the
// same game — the screenshot autopilot and the live game share this.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    // A float in [0, 1).
    next() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    },
    // A float in [min, max).
    range(min, max) {
      return min + this.next() * (max - min);
    },
    // An integer in [min, max] inclusive.
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
    // True with probability p.
    chance(p) {
      return this.next() < p;
    },
  };
}
