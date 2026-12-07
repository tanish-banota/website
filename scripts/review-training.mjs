import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const exporting = process.argv.includes('--export');
const output = resolve(root, 'preview/training-review');
mkdirSync(output, { recursive: true });
const port = 63000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), ...(exporting ? [] : ['preview']), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' });
const expectedText = 'I’m a huge fan of exercise. I started taekwondo when I was around 10 and did it for about eight years, right up until I left for college. Around that time, I started getting into weightlifting, and getting a good workout in has become a great way to relieve stress. I’m still proud that my first-ever bench press was 100 pounds. I try to train three times a week, and I enjoy it most with a friend (although our efficiency drops like crazy lmao).';
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  if (exporting) {
    const page = await browser.newPage();
    await page.goto(`${url}&asset-export=town`);
    await page.waitForFunction(() => Boolean(window.__twilightTownKit));
    const base64 = await page.evaluate(() => import('/src/world/exportAssets.ts').then((module) => module.exportKit('Town')));
    const buffer = Buffer.from(base64, 'base64');
    assert.equal(buffer.toString('ascii', 0, 4), 'glTF');
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
    for (const name of ['TrainingGrounds', 'PracticeDummy', 'TrainingRack', 'TrainingWeights', 'TownHall', 'FountainCrest', 'NorthLookout']) assert.ok(json.nodes.some((node) => node.name === name), name);
    assert.ok(!json.nodes.some((node) => node.name === 'FountainWater' || node.name === 'LookoutMoon'));
    writeFileSync(resolve(root, 'public/models/town.glb'), buffer);
    console.log(`Exported town.glb (${buffer.length} bytes) through existing exportKit; landmark groups retained.`);
  } else {
    const buffer = readFileSync(resolve(root, 'dist/models/town.glb'));
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
    assert.equal(json.nodes.filter((node) => node.name === 'TrainingGrounds').length, 1, 'production has one training area');
    const checks = []; const errors = [];
    for (const mobile of [false, true]) {
      const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
      const page = await context.newPage();
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(url);
      await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
      await page.getByRole('button', { name: 'Enter town', exact: true }).click();
      await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
      await page.getByRole('button', { name: 'Close town guide' }).click();
      const place = async (x, z) => {
        await page.evaluate(([x, z]) => { window.__twilightPlayerPosition.current = { x, z }; window.__twilightPlayerAnimation.object.parent.position.set(x, 0, z); document.querySelector('.world-view').focus(); }, [x, z]);
        await page.waitForTimeout(450);
      };
      await place(6.5, 0.65);
      await page.getByText('Enter house', { exact: true }).waitFor();
      await place(6.5, 1.65);
      await page.keyboard.down('d');
      await page.waitForFunction(() => window.__twilightPlayerPosition.current.x > 9.7, null, { timeout: 10000 });
      await page.keyboard.up('d');
      assert.ok(await page.evaluate(() => window.__twilightPlayerPosition.current.x > 9.7), 'walk from town hall around entrance');
      await place(8.5, 2.6);
      await page.screenshot({ path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-placement.png`) });
      await place(11.24, -0.54);
      await page.getByText('Training Grounds', { exact: true }).waitFor();
      if (!mobile && process.argv.includes('--rack-motion')) {
        await place(10.55, -0.54); // Keep Link beside the rack so joints stay visible.
        for (const direction of ['w', 's']) {
          await page.keyboard.down(direction);
          for (let frame = 0; frame < 3; frame++) {
            await page.waitForTimeout(90);
            await page.screenshot({ path: resolve(output, `rack-motion-${direction}-${frame}.png`) });
          }
          await page.keyboard.up(direction);
        }
        await place(11.24, -0.54);
      }
      await page.screenshot({ path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-training.png`) });
      assert.equal(await page.locator('.interaction-prompt').count(), 1);
      const saved = await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y }));
      if (mobile) await page.getByRole('button', { name: 'Interact', exact: true }).tap();
      else await page.keyboard.press('e');
      await page.getByRole('heading', { name: 'Training Grounds', exact: true }).waitFor();
      assert.equal((await page.locator('.dialog-body p').allTextContents()).join(' '), expectedText);
      await page.keyboard.down('Shift'); await page.keyboard.down('w'); await page.waitForTimeout(200);
      assert.deepEqual(await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y })), saved);
      await page.screenshot({ path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-panel.png`) });
      const body = await page.locator('.project-dialog').evaluate((dialog) => ({ width: dialog.getBoundingClientRect().width, viewport: innerWidth, scroll: dialog.scrollHeight, height: dialog.clientHeight }));
      assert.ok(body.width <= body.viewport);
      if (mobile) await page.getByRole('button', { name: 'Close panel' }).tap(); else await page.keyboard.press('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'detached' });
      await page.waitForTimeout(200);
      assert.deepEqual(await page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y })), saved);
      await page.keyboard.up('w'); await page.keyboard.up('Shift');
      await page.locator('.world-view').focus();
      await page.keyboard.down('s'); await page.waitForTimeout(200); await page.keyboard.up('s');
      assert.ok(await page.evaluate((z) => window.__twilightPlayerPosition.current.z > z + 0.35, saved.position.z), 'controls restored');
      const left = await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
      await page.getByRole('button', { name: 'View portfolio', exact: true }).click();
      await page.getByRole('button', { name: 'Explore town', exact: true }).click();
      assert.equal(await page.locator('.ocarina-loading').count(), 0);
      assert.deepEqual(await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current })), left);
      checks.push(`${mobile ? 'Mobile' : 'Desktop'}: production placement, town hall approach, unique prompt, exact text, movement/facing lock, close/escape, controls resume, warm portfolio return`);
      await context.close();
    }
    assert.deepEqual(errors, []);
    writeFileSync(resolve(output, 'report.json'), JSON.stringify({ checks, errors }, null, 2));
    console.log(checks.join('\n'));
  }
} finally { await browser?.close(); server.kill(); }
