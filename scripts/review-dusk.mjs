import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const before = process.argv.includes('--before');
const output = resolve(root, 'preview/dusk-review', before ? 'before' : 'after');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const port = 57000 + Math.floor(Math.random() * 1000);
const production = process.argv.includes('--production');
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), ...(production ? ['preview'] : []), '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
let browser;
const report = { before, production, captures: [], checks: [] };
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await page.getByRole('button', { name: 'Enter town', exact: true }).click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  await page.locator('.world-guide-close').click();
  const teleport = async (x, z) => {
    await page.evaluate(([x, z]) => {
      window.__twilightPlayerPosition.current = { x, z };
      window.__twilightPlayerAnimation.object.parent.position.set(x, 0, z);
      document.querySelector('.world-view').focus();
    }, [x, z]);
    await page.waitForTimeout(1600);
  };
  const capture = async (name, x, z) => {
    await teleport(x, z);
    await page.screenshot({ path: resolve(output, `${name}.png`) });
    report.captures.push({ name, position: [x, z], ...(await page.evaluate(() => {
      const root = window.__twilightPlayerAnimation.object.parent.parent;
      const camera = root.children.find((child) => child.isOrthographicCamera);
      const direction = camera.position.clone(); camera.getWorldDirection(direction);
      return { render: window.__twilightRenderInfo, direction: direction.toArray(), sun: Boolean(root.getObjectByName('DuskSun')) };
    })) });
  };
  await capture('spawn', 0, 9.6);
  await capture('plaza', 0, 5.1);
  await capture('north-approach', -4.1, -8.5);
  await capture('north', -3.7, -12.4);
  await capture('north-east', 10, -12.5);
  await capture('north-west', -11, -12.5);
  // Sample the same eastern position used by the original baseline.
  await teleport(10, -12.5);
  const sample = await page.evaluate(async () => {
    let value = window.__twilightRenderInfo;
    let frames = 0;
    Object.defineProperty(window, '__twilightRenderInfo', { configurable: true, get: () => value, set: (next) => { value = next; frames++; } });
    const start = performance.now();
    await new Promise((done) => setTimeout(done, 3000));
    return { fps: frames / ((performance.now() - start) / 1000), ...value };
  });
  report.performance = sample;
  if (!before) {
    await teleport(-4.1, -5.8);
    const cameraStart = await page.evaluate(() => window.__twilightRenderInfo.camera);
    await page.keyboard.down('w');
    await page.waitForTimeout(2450);
    await page.keyboard.up('w');
    await page.waitForTimeout(800);
    assert.ok(await page.evaluate(() => window.__twilightPlayerPosition.current.z < -11));
    const cameraNorth = await page.evaluate(() => window.__twilightRenderInfo.camera);
    assert.ok(cameraNorth[1] < cameraStart[1] - 2);
    assert.equal(await page.evaluate(() => window.__twilightRenderInfo.moon), false);
    await page.keyboard.down('s');
    await page.waitForTimeout(2450);
    await page.keyboard.up('s');
    await page.waitForTimeout(800);
    assert.ok((await page.evaluate(() => window.__twilightRenderInfo.camera))[1] > cameraNorth[1] + 2);
    for (const boundary of [-2.5, -7, -10.5]) {
      await teleport(-4.1, boundary);
      const still = await page.evaluate(() => window.__twilightRenderInfo.camera);
      await page.waitForTimeout(800);
      const settled = await page.evaluate(() => window.__twilightRenderInfo.camera);
      assert.ok(Math.hypot(...still.map((value, i) => value - settled[i])) < 0.01);
    }
    const resources = await page.evaluate(() => ({ geometries: window.__twilightRenderInfo.geometries, textures: window.__twilightRenderInfo.textures }));
    assert.equal(resources.geometries, sample.geometries);
    assert.equal(resources.textures, sample.textures);
    report.checks.push('Northward walking reveals the horizon without interaction; southward walking reverses camera pitch; stationary boundary settles without jitter');
    await teleport(-3.7, -12.4);
    await page.getByText('Look at the moon', { exact: true }).waitFor();
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading'), null, { timeout: 60000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: resolve(output, 'moon-lookout.png') });
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__twilightRenderInfo.moon);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: resolve(output, 'lookout-return.png') });
    const saved = await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, camera: window.__twilightRenderInfo.camera }));
    await page.getByRole('button', { name: 'View portfolio', exact: true }).first().click();
    await page.getByRole('button', { name: 'Explore town', exact: true }).click();
    assert.equal(await page.locator('.ocarina-loading').count(), 0);
    await page.waitForTimeout(600);
    assert.deepEqual(await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current })), saved.position);
    const restored = await page.evaluate(() => window.__twilightRenderInfo.camera);
    assert.ok(Math.hypot(...restored.map((value, i) => value - saved.camera[i])) < 0.05);
    await teleport(-8.3, -3.32);
    await page.getByText('Enter observatory', { exact: true }).waitFor();
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo.scene === 'observatory' && !document.querySelector('.scene-loading'));
    await page.waitForTimeout(1500);
    assert.equal(await page.evaluate(() => Boolean(window.__twilightPlayerAnimation.object.parent.parent.getObjectByName('DuskAtmosphere'))), false);
    await page.screenshot({ path: resolve(output, 'interior.png') });
    await teleport(0, 2.35);
    await page.getByText('Exit observatory', { exact: true }).waitFor();
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo.scene === 'town' && !document.querySelector('.scene-loading'));
    report.checks.push('Moon stays interaction-only; lookout return, observatory loop, portfolio position and northern camera restoration pass');
  }
  await page.close();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await page.getByRole('button', { name: 'Enter town', exact: true }).tap();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  await page.locator('.world-guide-close').tap();
  await capture('mobile-plaza', 0, 5.1);
  await capture('mobile-north', -3.7, -12.4);
  if (!before) {
    await page.locator('.touch-joystick').waitFor();
    report.checks.push('Portrait touch HUD and player stay visible; no horizontal overflow');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  assert.deepEqual(errors, []);
  writeFileSync(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close(); server.kill();
}
