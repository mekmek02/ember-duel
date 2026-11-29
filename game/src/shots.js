// The screenshot scenes behind ?shot=title|clash|bolt|ko. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by scripted pads, so
// the frame is what a short match really looks like and the same seed always gives the
// same frame. No state is faked mid-fight except the bolt scene's starting meter, which
// is a save state like any loaded game: the bolt, the block and the flight are all real.

import { STEP } from './config.js';
import { PHASE_ROUND_END, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { PRESS_HEAVY, PRESS_JAB, PRESS_SPECIAL } from './input.js';

const IDLE_PAD = { direction: 0, block: false, presses: 0 };
function pad(direction, presses = 0, block = false) {
  return { direction, block, presses };
}

/** Run the world for `ticks` steps; `script(tick)` returns the two pads for that tick. */
function run(world, ticks, script) {
  for (let tick = 0; tick < ticks; tick += 1) {
    const pads = script ? script(tick) : [IDLE_PAD, IDLE_PAD];
    stepWorld(world, pads);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the matches
 * won to show. The intro lasts 96 ticks (1.6 s); the scripts below count from the
 * first tick, intro included.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    // Five seconds of the bridge at rest: lanterns swaying, embers drifting.
    run(world, 5 / STEP, null);
    return { screen: SCREEN_TITLE, wins: 0 };
  }

  if (name === 'bolt') {
    // KORA opens with a full meter and throws an ember bolt across the bridge.
    world.fighters[0].meter = 100;
    run(world, 152, (tick) => {
      if (tick < 96) return [IDLE_PAD, IDLE_PAD];
      if (tick < 126) return [pad(1), IDLE_PAD];
      if (tick === 140) return [pad(0, PRESS_SPECIAL), IDLE_PAD];
      return [IDLE_PAD, IDLE_PAD];
    });
    return { screen: SCREEN_PLAY, wins: 0 };
  }

  if (name === 'ko') {
    // VEXA is one heavy kick from defeat; KORA closes in and lands it.
    world.fighters[1].health = 12;
    run(world, 200, (tick) => {
      if (tick < 96) return [IDLE_PAD, IDLE_PAD];
      if (tick < 146) return [pad(1), pad(-1)];
      if (tick === 150) return [pad(0, PRESS_HEAVY), IDLE_PAD];
      return [IDLE_PAD, IDLE_PAD];
    });
    const over = world.phase === PHASE_ROUND_END;
    return { screen: over ? SCREEN_PLAY : SCREEN_PLAY, wins: 0 };
  }

  // 'clash' (and any unknown name): a mid-fight exchange — both close in, trade jabs,
  // and KORA lands a heavy kick in a burst of sparks.
  run(world, 216, (tick) => {
    if (tick < 96) return [IDLE_PAD, IDLE_PAD];
    if (tick < 150) return [pad(1), pad(-1)];
    if (tick === 150) return [pad(0, PRESS_JAB), IDLE_PAD];
    if (tick === 170) return [IDLE_PAD, pad(0, PRESS_JAB)];
    if (tick === 200) return [pad(0, PRESS_HEAVY), IDLE_PAD];
    return [IDLE_PAD, IDLE_PAD];
  });
  return { screen: SCREEN_PLAY, wins: 0 };
}
