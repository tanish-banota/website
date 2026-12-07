import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'preview/house-review'); mkdirSync(output, { recursive: true });
const exporting = process.argv.includes('--export');
const port = 63000 + Math.floor(Math.random() * 1000);
const url = `http://127.0.0.1:${port}/?diagnostics=1`;
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), ...(exporting ? [] : ['preview']), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' });
const results = []; let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  if (exporting) {
    const page = await browser.newPage(); await page.goto(`${url}&asset-export=house`);
    await page.waitForFunction(() => Boolean(window.__twilightHouseKit));
    const base64 = await page.evaluate(() => import('/src/world/exportAssets.ts').then((module) => module.exportKit('House')));
    const buffer = Buffer.from(base64, 'base64');
    const json = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)));
    for (const name of ['HouseInterior', 'MusicCorner', 'Cello', 'MusicStand', 'GamingMonitor', 'ExperienceTimeline', 'OpenJournal', 'HouseExit']) assert.ok(json.nodes.some((node) => node.name === name), name);
    writeFileSync(resolve(root, 'public/models/house.glb'), buffer);
    console.log(`House source exported through existing exportKit: ${buffer.length} bytes.`);
  } else {
    const errors = [];
    const boot = async (page) => {
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto(url);
      await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
      await page.getByRole('button', { name: 'Enter town', exact: true }).click();
      await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
      await page.getByRole('button', { name: 'Close town guide' }).click();
    };
    const place = async (page, x, z, label) => {
      await page.evaluate(([x, z]) => { window.__twilightPlayerPosition.current = { x, z }; window.__twilightPlayerAnimation.object.parent.position.set(x, 0, z); document.querySelector('.world-view').focus(); }, [x, z]);
      if (label) await page.getByText(label, { exact: true }).waitFor();
      await page.waitForTimeout(150);
    };
    const inside = (page, scene) => page.waitForFunction((scene) => window.__twilightRenderInfo?.scene === scene && !document.querySelector('.destination-pending, .scene-loading, .scene-fade.cover, .scene-fade.reveal'), scene, { timeout: 60000 });
    const state = (page) => page.evaluate(() => ({ position: { ...window.__twilightPlayerPosition.current }, facing: window.__twilightPlayerAnimation.object.parent.rotation.y, scene: window.__twilightRenderInfo.scene }));
    const rows = (page, selector) => page.locator(selector).evaluateAll((rows) => rows.map((row) => ({ role: row.querySelector('h3').textContent, meta: row.querySelector('.experience-meta').textContent, details: [...row.querySelectorAll('li')].map((li) => li.textContent) })));
    for (const mobile of [false, true]) {
      const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference' });
      const page = await context.newPage(); let requests = 0;
      page.on('request', (request) => { if (request.url().includes('/models/house.glb')) requests++; });
      await boot(page);
      await page.waitForFunction(() => window.__twilightDestinationStatus?.house === 'ready', null, { timeout: 60000 });
      assert.equal(requests, 1, 'house prepares in background before the door is used');
      const instanceId = () => page.evaluate(() => window.__twilightPlayerAnimation.object.parent.parent.getObjectByName('Prepared-house').children[0].uuid);
      const preparedInstance = await instanceId();
      const activate = async () => mobile ? page.getByRole('button', { name: 'Interact', exact: true }).tap() : page.keyboard.press('e');
      await place(page, 6.5, 0.65, 'Enter house');
      await activate(); await inside(page, 'house');
      assert.deepEqual((await state(page)).position, { x: 0, z: 1.5 });
      assert.equal((await state(page)).facing, Math.PI);
      await page.waitForTimeout(350);
      await page.screenshot({ path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-interior.png`) });
      let experience;
      for (const [x, z, label, copy] of [[-2.65, -0.55, 'Music & Cello', 'More about my time playing cello and the music I love is coming soon.'], [2.65, -0.55, 'Games', 'Favorite games and what I’m currently playing are coming soon.'], [0, -1.3, 'Experience', null]]) {
        await place(page, x, z, label);
        const before = await state(page); await activate();
        await page.getByRole('heading', { name: label, exact: true }).waitFor();
        if (copy) assert.equal(await page.locator('.dialog-body').textContent(), copy);
        else experience = await rows(page, '.dialog-experience section');
        await page.keyboard.down('Shift'); await page.keyboard.down('w'); await page.waitForTimeout(150);
        assert.deepEqual(await state(page), before);
        await page.screenshot({ path: resolve(output, `${mobile ? 'mobile' : 'desktop'}-${label === 'Experience' ? 'experience' : label === 'Games' ? 'games' : 'music'}.png`) });
        if (mobile) await page.getByRole('button', { name: 'Close panel' }).tap(); else await page.keyboard.press('Escape');
        await page.locator('dialog[open]').waitFor({ state: 'detached' });
        await page.waitForTimeout(150); assert.deepEqual(await state(page), before);
        await page.keyboard.up('w'); await page.keyboard.up('Shift');
      }
      await place(page, 0, 0);
      if (mobile) {
        const joystick = page.getByRole('button', { name: 'Move with joystick' }); const box = await joystick.boundingBox();
        await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForFunction(() => window.__twilightPlayerPosition.current.x > 0.25, null, { timeout: 5000 });
        await page.mouse.up();
      } else {
        await page.keyboard.down('Shift'); await page.keyboard.down('a');
        try { await page.waitForFunction(() => window.__twilightPlayerPosition.current.x < -0.5, null, { timeout: 5000 }); }
        catch (error) { console.log(await page.evaluate(() => ({ active: document.activeElement?.outerHTML.slice(0, 150), classes: document.querySelector('.world-view').className, state: window.__twilightRenderInfo }))); throw error; }
        await page.keyboard.up('a'); await page.keyboard.up('Shift');
      }
      assert.notEqual((await state(page)).position.x, 0, 'keyboard/joystick navigates room');
      const saved = await state(page);
      await page.getByRole('button', { name: 'View portfolio', exact: true }).click();
      assert.deepEqual(await rows(page, '.experience-row'), experience, 'journal uses identical roles, dates and accomplishments');
      await page.waitForTimeout(400);
      const pausedFrames = await page.evaluate(() => window.__twilightWork.filter((event) => event.name === 'renderer.submit').length);
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => window.__twilightWork.filter((event) => event.name === 'renderer.submit').length), pausedFrames, 'no background render loop behind portfolio');
      await page.getByRole('button', { name: 'Explore town', exact: true }).click();
      assert.equal(await page.locator('.ocarina-loading').count(), 0);
      await page.waitForTimeout(150); assert.deepEqual(await state(page), saved);
      const resources = [];
      for (let visit = 0; visit < 3; visit++) {
        await place(page, 0, 3.05, 'Exit house'); await activate(); await inside(page, 'town');
        assert.deepEqual((await state(page)).position, { x: 6.5, z: 1.55 }); assert.equal((await state(page)).facing, 0);
        assert.equal(await page.getByText('Enter house', { exact: true }).count(), 0, 'no immediate reentry trigger');
        await place(page, 6.5, 0.65, 'Enter house'); await activate(); await inside(page, 'house');
        resources.push(await page.evaluate(() => ({ geometries: window.__twilightRenderInfo.geometries, textures: window.__twilightRenderInfo.textures })));
        assert.equal(await instanceId(), preparedInstance, 'repeat entry keeps the actual prepared model instance');
      }
      assert.deepEqual(resources[1], resources[2], 'resource counts stabilize across visits');
      assert.equal(requests, 1, 'repeat entry reuses one asset request');
      assert.equal(await page.locator('canvas').count(), 1);
      results.push(`${mobile ? 'Mobile/reduced motion' : 'Desktop'}: cold/warm entry, inward spawn, three displays, exact copy/experience parity, panel locks, navigation, saved scene/facing, repeated exits and one asset/canvas`);
      await context.close();
    }
    // Held download: exterior and cancellation remain usable; a late completion cannot enter.
    const context = await browser.newContext(); const page = await context.newPage();
    let release; const gate = new Promise((done) => { release = done; });
    await page.route('**/models/house.glb', async (route) => { await gate; await route.continue(); });
    await boot(page); await place(page, 6.5, 0.65, 'Enter house'); await page.keyboard.press('e');
    await page.getByText('Preparing the house…', { exact: true }).waitFor();
    assert.equal((await state(page)).scene, 'town');
    const held = await state(page); await page.keyboard.down('w'); await page.waitForTimeout(150); await page.keyboard.up('w'); assert.deepEqual(await state(page), held);
    await page.keyboard.press('Escape');
    await place(page, 6.5, 0.65, 'Enter house'); await page.keyboard.press('e');
    await page.getByText('Preparing the house…', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'View portfolio', exact: true }).click(); release();
    await page.waitForFunction(() => window.__twilightDestinationStatus.house === 'ready', null, { timeout: 60000 });
    await page.getByRole('button', { name: 'Explore town', exact: true }).click();
    assert.equal((await state(page)).scene, 'town');
    await place(page, 6.5, 0.65, 'Enter house'); await page.keyboard.press('e'); await inside(page, 'house');
    results.push('Held download retains exterior, locks inputs, supports Escape and portfolio cancellation, and reuses preparation on return');
    await context.close();
    // Required interior failure leaves the exterior visible and retry recovers.
    const failedContext = await browser.newContext(); const failed = await failedContext.newPage();
    let broken = true;
    await failed.route('**/models/house.glb', (route) => broken ? route.abort() : route.continue());
    await boot(failed); await place(failed, 6.5, 0.65, 'Enter house'); await failed.keyboard.press('e');
    await failed.getByText('The house could not be prepared.', { exact: true }).waitFor(); assert.equal((await state(failed)).scene, 'town');
    broken = false; await failed.getByRole('button', { name: 'Try again', exact: true }).click(); await inside(failed, 'house');
    results.push('House asset failure retains town and recovers via the existing retry flow');
    await failedContext.close();
    assert.deepEqual(errors.filter((error) => !error.includes('Could not load /models/house.glb')), []);
    writeFileSync(resolve(output, 'report.json'), JSON.stringify({ results, errors }, null, 2)); console.log(results.join('\n'));
  }
} finally { await browser?.close(); server.kill(); }
