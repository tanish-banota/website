import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/ocarina-review');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
const port = 54000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore', cwd: root });
const results = [];
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* server starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.addInitScript(() => {
    window.__ocarinaAudioReview = { contexts: [], notes: [] };
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args) { super(...args); window.__ocarinaAudioReview.contexts.push(this); }
      createOscillator() {
        const oscillator = super.createOscillator();
        const start = oscillator.start.bind(oscillator);
        oscillator.start = (...args) => { window.__ocarinaAudioReview.notes.push(oscillator.frequency.value); return start(...args); };
        return oscillator;
      }
    };
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const requests = [];
  page.on('request', (request) => { if (request.url().includes('/models/')) requests.push(new URL(request.url()).pathname); });
  let release;
  const gate = new Promise((done) => { release = done; });
  await page.route('**/models/town.glb', async (route) => { await gate; await route.continue(); });
  await page.goto(url);
  await page.getByRole('heading', { name: 'Song of Time' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Enter town', exact: true }).isDisabled(), true);
  await page.screenshot({ path: resolve(output, 'desktop-loading.png') });
  assert.equal(await page.evaluate(() => window.__ocarinaAudioReview.contexts.length), 0, 'no autoplay context');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 0);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 1);
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button', { name: 'Mute ocarina', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__ocarinaAudioReview.notes.map(Math.round)), [440, 698, 587, 440]);
  await page.locator('.ocarina-note').nth(1).click();
  for (const index of [2, 3, 4, 5]) await page.locator('.ocarina-note').nth(index).click();
  await page.getByText('You played the Song of Time!').waitFor();
  assert.equal(await page.locator('.ocarina-note.complete').count(), 6);
  await page.screenshot({ path: resolve(output, 'song-success.png') });
  await page.getByText('Preparing the town…', { exact: true }).waitFor({ timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__ocarinaAudioReview.notes.length), 4, 'mute preserves visuals without new voices');
  await page.waitForFunction(() => window.__ocarinaAudioReview.contexts[0].state === 'suspended');
  await page.waitForFunction(() => Boolean(window.__twilightPlayerPosition));
  assert.equal(await page.evaluate(() => window.__twilightPlayerPosition.current.z), 9.6);
  results.push('Cold UI, wrong-note reset, held-key repeat, muted touch melody, no player movement while loading');
  release();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached', timeout: 60000 });
  assert.equal(await page.locator('canvas').count(), 1);
  await page.locator('.world-guide-close').click();
  await page.locator('.world-view').focus();
  await page.keyboard.down('w');
  await page.waitForTimeout(450);
  const before = await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y }));
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.keyboard.up('w');
  await page.locator('#about-title').waitFor();
  assert.equal(await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }))), true, 'portfolio arrow keys are not intercepted');
  await page.evaluate(() => {
    let info = window.__twilightRenderInfo;
    window.__pausedFrameWrites = 0;
    Object.defineProperty(window, '__twilightRenderInfo', {
      configurable: true, get: () => info,
      set: (next) => { info = next; window.__pausedFrameWrites++; },
    });
  });
  const saved = await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y }));
  assert.ok(before.position.z < 9.6, 'Link moved before navigation');
  const stopped = await page.evaluate(() => window.__twilightPlayerAnimation.mixer.time);
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__pausedFrameWrites), 0, 'paused canvas has no frame callbacks');
  assert.equal(await page.evaluate(() => window.__twilightPlayerAnimation.mixer.time), stopped);
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  assert.equal(await page.locator('.ocarina-loading').count(), 0);
  const after = await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y }));
  assert.deepEqual(after, saved);
  await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current })), after.position);
  await page.locator('.world-view').focus();
  await page.keyboard.down('w');
  await page.waitForTimeout(150);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('w');
  const blurred = await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  await page.waitForTimeout(250);
  assert.deepEqual(await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current })), blurred);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  results.push('Song before readiness auto-enters; warm return preserves facing/position, clears movement, pauses animation, keeps one canvas');
  const setPosition = async (x, z) => {
    await page.evaluate(([px, pz]) => {
      window.__twilightPlayerPosition.current = { x: px, z: pz };
      window.__twilightPlayerAnimation.object.parent.position.set(px, 0, pz);
    }, [x, z]);
    await page.waitForTimeout(250);
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let releaseInterior;
  const interiorGate = new Promise((done) => { releaseInterior = done; });
  await page.route('**/models/observatory.glb', async (route) => { await interiorGate; await route.continue(); });
  await setPosition(-8.3, -3.32);
  await page.getByText('Enter observatory', { exact: true }).waitFor();
  await page.locator('.world-view').focus();
  await page.keyboard.press('e');
  await page.locator('.world-host[data-ready="false"]').waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  await page.getByRole('heading', { name: 'Song of Time' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Unmute ocarina' }).getAttribute('aria-pressed'), 'true', 'mute survives navigation');
  releaseInterior();
  await page.waitForFunction(() => document.querySelector('.ocarina-entry button')?.disabled === false, null, { timeout: 60000 });
  await page.getByRole('button', { name: 'Enter town', exact: true }).click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  await page.unroute('**/models/observatory.glb');
  await page.waitForFunction(() => window.__twilightRenderInfo?.scene === 'observatory' && !document.querySelector('.scene-loading'));
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  assert.equal(await page.locator('.world-view.interior').count(), 1);
  await page.screenshot({ path: resolve(output, 'observatory-return.png') });
  await setPosition(0, 2.35);
  await page.getByText('Exit observatory', { exact: true }).waitFor();
  await page.locator('.world-view').focus();
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__twilightRenderInfo?.scene === 'town' && !document.querySelector('.scene-loading'));
  await setPosition(-3.7, -12.4);
  await page.getByText('Look at the moon', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.__twilightRenderInfo.moon), false);
  await page.locator('.world-view').focus();
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading'), null, { timeout: 60000 });
  await page.screenshot({ path: resolve(output, 'lookout.png') });
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  await page.waitForFunction(() => !window.__twilightRenderInfo?.moon);
  results.push('Observatory transitions and location retention, navigation during a pending scene load, persistent mute, lookout reveal and navigation cancellation, reduced motion');
  assert.equal(requests.filter((path) => path.endsWith('/town.glb')).length, 1);
  assert.equal(requests.filter((path) => path.endsWith('/toon_link_animated.glb')).length, 1);
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
    await page.getByRole('button', { name: 'Explore town', exact: true }).click();
    assert.equal(await page.locator('canvas').count(), 1);
    assert.equal(await page.locator('.ocarina-loading').count(), 0);
  }
  assert.equal(requests.filter((path) => path.endsWith('/town.glb')).length, 1);
  results.push('One shared audio context, expected pitches, no autoplay or muted voices, blur reset, repeated navigation without duplicate model loads/canvases');

  // Fresh navigation for manual entry and song after readiness.
  await page.unroute('**/models/town.glb');
  await page.goto(url);
  const enter = page.getByRole('button', { name: 'Enter town', exact: true });
  await enter.waitFor();
  await page.waitForFunction(() => !document.querySelector('.ocarina-entry button')?.disabled, null, { timeout: 60000 });
  assert.equal(await page.locator('.ocarina-note.complete').count(), 0);
  await enter.click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  results.push('Manual entry without notes as soon as renderer is ready');
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('.ocarina-entry button')?.disabled && document.querySelector('.ocarina-entry button'), null, { timeout: 60000 });
  await page.locator('.ocarina-loading').focus();
  for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  results.push('Song after readiness enters');

  let releaseBackground;
  const background = new Promise((done) => { releaseBackground = done; });
  await page.route('**/models/town.glb', async (route) => { await background; await route.continue(); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url);
  await page.locator('.ocarina-loading').waitFor();
  await page.screenshot({ path: resolve(output, 'mobile-loading.png') });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  for (const index of [0, 1, 2, 3, 4, 5]) await page.locator('.ocarina-note').nth(index).click();
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  releaseBackground();
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await page.waitForTimeout(300);
  await page.locator('#about-title').waitFor();
  assert.equal(await page.locator('.ocarina-loading').count(), 0);
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  assert.equal(await page.locator('.ocarina-loading').count(), 0);
  results.push('Mobile fits; portfolio departure cancels pending song entry; background completion stays in portfolio; warm load skips UI');
  await page.unroute('**/models/town.glb');
  await page.route('**/models/town.glb', (route) => route.abort());
  await page.goto(url);
  await page.getByText('The town could not load. Try again or view the portfolio.').waitFor({ timeout: 60000 });
  await page.screenshot({ path: resolve(output, 'failure.png') });
  await page.unroute('**/models/town.glb');
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('.ocarina-entry button')?.disabled && document.querySelector('.ocarina-entry button')?.textContent === 'Enter town', null, { timeout: 60000 });
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.locator('#about-title').waitFor();
  results.push('Required-asset failure offers retry; retry recovers; portfolio remains accessible');
  const unexpectedErrors = errors.filter((error) => !error.includes('Could not load /models/town.glb: Failed to fetch'));
  assert.equal(unexpectedErrors.length, 0, unexpectedErrors.join('\n'));
  console.log(JSON.stringify({ results, requests, errors }, null, 2));
  writeFileSync(resolve(output, 'report.json'), JSON.stringify({ results, requests, errors }, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
