import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/ocarina-focus-review');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const port = 60000 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
let browser;
let release;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const gate = new Promise((done) => { release = done; });
  await page.route('**/models/town.glb', async (route) => { await gate; await route.continue(); });
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function() { return this.src.includes('song-of-time-success.ogg') ? Promise.resolve() : play.call(this); };
  });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.locator('.ocarina-loading').waitFor();
  await page.evaluate(() => {
    const input = document.createElement('input'); input.id = 'focus-review-input';
    document.querySelector('.ocarina-loading').append(input); input.focus();
  });
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 0);
  assert.equal(await page.locator('#focus-review-input').evaluate((input) => document.activeElement === input), true);
  await page.locator('#focus-review-input').evaluate((input) => input.remove());
  await page.getByRole('button', { name: 'Explore town', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Explore town', exact: true }).evaluate((button) => document.activeElement === button), true);

  const toggle = page.locator('.ocarina-mute');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(await toggle.evaluate((button) => document.activeElement === button), true);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 1);
  assert.equal(await page.locator('.ocarina-loading').evaluate((main) => document.activeElement === main), true);
  assert.equal(await toggle.evaluate((button) => button.matches(':focus-visible')), false);
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 2);

  await toggle.focus();
  await page.keyboard.press('Space');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await toggle.evaluate((button) => document.activeElement === button), true);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 3);
  assert.equal(await toggle.evaluate((button) => button.matches(':focus-visible')), false);
  await page.screenshot({ path: resolve(output, 'arrows-after-toggle.png') });

  await toggle.focus();
  await page.keyboard.press('Enter');
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 4);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowUp');
  assert.equal(await page.locator('.ocarina-note.complete').count(), 5);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.getByText('You played the Song of Time!').waitFor();
  assert.equal(await page.locator('.ocarina-note.complete').count(), 6);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'View portfolio', exact: true }).click();
  release();
  await page.locator('#about-title').waitFor();
  assert.deepEqual(errors, []);
  const checks = ['Click mute → arrow keys play immediately and remove toggle focus ring', 'Space and Enter still toggle sound with button focus retained', 'Mute changes preserve melody progress', 'Held arrows do not repeat', 'Focused inputs and navigation buttons remain unaffected', 'Song completion and portfolio exit still work'];
  writeFileSync(resolve(output, 'report.json'), JSON.stringify({ checks, errors }, null, 2));
  console.log(JSON.stringify({ checks, errors }, null, 2));
} finally {
  release?.(); await browser?.close(); server.kill();
}
