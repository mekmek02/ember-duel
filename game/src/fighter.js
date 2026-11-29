// One fighter: its body, its state machine and its moves. A fighter is a plain object
// the world steps every fixed tick; the renderer reads the same fields to pose it.
// States: idle, walk, jump, attack, block, hit, ko, win. Facing is always toward the
// opponent, so "forward" is always the way the fight is.

import { FIGHTER, MOVES, STEP } from './config.js';
import { PRESS_HEAVY, PRESS_JAB, PRESS_JUMP, PRESS_SPECIAL } from './input.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/**
 * Build a fighter. `spec` names it and colours it; `spawnX` is where its feet start;
 * `facing` is 1 (looks right) or -1 (looks left).
 */
export function createFighter(spec, spawnX, groundY, facing) {
  return {
    name: spec.name,
    title: spec.title,
    colors: spec.colors,
    bolt: spec.bolt,
    x: spawnX,
    y: groundY,
    vy: 0,
    facing,
    width: FIGHTER.width,
    height: FIGHTER.height,
    health: FIGHTER.maxHealth,
    meter: 0,
    roundsWon: 0,
    state: STATE_IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    hitConnected: false,
    onGround: true,
    walkPhase: 0,
    koTime: 0,
  };
}

/** The fighter is busy and cannot start anything new. */
export function isBusy(fighter) {
  return (
    fighter.state === STATE_ATTACK ||
    fighter.state === STATE_HIT ||
    fighter.state === STATE_KO ||
    fighter.state === STATE_WIN
  );
}

/** Start a move: sets the attack state and its timers. Returns false when it cannot. */
export function startAttack(fighter, moveKey) {
  const move = MOVES[moveKey];
  if (!move || isBusy(fighter)) return false;
  fighter.state = STATE_ATTACK;
  fighter.stateTime = 0;
  fighter.move = moveKey;
  fighter.moveTime = 0;
  fighter.hitConnected = false;
  return true;
}

/** The hurt box: the fighter's body, from its feet up. */
export function hurtBox(fighter) {
  return {
    x: fighter.x - fighter.width / 2,
    y: fighter.y - fighter.height,
    w: fighter.width,
    h: fighter.height,
  };
}

/**
 * The attack box while a move is in its active frames, else null. Reach is measured
 * from the fighter's front edge, in the direction it faces.
 */
export function attackBox(fighter) {
  if (fighter.state !== STATE_ATTACK || !fighter.move || fighter.move === 'special') return null;
  const move = MOVES[fighter.move];
  const startup = move.startup * STEP;
  const active = move.active * STEP;
  if (fighter.moveTime < startup || fighter.moveTime >= startup + active) return null;
  const front = fighter.x + (fighter.facing * fighter.width) / 2;
  const x = fighter.facing === 1 ? front : front - move.reach;
  const y = fighter.y - fighter.height + 18;
  return { x, y, w: move.reach, h: 74 };
}

/** Apply a hit: damage, knockback away from the attacker, and hit-stun. */
export function takeHit(fighter, damage, knockback, fromX) {
  if (fighter.state === STATE_KO) return;
  fighter.health = Math.max(0, fighter.health - damage);
  const away = fighter.x < fromX ? -1 : 1;
  fighter.x += away * knockback * 0.12;
  if (fighter.health <= 0) {
    fighter.state = STATE_KO;
    fighter.stateTime = 0;
    fighter.koTime = 0;
    fighter.move = null;
  } else {
    fighter.state = STATE_HIT;
    fighter.stateTime = 0;
    fighter.move = null;
  }
}

