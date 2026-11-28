// Turkey Trot — shared constants. One place for every number the game tunes by.
export const W = 1280;
export const H = 720;
export const GROUND_Y = 600; // feet line, in canvas pixels

export const GRAVITY = 2400; // px/s^2
export const JUMP_V = 860; // px/s, full press
export const JUMP_CUT = 0.45; // early release keeps this much upward speed
export const MOVE_SPEED = 430; // px/s, A/D shuffle
export const TURKEY_MIN_X = 120;
export const TURKEY_MAX_X = 470;
export const TURKEY_HOME_X = 230;

export const BASE_SPEED = 380; // world scroll px/s at 0 m
export const SPEED_PER_M = 0.55; // extra px/s per metre run
export const MAX_SPEED = 760;

export const GOAL_M = 1000; // metres to freedom
export const STAGE_MARKS = [0, 300, 650]; // farmyard, barn, kitchen start (m)

// Farmer gap: 0 = caught, 100 = far behind. Start 55.
export const GAP_START = 55;
export const GAP_STUMBLE = -20;
export const GAP_HIDE = 15;
export const GAP_REGEN = 2.0; // per second after 4 clean seconds
export const GAP_MAX = 80;

export const CORN_SCORE = 10;
export const GOLD_SCORE = 50;
export const STAGE_BONUS = 250;

// Combo: corn in a row without a stumble multiplies the points, up to x5.
export const COMBO_MAX = 5;
export const COMBO_STEP = 1; // +1 combo per corn, +2 per gold corn
// Spicy dash: a chili pepper gives a 3 s speed burst and the farmer falls back.
export const DASH_TIME = 3.0;
export const DASH_GAP = 25;
export const DASH_SPEED = 1.35;
export const PEPPER_SCORE = 25;

// Lucky Acorn: a golden acorn shows up on the track now and then; grab it
// for a 5 s ACORN RUSH with double points. Spawns are driven by distance,
// so the same seed plays the same acorns.
export const ACORN_FIRST_M = 150; // first acorn appears at this distance
export const ACORN_EVERY_M = 180; // metres between acorns after the first
export const ACORN_SCORE = 25; // points for grabbing the acorn itself
export const RUSH_TIME = 5.0; // seconds of double points per acorn
export const RUSH_MULT = 2; // score multiplier during a rush
export const ACORN_CONFETTI = 26; // confetti pieces on a rush start

// Zone weather — purely visual, tuned per stage, never touches gameplay.
export const RAIN_DROPS = 90; // rain streaks across the farmyard sky
export const RAIN_SLANT = 0.22; // sideways lean of each streak, px per px fallen
export const MOTE_COUNT = 26; // dust motes drifting in the barn moonlight
export const STEAM_PUFFS = 14; // steam puffs over the kitchen pie table
export const STEAM_RATE = 0.9; // rise cycles a puff completes per 100 m run

// Autumn palette — the whole game is drawn from these.
export const PAL = {
  skyTop: '#f7b267',
  skyMid: '#f4845f',
  skyLow: '#f7d9a0',
  hillFar: '#c98f4e',
  hillNear: '#a9713a',
  ground: '#8a5a2b',
  groundTop: '#b07a3e',
  wood: '#7a4a22',
  woodDark: '#5d3617',
  barnRed: '#a83c2a',
  barnDark: '#7e2a1d',
  tile: '#e8dcc8',
  tileLine: '#cbbfa5',
  oven: '#3f3a35',
  ovenHot: '#e8590c',
  hay: '#e3b505',
  hayDark: '#b98d04',
  turkeyBody: '#8d5a2b',
  turkeyDark: '#6b4220',
  turkeyHead: '#d97b4f',
  feather: '#b5533c',
  farmerShirt: '#4a6fa5',
  farmerPants: '#3a4a6b',
  farmerSkin: '#e8b88a',
  farmerHat: '#6b4a2b',
  ui: '#2b1d12',
  cream: '#fff6e0',
};

export const STAGES = [
  { name: 'FARMYARD', sub: 'the farmyard — mind the fences', sky: 0 },
  { name: 'BARN', sub: 'through the barn — watch the beams', sky: 1 },
  { name: 'KITCHEN', sub: 'the kitchen — dodge the knives!', sky: 2 },
];
