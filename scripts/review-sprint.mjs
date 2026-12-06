import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/sprint-review');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const port = 58000 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
let browser;
const checks = [];
const speeds = [];
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const position = () => page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  const still = async () => {
    const start = await position(); await page.waitForTimeout(250); assert.deepEqual(await position(), start);
  };
  const teleport = async (x = 0, z = 9.6) => {
    await page.evaluate(([x, z]) => {
      window.__twilightPlayerPosition.current = { x, z };
      window.__twilightPlayerAnimation.object.parent.position.set(x, 0, z);
      document.querySelector('.world-view').focus();
    }, [x, z]);
  };
  // Compare displacement against the controller's clamped frame time, rather
  // than wall-clock intervals that fluctuate with browser rendering load.
  const measure = async (label, expected) => {
    const result = await page.evaluate(() => new Promise((resolve) => {
      let previous = { ...window.__twilightPlayerPosition.current };
      let time = window.__twilightPlayerAnimation.mixer.time;
      let distance = 0; let walkingDistance = 0; let frames = 0;
      function frame() {
        const next = window.__twilightPlayerPosition.current;
        const nextTime = window.__twilightPlayerAnimation.mixer.time;
        distance += Math.hypot(next.x - previous.x, next.z - previous.z);
        walkingDistance += 3 * Math.min(0.033, Math.max(0, nextTime - time));
        previous = { ...next }; time = nextTime;
        if (++frames < 12) requestAnimationFrame(frame);
        else resolve({ multiplier: distance / walkingDistance, timeScale: window.__twilightPlayerAnimation.walk.timeScale });
      }
      requestAnimationFrame(frame);
    }));
    assert.ok(Math.abs(result.multiplier - expected) < 0.03, `${label}: ${JSON.stringify(result)}`);
    speeds.push({ label, ...result });
    return result;
  };
  await page.goto(url);
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await page.locator('.ocarina-loading').focus();
  await page.keyboard.down('ShiftLeft'); await page.keyboard.down('w');
  await still();
  await page.keyboard.up('w'); await page.keyboard.up('ShiftLeft');
  await page.getByRole('button', { name: 'Enter town', exact: true }).click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  assert.match(await page.locator('.keyboard-guide').textContent(), /Hold Shift to sprint/);
  await page.locator('.world-guide-close').click();
  await teleport();
  await page.keyboard.down('ShiftLeft'); await still(); await page.keyboard.up('ShiftLeft');
  await page.keyboard.down('w');
  const walk = await measure('normal walk', 1);
  await teleport();
  await page.keyboard.down('ShiftLeft');
  const sprint = await measure('left Shift sprint', 2);
  assert.ok(sprint.timeScale > walk.timeScale * 1.8);
  await page.screenshot({ path: resolve(output, 'sprinting.png') });
  await teleport();
  await page.keyboard.down('ShiftRight'); await page.keyboard.up('ShiftLeft');
  await measure('right Shift remains held after left release', 2);
  await teleport();
  await page.keyboard.up('ShiftRight');
  await measure('immediate return to walking after Shift release', 1);
  await page.keyboard.up('w');
  await teleport();
  await page.keyboard.down('ShiftRight'); await page.keyboard.down('w'); await page.keyboard.down('d');
  await measure('diagonal sprint', 2);
  await page.keyboard.up('d'); await page.keyboard.up('w'); await page.keyboard.up('ShiftRight');
  await page.waitForTimeout(700);
  assert.equal(await page.evaluate(() => window.__twilightPlayerAnimation.walk.getEffectiveWeight()), 0);
  assert.equal(await page.evaluate(() => window.__twilightPlayerAnimation.idle.getEffectiveWeight()), 1);
  checks.push('Loading lock; Shift alone idle; either/both Shift keys; exact 2× speed; normalized diagonal; release restores speed; faster animation returns to idle');

  for (const [name, z, limit] of [['fountain', 5.5, 3.13], ['clock wall', -1.5, -2.08]]) {
    await teleport(0, z);
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('w');
    await page.waitForTimeout(900);
    assert.ok((await position()).z >= limit - 1e-9, name);
    await still();
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => window.__twilightPlayerAnimation.walk.getEffectiveWeight()), 0);
    await page.keyboard.up('w'); await page.keyboard.up('ShiftLeft');
  }
  checks.push('Sprinting stops against the fountain and clock wall and blends to idle while blocked');

  await teleport();
  await page.evaluate(() => {
    const input = document.createElement('input'); input.id = 'sprint-typing';
    input.style.cssText = 'position:fixed;top:0;left:0;z-index:100';
    input.addEventListener('keydown', (event) => { if (event.key === 'Shift') input.dataset.shiftPrevented = String(event.defaultPrevented); });
    document.body.append(input); input.focus();
  });
  await page.keyboard.down('ShiftLeft'); await page.keyboard.press('A');
  assert.equal(await page.locator('#sprint-typing').inputValue(), 'A');
  assert.equal(await page.locator('#sprint-typing').getAttribute('data-shift-prevented'), 'false');
  await still();
  await page.evaluate(() => document.getElementById('sprint-typing').remove());
  await teleport();
  await page.keyboard.down('w'); await measure('typing focus cleared held Shift', 1);
  await page.keyboard.up('w'); await page.keyboard.up('ShiftLeft');
  checks.push('Focused input keeps normal Shift typing and clears held movement/sprint');

  for (const mode of ['blur', 'hidden', 'portfolio']) {
    await teleport();
    await page.keyboard.down('ShiftLeft'); await page.keyboard.down('w');
    await page.waitForTimeout(100);
    if (mode === 'portfolio') {
      await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
      await page.locator('#about-title').waitFor();
      const saved = await position();
      await page.getByRole('button', { name: 'Explore town', exact: true }).click();
      assert.equal(await page.locator('.ocarina-loading').count(), 0);
      assert.deepEqual(await position(), saved);
    } else if (mode === 'blur') {
      await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await still();
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    } else {
      await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await still();
      await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
    }
    await page.evaluate(() => {
      document.querySelector('.world-view').focus();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', code: 'ShiftLeft', repeat: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', repeat: true }));
    });
    await still();
    await page.keyboard.up('w'); await page.keyboard.up('ShiftLeft');
    await teleport(); await page.keyboard.down('w'); await measure(`normal after ${mode}`, 1); await page.keyboard.up('w');
  }
  checks.push('Blur, tab hiding, and portfolio navigation clear both movement and sprint; repeats do not revive them; saved position and warm return remain intact');

  for (const [kind, x, z, prompt] of [['dialog', 0, 3.55, 'About'], ['lookout', -3.7, -12.4, 'Look at the moon']]) {
    await teleport(x, z);
    if (kind === 'lookout') await page.getByText(prompt, { exact: true }).waitFor();
    else await page.locator('.interaction-prompt').waitFor();
    await page.keyboard.press('e');
    if (kind === 'dialog') await page.getByRole('dialog').waitFor();
    else await page.locator('.lookout-controls').waitFor();
    await page.keyboard.down('ShiftRight'); await page.keyboard.down('w'); await still();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100); await still();
    await page.keyboard.up('w'); await page.keyboard.up('ShiftRight');
  }
  checks.push('Dialogs and lookout lock sprint/movement and discard held keys on exit');
  await page.close();

  page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await page.getByRole('button', { name: 'Enter town', exact: true }).tap();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  await page.locator('.world-guide-close').tap();
  await teleport();
  const stick = await page.locator('.touch-joystick').boundingBox();
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
  await page.mouse.down();
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height * 0.15);
  await measure('mobile joystick retains walking speed', 1);
  await page.mouse.up();
  await still();
  assert.equal(await page.getByRole('button', { name: /sprint/i }).count(), 0);
  checks.push('Mobile joystick retains walking speed and release behavior; no mobile sprint button');
  assert.deepEqual(errors, []);
  writeFileSync(resolve(output, 'report.json'), JSON.stringify({ checks, speeds, errors }, null, 2));
  console.log(JSON.stringify({ checks, speeds, errors }, null, 2));
} finally {
  await browser?.close(); server.kill();
}
