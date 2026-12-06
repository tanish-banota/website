import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { pavedRoutes } from '../src/world/townPaths.ts';
import { northLookout } from '../src/world/collision.ts';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/layout-review');
mkdirSync(output, { recursive: true });
const port = 53000 + Math.floor(Math.random() * 5000);
const base = `http://127.0.0.1:${port}/`;
const browserPath = process.env.TWILIGHT_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
if (!browserPath) throw new Error('Set TWILIGHT_BROWSER to Edge or Chrome');
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' });
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
let browser;
try {
  for (let attempt = 0; attempt < 200; attempt++) {
    try { if ((await fetch(base)).ok) break; } catch { /* Starting. */ }
    if (attempt === 199) throw new Error('Vite did not start');
    await pause(100);
  }
  browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.goto(`${base}?diagnostics=1`);
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true && window.__twilightRuntimeAsset?.getObjectByName('PlazaPlanters'));
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').some((entry) => entry.name.includes('/models/town.glb'))), true);
  if (await page.locator('.world-guide-close').count()) await page.locator('.world-guide-close').click();
  await page.screenshot({ path: resolve(output, 'town-arrival.png') });

  const position = () => page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  const teleport = async ([x, z]) => {
    await page.evaluate(([px, pz]) => {
      window.__twilightPlayerPosition.current = { x: px, z: pz };
      window.__twilightPlayerAnimation.object.parent.position.set(px, 0, pz);
      document.querySelector('#main-content')?.focus({ preventScroll: true });
    }, [x, z]);
    await pause(450);
  };
  const held = new Set();
  const syncKeys = async (desired) => {
    for (const key of [...held]) if (!desired.has(key)) { await page.keyboard.up(key); held.delete(key); }
    for (const key of desired) if (!held.has(key)) { await page.keyboard.down(key); held.add(key); }
  };
  const walkTo = async ([x, z], label) => {
    const deadline = Date.now() + 10000;
    let best = Infinity;
    let lastProgress = Date.now();
    while (Date.now() < deadline) {
      const current = await position();
      const dx = x - current.x;
      const dz = z - current.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.23) { await syncKeys(new Set()); return; }
      if (distance < best - 0.035) { best = distance; lastProgress = Date.now(); }
      if (Date.now() - lastProgress > 1200) throw new Error(`${label} stalled at ${JSON.stringify(current)} toward ${x},${z}`);
      const desired = new Set();
      if (dx > 0.13) desired.add('d'); else if (dx < -0.13) desired.add('a');
      if (dz > 0.13) desired.add('s'); else if (dz < -0.13) desired.add('w');
      await syncKeys(desired);
      await pause(45);
    }
    throw new Error(`${label} timed out`);
  };

  for (const [index, route] of pavedRoutes.entries()) {
    await teleport(route.points[0]);
    for (const [step, target] of route.points.slice(1).entries()) await walkTo(target, `route ${index} forward ${step}`);
    const approachName = { 0: 'observatory-door', 2: 'notice-board', 3: 'town-hall', 4: 'post-box', 5: 'southern-entrance' }[index];
    if (approachName) {
      await pause(550);
      await page.screenshot({ path: resolve(output, `${approachName}-approach.png`) });
    }
    for (const [step, target] of route.points.slice(0, -1).reverse().entries()) await walkTo(target, `route ${index} reverse ${step}`);
    console.log(`Route ${index}: both directions clear`);
  }
  await teleport([-3.7, -10.65]);
  await walkTo([northLookout.x, northLookout.z], 'lookout platform');
  await page.getByText('Look at the moon').waitFor();
  await page.screenshot({ path: resolve(output, 'lookout-approach.png') });

  await teleport([2.7, 1.35]);
  const ring = Array.from({ length: 25 }, (_, step) => {
    const angle = step * Math.PI * 2 / 24;
    return [2.7 * Math.cos(angle), 1.35 + 2.7 * Math.sin(angle)];
  });
  for (const [step, target] of ring.slice(1).entries()) await walkTo(target, `fountain circuit ${step}`);
  for (const [step, target] of ring.slice(0, -1).reverse().entries()) await walkTo(target, `reverse fountain circuit ${step}`);
  await syncKeys(new Set());
  await page.screenshot({ path: resolve(output, 'plaza-circuit.png') });
  console.log('Fountain circuits: both directions clear');

  await page.goto(`${base}?diagnostics=1&layout-debug=1`);
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true && Boolean(window.__twilightRuntimeAsset?.parent.getObjectByName('TownLayoutOverlay')));
  if (await page.locator('.world-guide-close').count()) await page.locator('.world-guide-close').click();
  await page.screenshot({ path: resolve(output, 'overlay.png') });
  console.log('GLB runtime and opt-in layout overlay verified');
} finally {
  await browser?.close();
  server.kill();
}
