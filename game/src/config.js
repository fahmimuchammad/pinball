// Midnight Midway — table tuning, colours and dimensions.
// One job: every magic number the rest of the game shares lives here.

export const VIEW = {
  width: 900,
  height: 1200,
};

export const HUD = {
  height: 96,
  scoreY: 62,
};

export const PHYSICS = {
  gravity: 1500, // px per second squared, downward
  ballRadius: 11,
  ballRestitution: 0.42, // bounce off walls and bumpers
  bumperKick: 380, // extra speed a pop bumper adds on a hit
  slingKick: 520, // extra speed a slingshot adds on a hit
  flipperUpSpeed: 32, // radians per second while a flipper swings up
  flipperDownSpeed: 14, // radians per second while it falls back
  flipperLength: 128,
  flipperRadius: 11,
  flipperRestLeft: 0.44, // radians, left flipper at rest (tip down-right)
  flipperUpLeft: -0.44, // radians, left flipper flipped (tip up-right)
  flipperRestRight: Math.PI - 0.44,
  flipperUpRight: Math.PI + 0.44,
  maxBallSpeed: 2400,
  step: 1 / 120, // fixed physics timestep, seconds
  plungerMaxSpeed: 2100, // launch speed at full charge
  ballSaveSeconds: 8, // drain inside this window after a launch is saved
  ballsPerGame: 3,
};

export const COLOURS = {
  felt: '#0b0b1e',
  feltEdge: '#171736',
  wall: '#3b2d6e',
  wallGlow: '#7c5cff',
  rail: '#2a1e52',
  pink: '#ff2d95',
  cyan: '#22d3ee',
  amber: '#ffb020',
  lime: '#a3e635',
  violet: '#a78bfa',
  white: '#f8fafc',
  dimWhite: '#94a3b8',
  score: '#ffe45e',
  red: '#ef4444',
};

export const SCORE = {
  bumper: 100,
  sling: 100,
  rollover: 250,
  rolloverSet: 1000,
  dropTarget: 150,
  dropSet: 1500,
  ramp: 500,
  rampLit: 1000,
  combo: 500,
  maxMultiplier: 5,
};

// How long a lit element stays bright after a hit, in seconds.
export const FLASH = {
  bumper: 0.35,
  sling: 0.3,
  rollover: 9999, // rollovers stay lit until the set is cleared
  ramp: 1.2,
};
