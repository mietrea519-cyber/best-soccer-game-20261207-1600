// Harbor Lights Cup — pitch, teams and tuning.
// One job: every number the rest of the game agrees on, so a balance tweak
// lives in exactly one place.

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stands; goals open on the left and right ends.
export const PITCH = {
  x: 100,
  y: 84,
  width: 1080,
  height: 552,
  line: '#e8f4e4',
  stripeA: '#2f9e4f',
  stripeB: '#2a8f47',
  surround: '#173d24',
};

export const GOAL = {
  mouth: 150, // height of the opening, centred on the pitch middle
  depth: 26, // how far the net sticks out past the goal line
};

export const BALL = {
  radius: 9,
  friction: 0.985, // ground roll kept per 60fps step
  airFriction: 0.992,
  maxSpeed: 980,
  dribbleGap: 16, // ball sits this far ahead of its carrier
  controlRadius: 22, // a player this close to a loose ball takes it
  tackleRadius: 24,
};

export const PLAYER = {
  radius: 15,
  baseSpeed: 235,
  sprintSpeed: 325,
  accel: 2100,
  turnRate: 14,
  passSpeed: 520,
  shootSpeed: 780,
  maxShotHold: 0.9, // seconds of holding Space to fully charge a shot
  staminaMax: 100,
  sprintDrain: 26, // per second while sprinting
  staminaRegen: 11, // per second while not sprinting
  tiredBelow: 30, // under this, speed and shot power sag
};

export const MATCH = {
  halfSeconds: 90, // one real second is half a match minute: 90s = 45:00
  halves: 2,
  goalCelebrationSeconds: 3.5,
  kickoffCountdownSeconds: 2.2,
  halftimeSeconds: 6,
};

// Harbor United (home, attacks right in the first half) vs Ember Rovers.
export const TEAMS = [
  {
    key: 'harbor',
    name: 'Harbor United',
    short: 'HAR',
    kit: '#2fa8e0',
    kitDark: '#1778a8',
    trim: '#ffffff',
    socks: '#0d4a6b',
    attackRight: true,
  },
  {
    key: 'ember',
    name: 'Ember Rovers',
    short: 'EMB',
    kit: '#f2622e',
    kitDark: '#b83d12',
    trim: '#ffe9a8',
    socks: '#5c1d05',
    attackRight: false,
  },
];

// Where each shirt lines up for kickoff, as fractions of the pitch.
// [x, y] with x measured from the team's own goal line towards the
// opponent's, so the same table serves both halves.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.24 },
  { role: 'DF', x: 0.26, y: 0.76 },
  { role: 'MF', x: 0.48, y: 0.32 },
  { role: 'MF', x: 0.48, y: 0.68 },
  { role: 'FW', x: 0.66, y: 0.5 },
];

export const TEAM_SIZE = FORMATION.length;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// A small deterministic generator so screenshot poses never depend on
// Math.random: the same seed always draws the same crowd and confetti.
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
