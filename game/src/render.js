// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. The stage is the Lantern Bridge at night: a low moon, far mountains,
// swaying paper lanterns over wooden planks. The fighters are drawn as original vector
// figures — KORA in crimson with a flame crest, VEXA in teal with a storm scarf — posed
// from their state machine, so a jab, a kick, a block and a KO all read at a glance.

import { FIELD, FIGHTER, FONT, PALETTE } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_HIT, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline = 'alphabetic') {
    if (!fonts.has(size)) fonts.set(size, `700 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }
  function plainText(value, x, y, size, color, align, baseline = 'alphabetic') {
    if (!fonts.has(-size)) fonts.set(-size, `400 ${size}px ${FONT}`);
    context.font = fonts.get(-size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function drawStage(world) {
    // Night sky.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stars.
    context.fillStyle = '#e8dcff';
    for (let i = 0; i < 70; i += 1) {
      const sx = (i * 173 + 41) % FIELD.width;
      const sy = (i * 97 + 13) % 300;
      context.globalAlpha = 0.25 + ((i * 37) % 10) / 16;
      context.fillRect(sx, sy, 2, 2);
    }
    context.globalAlpha = 1;

    // Low moon with a soft glow.
    const glow = context.createRadialGradient(1060, 130, 10, 1060, 130, 120);
    glow.addColorStop(0, PALETTE.moonGlow);
    glow.addColorStop(1, 'rgba(255, 223, 158, 0)');
    context.fillStyle = glow;
    context.fillRect(920, 0, 280, 260);
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(1060, 130, 52, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(214, 178, 120, 0.5)';
    context.beginPath();
    context.arc(1044, 118, 10, 0, Math.PI * 2);
    context.arc(1076, 146, 7, 0, Math.PI * 2);
    context.fill();

    // Far and near mountain ridges.
    context.fillStyle = PALETTE.mountainFar;
    context.beginPath();
    context.moveTo(0, 520);
    for (let x = 0; x <= FIELD.width; x += 80) {
      context.lineTo(x, 470 + ((x * 7) % 90));
    }
    context.lineTo(FIELD.width, 612);
    context.lineTo(0, 612);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.mountainNear;
    context.beginPath();
    context.moveTo(0, 560);
    for (let x = 0; x <= FIELD.width; x += 110) {
      context.lineTo(x, 530 + ((x * 13) % 60));
    }
    context.lineTo(FIELD.width, 612);
    context.lineTo(0, 612);
    context.closePath();
    context.fill();

    // A distant gate silhouette on the left ridge.
    context.fillStyle = '#140d24';
    context.fillRect(150, 470, 14, 90);
    context.fillRect(238, 470, 14, 90);
    context.fillRect(128, 458, 146, 14);
    context.fillRect(146, 482, 110, 10);

    // Bridge ropes and planks.
    context.strokeStyle = PALETTE.rope;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(0, 596);
    context.quadraticCurveTo(640, 622, FIELD.width, 596);
    context.stroke();
    context.fillStyle = PALETTE.bridgeDark;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    for (let x = 0; x < FIELD.width; x += 64) {
      context.fillStyle = x % 128 === 0 ? PALETTE.bridgePlank : PALETTE.bridgePlankEdge;
      context.fillRect(x + 2, FIELD.groundY, 60, 108);
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.fillRect(x + 2, FIELD.groundY, 60, 5);
    }

    // Paper lanterns hanging from the rope, swaying with the match clock.
    const t = world.phaseTime + world.round * 3.1;
    for (let i = 0; i < 5; i += 1) {
      const lx = 140 + i * 250;
      const sway = Math.sin(t * 0.9 + i * 1.7) * 6;
      const ly = 596 + Math.sin((lx / FIELD.width) * Math.PI) * 12;
      context.strokeStyle = PALETTE.rope;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(lx, ly - 34);
      context.lineTo(lx + sway, ly);
      context.stroke();
      const lanternGlow = context.createRadialGradient(lx + sway, ly + 16, 4, lx + sway, ly + 16, 46);
      lanternGlow.addColorStop(0, 'rgba(255, 179, 71, 0.55)');
      lanternGlow.addColorStop(1, 'rgba(255, 179, 71, 0)');
      context.fillStyle = lanternGlow;
      context.fillRect(lx + sway - 46, ly - 30, 92, 92);
      context.fillStyle = i % 2 === 0 ? PALETTE.lanternRed : PALETTE.lanternGold;
      context.beginPath();
      context.ellipse(lx + sway, ly + 16, 17, 22, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(0,0,0,0.35)';
      context.fillRect(lx + sway - 17, ly + 8, 34, 3);
      context.fillRect(lx + sway - 17, ly + 22, 34, 3);
      context.fillStyle = PALETTE.lanternGold;
      context.fillRect(lx + sway - 5, ly - 10, 10, 5);
    }

    // Drifting ember motes.
    for (const ember of world.embers) {
      context.globalAlpha = 0.5;
      context.fillStyle = PALETTE.lanternGlow;
      context.beginPath();
      context.arc(ember.x, ember.y, ember.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  /** The figures are drawn in a 150-tall local space, then scaled to the fighter's height. */
  const FIG_SCALE = FIGHTER.height / 150;

  function drawFighter(fighter, time) {
    const c = fighter.colors;
    const ctx = context;
    ctx.save();
    ctx.translate(fighter.x, fighter.y);
    // +x is forward after this scale, whatever the fighter faces.
    ctx.scale(fighter.facing * FIG_SCALE, FIG_SCALE);

    if (fighter.state === STATE_KO) {
      // Lying flat on the planks, head toward the side it faced.
      const dir = 1;
      ctx.fillStyle = c.dark;
      roundRect(ctx, -58, -26, 116, 24, 10);
      ctx.fill();
      ctx.fillStyle = c.main;
      roundRect(ctx, -30, -28, 62, 26, 10);
      ctx.fill();
      ctx.fillStyle = c.skin;
      ctx.beginPath();
      ctx.arc(dir * 66, -14, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(dir * 66, -14, 15, Math.PI, Math.PI * 2);
      ctx.fill();
      // A small swirl of stars above a knocked-out fighter.
      ctx.fillStyle = PALETTE.spark;
      for (let i = 0; i < 3; i += 1) {
        const a = time * 2 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(dir * 40 + Math.cos(a) * 22, -52 + Math.sin(a) * 7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const bob = fighter.state === STATE_WALK ? Math.abs(Math.sin(fighter.walkPhase)) * 3 : Math.sin(time * 2.4) * 2;
    const lean = fighter.state === STATE_HIT ? -0.28 : fighter.state === STATE_BLOCK ? 0.08 : 0.05;
    ctx.rotate(lean);
    ctx.translate(0, -bob);

    const hipY = -72;
    const shoulderY = -116;
    const headY = -136;

    // Back leg.
    ctx.strokeStyle = c.dark;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, hipY);
    const backSwing = fighter.state === STATE_WALK ? Math.sin(fighter.walkPhase) * 16 : 8;
    ctx.lineTo(-10 + backSwing, 0);
    ctx.stroke();
    // Front leg (extends on a heavy kick).
    const kick = fighter.state === STATE_ATTACK && fighter.move === 'heavy' ? kickProgress(fighter) : 0;
    ctx.beginPath();
    ctx.moveTo(4, hipY);
    const frontSwing = fighter.state === STATE_WALK ? -Math.sin(fighter.walkPhase) * 16 : -6;
    ctx.lineTo(10 + frontSwing + kick * 52, -kick * 34);
    ctx.stroke();
    // Feet.
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.arc(-10 + backSwing, -2, 7, 0, Math.PI * 2);
    ctx.arc(10 + frontSwing + kick * 52, -kick * 34 + 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Torso: a gi top with a belt.
    ctx.fillStyle = c.main;
    roundRect(ctx, -20, shoulderY, 40, 52, 10);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(-20, hipY - 14, 40, 8);
    ctx.fillStyle = c.dark;
    ctx.fillRect(-4, shoulderY + 8, 8, 30);

    // Head with crest (KORA's flame) or scarf tail (VEXA's storm).
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(2, headY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.main;
    ctx.beginPath();
    ctx.arc(2, headY - 4, 16, Math.PI, Math.PI * 2);
    ctx.fill();
    if (fighter.name === 'KORA') {
      ctx.fillStyle = PALETTE.spark;
      ctx.beginPath();
      ctx.moveTo(-6, headY - 16);
      ctx.lineTo(0, headY - 34);
      ctx.lineTo(6, headY - 18);
      ctx.lineTo(12, headY - 28);
      ctx.lineTo(14, headY - 14);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = c.light;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-12, headY - 2);
      ctx.quadraticCurveTo(-30, headY + 6 + Math.sin(time * 3) * 4, -42, headY - 2);
      ctx.stroke();
    }
    // Eye, always looking at the opponent.
    ctx.fillStyle = '#14101e';
    ctx.beginPath();
    ctx.arc(10, headY - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Arms, by pose.
    const punch = fighter.state === STATE_ATTACK && (fighter.move === 'jab' || fighter.move === 'special' || fighter.move === 'air') ? punchProgress(fighter) : 0;
    if (fighter.state === STATE_BLOCK) {
      // Guard up: both forearms vertical in front of the chest.
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-2, shoulderY + 8);
      ctx.lineTo(16, shoulderY + 2);
      ctx.lineTo(22, shoulderY - 22);
      ctx.moveTo(2, shoulderY + 14);
      ctx.lineTo(20, shoulderY + 12);
      ctx.lineTo(26, shoulderY - 12);
      ctx.stroke();
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.arc(22, shoulderY - 24, 6, 0, Math.PI * 2);
      ctx.arc(26, shoulderY - 14, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (fighter.state === STATE_WIN) {
      // Victory: one fist raised high.
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY + 8);
      ctx.lineTo(26, shoulderY - 34);
      ctx.stroke();
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(28, shoulderY - 38, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.dark;
      ctx.beginPath();
      ctx.moveTo(-4, shoulderY + 8);
      ctx.lineTo(-18, shoulderY + 22);
      ctx.stroke();
    } else {
      // Back arm hangs; front arm punches forward when the move says so.
      ctx.strokeStyle = c.dark;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(-6, shoulderY + 8);
      ctx.lineTo(-18, shoulderY + 30);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(6, shoulderY + 8);
      ctx.lineTo(16 + punch * 46, shoulderY + 6 - punch * 6);
      ctx.stroke();
      ctx.fillStyle = c.light;
      ctx.beginPath();
      ctx.arc(16 + punch * 46, shoulderY + 6 - punch * 6, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** 0..1 how far a punch has extended, from the move's clock. */
  function punchProgress(fighter) {
    const move = { jab: [4, 3], air: [3, 5], special: [5, 2] }[fighter.move] ?? [4, 3];
    const t = fighter.moveTime * 60;
    if (t < move[0]) return t / move[0];
    if (t < move[0] + move[1]) return 1;
    return Math.max(0, 1 - (t - move[0] - move[1]) / 6);
  }

  /** 0..1 how far a heavy kick has extended, from the move's clock. */
  function kickProgress(fighter) {
    const t = fighter.moveTime * 60;
    if (t < 11) return t / 11;
    if (t < 15) return 1;
    return Math.max(0, 1 - (t - 15) / 8);
  }

  function drawProjectiles(world) {
    for (const bolt of world.projectiles) {
      const grad = context.createLinearGradient(bolt.x - bolt.direction * 40, 0, bolt.x + bolt.direction * 40, 0);
      grad.addColorStop(0, 'rgba(255,210,60,0)');
      grad.addColorStop(0.5, bolt.color);
      grad.addColorStop(1, bolt.edge);
      context.fillStyle = grad;
      context.beginPath();
      context.ellipse(bolt.x + bolt.w / 2, bolt.y + bolt.h / 2, 34, 12, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.ellipse(bolt.x + bolt.w / 2, bolt.y + bolt.h / 2, 14, 5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawSparks(world) {
    for (const spark of world.sparks) {
      const left = 1 - spark.age / spark.life;
      context.globalAlpha = Math.max(0, left);
      context.fillStyle = spark.color;
      context.beginPath();
      context.arc(spark.x, spark.y, spark.size * left + 1, 0, Math.PI * 2);
      context.fill();
      // A four-point star glint on the freshest sparks.
      if (left > 0.6) {
        context.fillRect(spark.x - spark.size * 2, spark.y - 1, spark.size * 4, 2);
        context.fillRect(spark.x - 1, spark.y - spark.size * 2, 2, spark.size * 4);
      }
    }
    context.globalAlpha = 1;
  }

  function bar(x, y, w, h, fraction, fill, back, flip) {
    context.fillStyle = back;
    roundRect(context, x, y, w, h, 5);
    context.fill();
    const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
    context.fillStyle = fill;
    if (flip) {
      roundRect(context, x + w - 2 - fw, y + 2, fw, h - 4, 4);
    } else {
      roundRect(context, x + 2, y + 2, fw, h - 4, 4);
    }
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.lineWidth = 2;
    roundRect(context, x, y, w, h, 5);
    context.stroke();
  }

  function drawHud(world) {
    const [a, b] = world.fighters;
    // Health bars.
    text(a.name, 28, 26, 26, a.colors.main, 'left');
    text(b.name, FIELD.width - 28, 26, 26, b.colors.main, 'right');
    bar(28, 36, 470, 22, a.health / 100, a.health <= 25 ? PALETTE.healthLow : PALETTE.healthFull, PALETTE.healthBack, false);
    bar(FIELD.width - 498, 36, 470, 22, b.health / 100, b.health <= 25 ? PALETTE.healthLow : PALETTE.healthFull, PALETTE.healthBack, true);
    // Round pips under each name.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < a.roundsWon ? a.colors.accent : 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.arc(40 + i * 26, 74, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < b.roundsWon ? b.colors.accent : 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.arc(FIELD.width - 40 - i * 26, 74, 8, 0, Math.PI * 2);
      context.fill();
    }
    // The round clock in the middle.
    context.fillStyle = PALETTE.panel;
    roundRect(context, FIELD.width / 2 - 44, 22, 88, 52, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, FIELD.width / 2 - 44, 22, 88, 52, 10);
    context.stroke();
    text(String(Math.ceil(world.timer)), FIELD.width / 2, 60, 32, world.timer <= 10 ? PALETTE.healthLow : PALETTE.text, 'center');
    plainText(`ROUND ${world.round}`, FIELD.width / 2, 92, 15, PALETTE.muted, 'center');
    // Meter bars, bottom corners.
    plainText('METER', 28, FIELD.height - 34, 13, PALETTE.muted, 'left');
    bar(28, FIELD.height - 28, 220, 12, a.meter / 100, PALETTE.meter, PALETTE.meterBack, false);
    plainText('METER', FIELD.width - 28, FIELD.height - 34, 13, PALETTE.muted, 'right');
    bar(FIELD.width - 248, FIELD.height - 28, 220, 12, b.meter / 100, PALETTE.meter, PALETTE.meterBack, true);
    plainText('P1: A D move · W jump · S block · F jab · G heavy · H bolt', FIELD.width / 2, FIELD.height - 16, 14, PALETTE.muted, 'center');
  }

  function drawBanner(world) {
    if (world.phase === PHASE_INTRO) {
      const label = world.phaseTime < 0.9 ? world.banner : 'FIGHT!';
      text(label, FIELD.width / 2, 330, label === 'FIGHT!' ? 96 : 72, label === 'FIGHT!' ? PALETTE.spark : PALETTE.text, 'center');
      if (world.phaseTime < 0.9) {
        plainText(`${world.fighters[0].name}  vs  ${world.fighters[1].name}`, FIELD.width / 2, 380, 24, PALETTE.muted, 'center');
      }
    } else if (world.phase === PHASE_ROUND_END) {
      text(world.banner, FIELD.width / 2, 300, 88, PALETTE.spark, 'center');
      const winner = world.fighters[world.roundWinner];
      text(`${winner.name} TAKES ROUND ${world.round}`, FIELD.width / 2, 360, 30, winner.colors.light, 'center');
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(context, x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      plainText(lines[index], FIELD.width / 2, y + 116 + index * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.meter, 'center');
  }

  function drawTitle(world) {
    // Both fighters idling on the bridge behind the panel, stood out at the edges
    // where the panel does not cover them.
    const [f0, f1] = world.fighters;
    const x0 = f0.x;
    const x1 = f1.x;
    f0.x = 150;
    f1.x = 1130;
    drawFighter(f0, world.phaseTime);
    drawFighter(f1, world.phaseTime);
    f0.x = x0;
    f1.x = x1;
    text('EMBER DUEL', FIELD.width / 2, 168, 92, PALETTE.text, 'center');
    text('KORA  vs  VEXA', FIELD.width / 2, 218, 30, PALETTE.muted, 'center');
    plainText('A two-player fighting game on the Lantern Bridge', FIELD.width / 2, 254, 20, PALETTE.muted, 'center');
    const panelY = 300;
    context.fillStyle = 'rgba(28, 20, 40, 0.88)';
    roundRect(context, 240, panelY, 800, 250, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, 240, panelY, 800, 250, 16);
    context.stroke();
    text('HOW TO PLAY', FIELD.width / 2, panelY + 44, 24, PALETTE.meter, 'center');
    plainText('KORA  —  A / D move · W jump · S block · F jab · G heavy · H ember bolt', FIELD.width / 2, panelY + 86, 19, PALETTE.text, 'center');
    plainText('VEXA  —  ← / → move · ↑ jump · ↓ block · , jab · . heavy · / storm bolt', FIELD.width / 2, panelY + 118, 19, PALETTE.text, 'center');
    plainText('Best of 3 rounds · 60 seconds a round · first to 2 round wins takes the match', FIELD.width / 2, panelY + 150, 19, PALETTE.muted, 'center');
    plainText('Block stops all but 1 chip · hits build meter · half a bar fires a bolt', FIELD.width / 2, panelY + 180, 19, PALETTE.muted, 'center');
    text('Press SPACE or click to start', FIELD.width / 2, panelY + 226, 22, PALETTE.spark, 'center');
  }

  /** Paint one frame: the stage, the fighters, the HUD or a panel for the screen. */
  function draw(world, screen, wins) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake: a deterministic wobble from the match clock, so staged scenes repeat.
    const shakeX = world.shake > 0 ? Math.sin(world.phaseTime * 127.3) * world.shake : 0;
    const shakeY = world.shake > 0 ? Math.cos(world.phaseTime * 141.7) * world.shake * 0.6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawStage(world);
    if (screen === SCREEN_TITLE) {
      drawTitle(world);
      return;
    }
    drawProjectiles(world);
    drawFighter(world.fighters[0], world.phaseTime);
    drawFighter(world.fighters[1], world.phaseTime);
    drawSparks(world);
    drawHud(world);
    drawBanner(world);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The lanterns will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = world.fighters[world.matchWinner];
      drawPanel(
        `${winner.name} WINS!`,
        [`${winner.name} takes the match ${winner.roundsWon} – ${world.fighters[1 - world.matchWinner].roundsWon}.`, `Matches won on this browser: ${wins}.`],
        'Press SPACE or click for a rematch',
      );
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
