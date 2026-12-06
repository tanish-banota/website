import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/ocarina-mobile-review');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
const port = 56000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}/`;
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
const checks = [];
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({ isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await context.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() {
      return this.src.includes('song-of-time-success.ogg') ? Promise.resolve() : play.call(this);
    };
  });
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932], [844, 390]]) {
    const page = await context.newPage();
    await page.setViewportSize({ width, height });
    let release;
    const gate = new Promise((done) => { release = done; });
    await page.route('**/models/town.glb', async (route) => { await gate; await route.continue(); });
    await page.goto(url);
    await page.getByText('Tap the controls below · Follow the highlighted note').waitFor();
    const geometry = await page.evaluate(() => [...document.querySelectorAll('.ocarina-note, .ocarina-key')].map((button) => {
      const box = button.getBoundingClientRect();
      const arrow = button.querySelector('svg').getBoundingClientRect();
      return { width: box.width, height: box.height, arrowWidth: arrow.width, arrowHeight: arrow.height,
        offsetX: arrow.x + arrow.width / 2 - box.x - box.width / 2,
        offsetY: arrow.y + arrow.height / 2 - box.y - box.height / 2 };
    }));
    assert.equal(geometry.length, 9);
    for (const box of geometry) {
      assert.ok(box.width >= 44 && box.height >= 44);
      assert.equal(box.width, box.height);
      assert.equal(box.arrowWidth, 24);
      assert.equal(box.arrowHeight, 24);
      assert.ok(Math.abs(box.offsetX) < 0.5 && Math.abs(box.offsetY) < 0.5);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: resolve(output, `${width}x${height}.png`), fullPage: true });
    await page.getByRole('button', { name: 'Mute ocarina', exact: true }).tap();
    await page.getByRole('button', { name: 'Play right note', exact: true }).tap();
    assert.equal(await page.locator('.ocarina-note.complete').count(), 1);
    await page.getByRole('button', { name: 'Play left note', exact: true }).tap();
    assert.equal(await page.locator('.ocarina-note.complete').count(), 0);
    for (const [index, direction] of ['right', 'up', 'left', 'right', 'up', 'left'].entries()) {
      await page.getByRole('button', { name: `Play ${direction} note`, exact: true }).tap();
      assert.equal(await page.locator('.ocarina-note.complete').count(), index + 1);
    }
    await page.getByText('You played the Song of Time!').waitFor();
    assert.equal(await page.locator('.ocarina-key:disabled').count(), 3);
    await page.getByRole('button', { name: 'View portfolio', exact: true }).first().tap();
    release();
    await page.locator('#about-title').waitFor();
    checks.push({ viewport: `${width}x${height}`, touchSequence: true, wrongNoteReset: true, centered24pxArrows: true, minimum44pxTargets: true });
    await page.close();
  }
  writeFileSync(resolve(output, 'report.json'), JSON.stringify(checks, null, 2));
  console.log(JSON.stringify(checks, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