/** Apply a blocked hit: chip damage only, no health loss worth naming, brief block-stun. */
export function takeBlock(fighter, chip) {
  if (fighter.state === STATE_KO) return;
  fighter.health = Math.max(0, fighter.health - chip);
  fighter.state = STATE_BLOCK;
  fighter.stateTime = 0;
  fighter.move = null;
  if (fighter.health <= 0) {
    fighter.state = STATE_KO;
    fighter.stateTime = 0;
    fighter.koTime = 0;
  }
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Step one fighter for one tick. `input` is its pad state ({ direction, block, presses }),
 * `opponent` the other fighter, `groundY` the floor, `events` collects what happened
 * ('jumped', 'landed', 'swung', 'special') for sounds. Returns nothing; the world reads
 * the fighter's fields and resolves hits itself.
 */
export function updateFighter(fighter, input, opponent, groundY, events) {
  fighter.stateTime += STEP;

  // Always face the opponent while standing.
  if (fighter.state !== STATE_KO && fighter.onGround) {
    fighter.facing = opponent.x >= fighter.x ? 1 : -1;
  }

  if (fighter.state === STATE_KO) {
    fighter.koTime += STEP;
    fighter.vy = 0;
    return;
  }
  if (fighter.state === STATE_WIN) return;

  // Hit-stun: a short freeze, then back to idle.
  if (fighter.state === STATE_HIT) {
    if (fighter.stateTime >= 0.28) {
      fighter.state = STATE_IDLE;
      fighter.stateTime = 0;
    }
    applyGravity(fighter, groundY, events);
    return;
  }

  // Attack: run the move's clock; it ends after startup + active + recovery.
  if (fighter.state === STATE_ATTACK) {
    fighter.moveTime += STEP;
    const move = MOVES[fighter.move];
    const total = (move.startup + move.active + move.recovery) * STEP;
    if (fighter.moveTime >= total) {
      fighter.state = fighter.onGround ? STATE_IDLE : STATE_JUMP;
      fighter.stateTime = 0;
      fighter.move = null;
    }
    applyGravity(fighter, groundY, events);
    return;
  }

  // Airborne: gravity, and an air jab is the only move allowed up there.
  if (!fighter.onGround) {
    if (input.presses & PRESS_JAB) {
      if (startAttack(fighter, 'air')) events.push('swung');
    }
    applyGravity(fighter, groundY, events);
    return;
  }

  // Grounded and free: walk, block, jump, or start a move.
  const moving = input.direction !== 0;
  if (input.block) {
    fighter.state = STATE_BLOCK;
    fighter.stateTime = 0;
  } else if (moving) {
    fighter.state = STATE_WALK;
    fighter.x += input.direction * FIGHTER.walkSpeed * STEP;
    fighter.walkPhase += STEP * 9;
  } else {
    fighter.state = STATE_IDLE;
  }
  if (input.presses & PRESS_JUMP) {
    fighter.vy = -FIGHTER.jumpSpeed;
    fighter.onGround = false;
    fighter.state = STATE_JUMP;
    fighter.stateTime = 0;
    events.push('jumped');
  } else if (input.presses & PRESS_SPECIAL) {
    if (fighter.meter >= FIGHTER.specialCost && startAttack(fighter, 'jab')) {
      // The special reuses the jab's pose; the world spawns the bolt on this event.
      fighter.move = 'special';
      events.push('special');
    }
  } else if (input.presses & PRESS_HEAVY) {
    if (startAttack(fighter, 'heavy')) events.push('swung');
  } else if (input.presses & PRESS_JAB) {
    if (startAttack(fighter, 'jab')) events.push('swung');
  }

  clampToArena(fighter);
}

function applyGravity(fighter, groundY, events) {
  if (!fighter.onGround) {
    fighter.vy += FIGHTER.gravity * STEP;
    fighter.y += fighter.vy * STEP;
    if (fighter.y >= groundY) {
      fighter.y = groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === STATE_JUMP) {
        fighter.state = STATE_IDLE;
        fighter.stateTime = 0;
      }
      events.push('landed');
    }
  }
  clampToArena(fighter);
}

function clampToArena(fighter) {
  const min = 70;
  const max = 1280 - 70;
  if (fighter.x < min) fighter.x = min;
  if (fighter.x > max) fighter.x = max;
}

export { boxesOverlap };
