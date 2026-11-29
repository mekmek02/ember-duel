// The match: two fighters, the round clock, the bolts they throw, and the sparks
// when a hit lands. The world owns the rules; the fighters own their bodies. Everything
// here steps in fixed 1/60 s ticks from a seed, so the same inputs always give the
// same match — including the staged screenshot scenes.
//
// Phases: 'intro' (ROUND 1, then FIGHT!), 'fight', 'roundEnd' (a KO or the clock),
// 'matchEnd' (someone took the match). Events tell main.js what to play and announce.

import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  STATE_ATTACK,
  STATE_BLOCK,
  STATE_HIT,
  STATE_IDLE,
  STATE_KO,
  STATE_WIN,
  attackBox,
  boxesOverlap,
  createFighter,
  hurtBox,
  takeBlock,
  takeHit,
  updateFighter,
} from './fighter.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_KO = 4;
export const EVENT_ROUND = 8;

const KORA = {
  name: 'KORA',
  title: 'Ember Brawler',
  colors: { main: '#e2483d', dark: '#8f1f1a', light: '#ff8a5c', accent: '#ffd23c', skin: '#f2c29b' },
  bolt: { core: '#ffd23c', edge: '#ff8a5c' },
};
const VEXA = {
  name: 'VEXA',
  title: 'Storm Striker',
  colors: { main: '#2ec4b6', dark: '#0f6f66', light: '#7fe7dc', accent: '#b8f1ff', skin: '#d9b48f' },
  bolt: { core: '#b8f1ff', edge: '#2ec4b6' },
};

function makeSpark(random, x, y, color, count, speed) {
  const sparks = [];
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const power = speed * (0.4 + random() * 0.8);
    sparks.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power - 60,
      life: 0.25 + random() * 0.25,
      age: 0,
      size: 3 + random() * 5,
      color,
    });
  }
  return sparks;
}

export function createWorld(random) {
  const state = {
    random,
    phase: PHASE_INTRO,
    phaseTime: 0,
    round: 1,
    timer: ROUND_TIME,
    fighters: [
      createFighter(KORA, 420, FIELD.groundY, 1),
      createFighter(VEXA, 860, FIELD.groundY, -1),
    ],
    projectiles: [],
    sparks: [],
    shake: 0,
    hitStop: 0,
    koSlow: 0,
    roundWinner: -1,
    matchWinner: -1,
    banner: 'ROUND 1',
    embers: [],
  };
  // Drifting ember motes over the bridge: pure decoration, seeded so scenes repeat.
  for (let i = 0; i < 26; i += 1) {
    state.embers.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height * 0.7,
      speed: 12 + random() * 26,
      sway: random() * Math.PI * 2,
      size: 1.5 + random() * 2.5,
    });
  }
  return state;
}

/** Start a fresh match: health, meter and round wins back to zero, round 1. */
export function resetMatch(world) {
  const { random } = world;
  const fresh = createWorld(random);
  Object.assign(world, fresh);
}

function startRound(world) {
  world.phase = PHASE_INTRO;
  world.phaseTime = 0;
  world.timer = ROUND_TIME;
  world.projectiles = [];
  world.sparks = [];
  world.hitStop = 0;
  world.koSlow = 0;
  world.roundWinner = -1;
  world.banner = `ROUND ${world.round}`;
  for (const fighter of world.fighters) {
    fighter.health = FIGHTER.maxHealth;
    fighter.meter = 0;
    fighter.state = STATE_IDLE;
    fighter.stateTime = 0;
    fighter.move = null;
    fighter.onGround = true;
    fighter.vy = 0;
    fighter.y = FIELD.groundY;
  }
  world.fighters[0].x = 420;
  world.fighters[1].x = 860;
  world.fighters[0].facing = 1;
  world.fighters[1].facing = -1;
}

function endRound(world, winnerIndex, byKo) {
  world.phase = PHASE_ROUND_END;
  world.phaseTime = 0;
  world.roundWinner = winnerIndex;
  world.banner = byKo ? 'K.O.!' : 'TIME UP!';
  const winner = world.fighters[winnerIndex];
  const loser = world.fighters[1 - winnerIndex];
  winner.roundsWon += 1;
  winner.state = STATE_WIN;
  winner.stateTime = 0;
  winner.move = null;
  if (loser.state !== STATE_KO) {
    loser.state = STATE_KO;
    loser.stateTime = 0;
    loser.koTime = 0;
  }
  world.projectiles = [];
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    world.phase = PHASE_MATCH_END;
    world.matchWinner = winnerIndex;
    world.banner = `${winner.name} WINS!`;
  }
}

/** Resolve one attacker's active hit box against the defender. Returns an event mask. */
function resolveHit(world, attacker, defender) {
  const box = attackBox(attacker);
  if (!box || attacker.hitConnected) return 0;
  if (!boxesOverlap(box, hurtBox(defender))) return 0;
  attacker.hitConnected = true;
  const move = MOVES[attacker.move];
  const blocking = defender.state === STATE_BLOCK && defender.facing === -attacker.facing;
  if (blocking) {
    takeBlock(defender, FIGHTER.blockChip);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnBlock);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterOnDeal / 2);
    world.sparks.push(...makeSpark(world.random, box.x + (attacker.facing === 1 ? box.w : 0), box.y + box.h / 2, '#b8f1ff', 8, 260));
    world.hitStop = Math.max(world.hitStop, FIGHTER.blockStop);
    return EVENT_BLOCK;
  }
  takeHit(defender, move.damage, move.knockback, attacker.x);
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnHit);
  attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + FIGHTER.meterOnDeal);
  const hx = box.x + (attacker.facing === 1 ? box.w : 0);
  const hy = box.y + box.h / 2;
  world.sparks.push(...makeSpark(world.random, hx, hy, '#ffd23c', attacker.move === 'heavy' ? 16 : 10, attacker.move === 'heavy' ? 420 : 320));
  world.sparks.push(...makeSpark(world.random, hx, hy, '#ff8a5c', 6, 200));
  world.hitStop = Math.max(world.hitStop, move.hitStop);
  world.shake = attacker.move === 'heavy' ? 7 : 4;
  if (defender.health <= 0) return EVENT_HIT | EVENT_KO;
  return EVENT_HIT;
}

