// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
// Ember Duel: KORA (crimson ember brawler) vs VEXA (teal storm striker) on the Lantern Bridge.

export const FIELD = { width: 1280, height: 720, groundY: 612 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds on the round clock; a round ends by KO or when this hits zero. */
export const ROUND_TIME = 60;
/** Rounds to win the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 80,
  height: 190,
  walkSpeed: 260,
  jumpSpeed: 880,
  gravity: 2400,
  maxHealth: 100,
  maxMeter: 100,
  meterOnHit: 14,
  meterOnBlock: 6,
  meterOnDeal: 8,
  specialCost: 50,
  blockChip: 1,
  pushback: 150,
  hitStop: 0.07,
  blockStop: 0.04,
};

/**
 * The move list. Each move: damage, reach (px from the fighter's front edge), startup,
 * active and recovery frames, knockback, and how many frames the attacker freezes on hit.
 * Jab is quick and short; heavy is slow, long and hard; the special throws a bolt that
 * crosses the whole stage but costs half a meter bar.
 */
export const MOVES = {
  jab:   { damage: 7,  reach: 78,  startup: 4,  active: 3,  recovery: 9,  knockback: 90,  hitStop: 0.05 },
  heavy: { damage: 15, reach: 118, startup: 11, active: 4,  recovery: 17, knockback: 260, hitStop: 0.09 },
  air:   { damage: 9,  reach: 84,  startup: 3,  active: 5,  recovery: 6,  knockback: 140, hitStop: 0.05 },
  // The special's pose: it throws no fist, it throws a bolt. Damage 0 and reach 0 mean
  // its attack box never lands; the world spawns the projectile on the 'special' event.
  special: { damage: 0, reach: 0, startup: 5, active: 2, recovery: 16, knockback: 0, hitStop: 0 },
};

export const PROJECTILE = {
  speed: 620,
  width: 34,
  height: 22,
  damage: 11,
  knockback: 200,
  life: 2.2,
};

export const PALETTE = {
  backdrop: '#0d0a18',
  skyTop: '#1a1233',
  skyMid: '#3b2350',
  skyLow: '#7a3b4d',
  moon: '#ffe9b8',
  moonGlow: '#ffdf9e',
  mountainFar: '#241a3d',
  mountainNear: '#1a1230',
  bridgeDark: '#2b1d33',
  bridgePlank: '#4a2f3d',
  bridgePlankEdge: '#6b4256',
  rope: '#8a6a4a',
  lanternGlow: '#ffb347',
  lanternRed: '#e2483d',
  lanternGold: '#f2a33c',
  kora: '#e2483d',
  koraDark: '#8f1f1a',
  koraLight: '#ff8a5c',
  koraAccent: '#ffd23c',
  vexa: '#2ec4b6',
  vexaDark: '#0f6f66',
  vexaLight: '#7fe7dc',
  vexaAccent: '#b8f1ff',
  healthFull: '#7ee081',
  healthLow: '#e2483d',
  healthBack: '#2a2138',
  meter: '#ffd23c',
  meterBack: '#2a2138',
  spark: '#ffd23c',
  sparkHot: '#ff8a5c',
  text: '#f5efe4',
  muted: '#b9a8c9',
  panel: '#1c1428',
  panelEdge: '#6b4256',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match wins are kept between visits (this browser only). */
export const BEST_KEY = 'ember-duel.wins';
