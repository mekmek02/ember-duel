// Keyboard input for two players on one keyboard, plus the shared one-shot actions
// (start, pause, mute). Held keys give a steering direction and a block state; presses
// (jab, heavy, special, jump) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
//
// Player 1 — KORA: A/D move, W jump, S block, F jab, G heavy, H special.
// Player 2 — VEXA: ←/→ move, ↑ jump, ↓ block, , jab, . heavy, / special.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

export const PRESS_JAB = 1;
export const PRESS_HEAVY = 2;
export const PRESS_SPECIAL = 4;
export const PRESS_JUMP = 8;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_HEAVY = new Set(['KeyG']);
const P1_SPECIAL = new Set(['KeyH']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['Comma']);
const P2_HEAVY = new Set(['Period']);
const P2_SPECIAL = new Set(['Slash']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

function makePad() {
  return { left: false, right: false, jump: false, block: false, presses: 0 };
}

export function createInput(target) {
  const pads = [makePad(), makePad()];
  let actions = 0;

  function press(pad, flag, event) {
    if (!event.repeat) pad.presses |= flag;
  }

  window.addEventListener('keydown', (event) => {
    if (P1_LEFT.has(event.code)) pads[0].left = true;
    else if (P1_RIGHT.has(event.code)) pads[0].right = true;
    else if (P1_JUMP.has(event.code)) press(pads[0], PRESS_JUMP, event);
    else if (P1_BLOCK.has(event.code)) pads[0].block = true;
    else if (P1_JAB.has(event.code)) press(pads[0], PRESS_JAB, event);
    else if (P1_HEAVY.has(event.code)) press(pads[0], PRESS_HEAVY, event);
    else if (P1_SPECIAL.has(event.code)) press(pads[0], PRESS_SPECIAL, event);
    else if (P2_LEFT.has(event.code)) pads[1].left = true;
    else if (P2_RIGHT.has(event.code)) pads[1].right = true;
    else if (P2_JUMP.has(event.code)) press(pads[1], PRESS_JUMP, event);
    else if (P2_BLOCK.has(event.code)) pads[1].block = true;
    else if (P2_JAB.has(event.code)) press(pads[1], PRESS_JAB, event);
    else if (P2_HEAVY.has(event.code)) press(pads[1], PRESS_HEAVY, event);
    else if (P2_SPECIAL.has(event.code)) press(pads[1], PRESS_SPECIAL, event);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (P1_LEFT.has(event.code)) pads[0].left = false;
    else if (P1_RIGHT.has(event.code)) pads[0].right = false;
    else if (P1_BLOCK.has(event.code)) pads[0].block = false;
    else if (P2_LEFT.has(event.code)) pads[1].left = false;
    else if (P2_RIGHT.has(event.code)) pads[1].right = false;
    else if (P2_BLOCK.has(event.code)) pads[1].block = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const pad of pads) {
      pad.left = false;
      pad.right = false;
      pad.block = false;
      pad.presses = 0;
    }
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /**
     * The pads' live state for this frame: direction (-1 left, 1 right, 0 still),
     * whether block is held, and the presses queued since the last call.
     */
    read() {
      return pads.map((pad) => {
        const taken = pad.presses;
        pad.presses = 0;
        return {
          direction: (pad.right ? 1 : 0) - (pad.left ? 1 : 0),
          block: pad.block,
          presses: taken,
        };
      });
    },
    /** The one-shot shared actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
