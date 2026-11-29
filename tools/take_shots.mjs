// Play-test Ember Duel live and take its 4 dossier screenshots.
// Serves repo/game on :8080, opens each ?shot= preset in headless Chromium,
// captures console errors, and saves JPEGs to repo/screenshots/. Also plays the
// live game briefly (Space to start, walk, jab, heavy, bolt) and reads the live
// world state back to prove hits land and the round clock runs.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const REPO = join(here, '..');
const SHOTS = JSON.parse(readFileSync(join(REPO, 'shots.json'), 'utf8'));
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`;

function waitForServer(url, tries = 40) {
  return new Promise((resolve, reject) => {
    const tick = async (n) => {
      try {
        const res = await fetch(url);
        if (res.ok) return resolve();
      } catch { /* not up yet */ }
      if (n <= 0) return reject(new Error('server did not come up'));
      setTimeout(() => tick(n - 1), 300);
    };
    tick(tries);
  });
}

const server = spawn('node', ['serve.ts', '--port', '8080'], { cwd: REPO, stdio: 'ignore' });
try {
  await waitForServer('http://localhost:8080/');
  const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));

  const readWorld = () => page.evaluate(() => {
    const w = window.__ember.world;
    return {
      phase: w.phase,
      round: w.round,
      timer: Math.round(w.timer * 10) / 10,
      p1: { x: Math.round(w.fighters[0].x), hp: w.fighters[0].health, meter: Math.round(w.fighters[0].meter), state: w.fighters[0].state },
      p2: { x: Math.round(w.fighters[1].x), hp: w.fighters[1].health, meter: Math.round(w.fighters[1].meter), state: w.fighters[1].state },
      bolts: w.projectiles.length,
    };
  });

  // Live play test: title -> Space -> walk in, jab, heavy, build meter by hand is
  // slow, so verify the bolt path via the staged scene instead; here prove movement,
  // hits landing, and the clock running.
  await page.goto('http://localhost:8080/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  console.log('TITLE:', JSON.stringify(await readWorld()));
  await page.keyboard.press('Space');
  await page.waitForTimeout(2000); // intro (1.6 s) ends, fight begins
  console.log('FIGHT START:', JSON.stringify(await readWorld()));
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1500); // close the 440 px gap: now in jab range
  await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyF'); // jab
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyG'); // heavy
  await page.waitForTimeout(600);
  console.log('AFTER HITS:', JSON.stringify(await readWorld()));
  // P2 blocks, then P1 jumps: prove block state and the jump arc.
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowDown');
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(500);
  console.log('AFTER JUMP:', JSON.stringify(await readWorld()));
  const live = await page.evaluate(() => {
    const c = document.querySelector('#game');
    return { w: c.width, h: c.height };
  });
  console.log('LIVE canvas:', JSON.stringify(live));

  for (const shot of SHOTS) {
    await page.goto('http://localhost:8080/' + shot.query, { waitUntil: 'networkidle' });
    await page.waitForFunction('window.__shotReady === true', { timeout: 15000 });
    await page.waitForTimeout(150);
    const box = await page.locator('#game').boundingBox();
    const out = join(REPO, 'screenshots', shot.name);
    await page.screenshot({ path: out, type: 'jpeg', quality: 82, clip: box });
    console.log('SHOT', shot.name, statSync(out).size, 'bytes');
    console.log('  STATE:', JSON.stringify(await readWorld()));
  }
  console.log('CONSOLE ERRORS:', errors.length ? errors : 'none');
  await browser.close();
} finally {
  server.kill();
}
console.log('done');