function resolveProjectile(world, bolt) {
  const defender = world.fighters[bolt.owner === 0 ? 1 : 0];
  if (!boxesOverlap(bolt, hurtBox(defender))) return 0;
  bolt.dead = true;
  const blocking = defender.state === STATE_BLOCK && defender.facing === -bolt.direction;
  if (blocking) {
    takeBlock(defender, FIGHTER.blockChip);
    world.sparks.push(...makeSpark(world.random, bolt.x, bolt.y + bolt.h / 2, '#b8f1ff', 10, 300));
    return EVENT_BLOCK;
  }
  takeHit(defender, PROJECTILE.damage, PROJECTILE.knockback, bolt.x - bolt.direction * 10);
  defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + FIGHTER.meterOnHit);
  world.sparks.push(...makeSpark(world.random, bolt.x, bolt.y + bolt.h / 2, bolt.color, 14, 380));
  world.hitStop = Math.max(world.hitStop, 0.06);
  world.shake = 5;
  if (defender.health <= 0) return EVENT_HIT | EVENT_KO;
  return EVENT_HIT;
}

/**
 * Step the match one tick. `pads` is the two fighters' input for this tick.
 * Returns an event mask (EVENT_HIT, EVENT_BLOCK, EVENT_KO, EVENT_ROUND).
 */
export function stepWorld(world, pads) {
  let events = 0;
  world.phaseTime += STEP;

  // Ember motes always drift, whatever the phase.
  for (const ember of world.embers) {
    ember.y -= ember.speed * STEP;
    ember.sway += STEP * 1.4;
    ember.x += Math.sin(ember.sway) * 14 * STEP;
    if (ember.y < -6) {
      ember.y = FIELD.height * 0.72;
      ember.x = world.random() * FIELD.width;
    }
  }

  // Sparks age and fall.
  for (const spark of world.sparks) {
    spark.age += STEP;
    spark.x += spark.vx * STEP;
    spark.y += spark.vy * STEP;
    spark.vy += 900 * STEP;
  }
  world.sparks = world.sparks.filter((s) => s.age < s.life);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP * 40);

  if (world.phase === PHASE_INTRO) {
    if (world.phaseTime >= 1.6) {
      world.phase = PHASE_FIGHT;
      world.phaseTime = 0;
      events |= EVENT_ROUND;
    }
    return events;
  }
  if (world.phase === PHASE_ROUND_END) {
    if (world.phaseTime >= 2.4) {
      world.round += 1;
      startRound(world);
    }
    return events;
  }
  if (world.phase === PHASE_MATCH_END) return events;

  // Hit-stop freezes the fighters (but not the sparks) for a beat after a landed hit.
  if (world.hitStop > 0) {
    world.hitStop -= STEP;
    return events;
  }

  world.timer -= STEP;
  if (world.timer <= 0) {
    world.timer = 0;
    const [a, b] = world.fighters;
    const winner = a.health === b.health ? (a.x > b.x ? 0 : 1) : a.health > b.health ? 0 : 1;
    endRound(world, winner, false);
    return EVENT_KO;
  }

  const fighterEvents = [];
  for (let i = 0; i < 2; i += 1) {
    const before = fighterEvents.length;
    updateFighter(world.fighters[i], pads[i], world.fighters[1 - i], FIELD.groundY, fighterEvents);
    for (let j = before; j < fighterEvents.length; j += 1) {
      if (fighterEvents[j] === 'special') {
        const fighter = world.fighters[i];
        fighter.meter -= FIGHTER.specialCost;
        const front = fighter.x + (fighter.facing * fighter.width) / 2;
        world.projectiles.push({
          owner: i,
          direction: fighter.facing,
          x: fighter.facing === 1 ? front : front - PROJECTILE.width,
          y: fighter.y - 108,
          w: PROJECTILE.width,
          h: PROJECTILE.height,
          life: PROJECTILE.life,
          dead: false,
          color: fighter.bolt.core,
          edge: fighter.bolt.edge,
        });
      }
    }
  }

  // Keep the fighters from walking through each other: push them apart.
  const [a, b] = world.fighters;
  const minGap = (a.width + b.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) < minGap) {
    const push = (minGap - Math.abs(gap)) / 2;
    const dir = gap >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
  }

  // Hits land.
  events |= resolveHit(world, a, b);
  events |= resolveHit(world, b, a);
  if (events & EVENT_KO) {
    const winner = a.health <= 0 ? 1 : 0;
    endRound(world, winner, true);
    return events;
  }

  // Bolts fly and burst.
  for (const bolt of world.projectiles) {
    bolt.x += bolt.direction * PROJECTILE.speed * STEP;
    bolt.life -= STEP;
    if (bolt.x < -60 || bolt.x > FIELD.width + 60 || bolt.life <= 0) bolt.dead = true;
    else events |= resolveProjectile(world, bolt);
  }
  world.projectiles = world.projectiles.filter((bolt) => !bolt.dead);
  if (events & EVENT_KO) {
    const winner = a.health <= 0 ? 1 : 0;
    endRound(world, winner, true);
  }
  return events;
}

export { KORA, VEXA, makeSpark };
