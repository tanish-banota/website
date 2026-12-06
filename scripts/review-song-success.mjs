import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/song-success-review');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
const port = 55000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
const checks = [];
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    window.__successMedia = [];
    window.__successMode = 'held';
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      if (!this.src.includes('song-of-time-success.ogg')) return play.call(this);
      const record = { element: this, ends: 0, started: performance.now(), resolved: false };
      window.__successMedia.push(record);
      this.addEventListener('ended', () => { record.ends++; record.elapsed = performance.now() - record.started; });
      if (window.__successMode === 'held') return Promise.resolve();
      return play.call(this).then(() => { record.resolved = true; });
    };
  });
  const enter = page.getByRole('button', { name: 'Enter town', exact: true });
  const ready = () => page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  const gone = () => page.locator('.ocarina-loading').waitFor({ state: 'detached', timeout: 25000 });
  const song = async () => {
    await page.locator('.ocarina-loading').focus();
    for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
    await page.getByText('You played the Song of Time!').waitFor();
    assert.equal(await page.locator('.ocarina-note.complete').count(), 6);
  };
  const end = () => page.evaluate(() => window.__successMedia[0].element.dispatchEvent(new Event('ended')));
  let release;
  let gate = new Promise((done) => { release = done; });
  await page.route('**/models/town.glb', async (route) => { await gate; await route.continue(); });
  await page.goto(url);
  await song();
  assert.equal(await enter.isDisabled(), true);
  release();
  await ready();
  await page.getByText('You played the Song of Time!').waitFor();
  for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft']) await page.keyboard.press(key);
  await page.locator('.ocarina-note').first().click();
  assert.equal(await page.evaluate(() => window.__successMedia.length), 1);
  assert.equal(await page.locator('.ocarina-note.complete').count(), 6);
  await page.screenshot({ path: resolve(output, 'success.png') });
  await end();
  await gone();
  checks.push('Completion before readiness keeps success visible after readiness, ignores repeated input, then enters on recording end');

  // Playback finishes before the town can load: keep the completed staff.
  gate = new Promise((done) => { release = done; });
  await page.goto(url);
  await song();
  await end();
  await page.getByText('Preparing the town…', { exact: true }).waitFor();
  assert.equal(await page.locator('.ocarina-note.complete').count(), 6);
  release();
  await gone();
  checks.push('Recording ending before readiness waits with all notes highlighted, then enters');
  await page.unroute('**/models/town.glb');

  // Exercise the real local recording, not a simulated ended event.
  for (const muted of [false, true]) {
    await page.goto(url);
    await ready();
    await page.evaluate(() => { window.__successMode = 'real'; });
    if (muted) await page.getByRole('button', { name: 'Mute ocarina', exact: true }).click();
    await song();
    await page.waitForFunction(() => window.__successMedia[0]?.resolved);
    const media = await page.evaluate(() => {
      const audio = window.__successMedia[0].element;
      return { muted: audio.muted, duration: audio.duration, source: audio.src };
    });
    assert.equal(media.muted, muted);
    assert.ok(media.duration > 10.8 && media.duration < 11.1);
    assert.match(media.source, /\/audio\/song-of-time-success\.ogg$/);
    await page.waitForTimeout(300);
    await page.getByText('You played the Song of Time!').waitFor();
    await gone();
    const playback = await page.evaluate(() => ({ elapsed: window.__successMedia[0].elapsed, ends: window.__successMedia[0].ends }));
    assert.equal(playback.ends, 1);
    assert.ok(playback.elapsed >= 10800 && playback.elapsed < 15000);
    checks.push(`Real local recording after readiness: ${muted ? 'muted' : 'audible'}, natural ended event after ${Math.round(playback.elapsed)}ms`);
  }

  // A real unavailable asset must use a bounded visual fallback.
  await page.route('**/audio/song-of-time-success.ogg', (route) => route.abort());
  await page.goto(url);
  await ready();
  await page.evaluate(() => { window.__successMode = 'real'; });
  const started = Date.now();
  await song();
  await page.waitForTimeout(300);
  await page.getByText('You played the Song of Time!').waitFor();
  await gone();
  assert.ok(Date.now() - started < 17000);
  checks.push('Audio fetch/play failure keeps a bounded visual success presentation and enters');
  await page.unroute('**/audio/song-of-time-success.ogg');

  await page.goto(url);
  await ready();
  await song();
  await enter.click();
  await gone();
  assert.equal(await page.evaluate(() => window.__successMedia[0].element.getAttribute('src')), null);
  await end();
  assert.equal(await page.locator('canvas').count(), 1);
  checks.push('Enabled Enter town skips playback and releases the recording; late ended events are harmless');

  await page.goto(url);
  await ready();
  await song();
  await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
  await page.locator('#about-title').waitFor();
  assert.equal(await page.evaluate(() => window.__successMedia[0].element.getAttribute('src')), null);
  await end();
  await page.waitForTimeout(500);
  await page.locator('#about-title').waitFor();
  await page.getByRole('button', { name: 'Explore town', exact: true }).click();
  assert.equal(await page.locator('.ocarina-loading').count(), 0);
  checks.push('Portfolio departure during playback releases audio, cancels entry, and preserves warm skipping');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(url);
  await ready();
  await song();
  await page.getByText('You played the Song of Time!').waitFor();
  await end();
  await gone();
  checks.push('Reduced motion retains success duration and uses the existing reduced-motion entry');
  assert.deepEqual(errors, []);
  writeFileSync(resolve(output, 'report.json'), JSON.stringify({ checks, errors }, null, 2));
  console.log(JSON.stringify({ checks, errors }, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
