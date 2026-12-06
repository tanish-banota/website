import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { readdir, stat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
async function enterTown(page) {
  const button = page.getByRole('button', { name: 'Enter town', exact: true });
  await button.waitFor();
  await page.waitForFunction(() => !document.querySelector('.ocarina-entry button')?.disabled, null, { timeout: 60000 });
  await button.click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
}
const browserPath = process.env.TWILIGHT_BROWSER || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(existsSync);
if (!browserPath) throw new Error('Set TWILIGHT_BROWSER to Edge or Chrome');
if (process.argv.includes('--baseline')) {
  await productionBaseline();
  process.exit(0);
}
const base = process.env.TWILIGHT_URL || 'http://127.0.0.1:5173/';
const output = resolve(root, 'preview', process.argv.includes('--final') ? 'final-review/loading' : 'loading-review');
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ executablePath: browserPath, headless: true });
if (process.argv.includes('--motion')) {
  try { await motionReview(); } finally { await browser.close(); }
  process.exit(0);
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let characterRequests = 0;
  let moonRequests = 0;
  page.on('request', (request) => { if (request.url().includes('toon_link_animated.glb')) characterRequests++; });
  page.on('request', (request) => { if (request.url().includes('majoras-moon.glb')) moonRequests++; });
  await page.route('**/models/toon_link_animated.glb', async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await page.route('**/models/majoras-moon.glb', async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await page.goto(`${base}?diagnostics=1`);
  await page.getByRole('heading', { name: 'Song of Time' }).waitFor();
  await page.waitForFunction(() => Boolean(window.__twilightPlayerPosition));
  const loadingPosition = await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  await page.keyboard.down('w');
  await page.waitForTimeout(150);
  await page.keyboard.up('w');
  assert.deepEqual(await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current })), loadingPosition);
  assert.equal(await page.evaluate(() => Boolean(window.__twilightRuntimeAsset?.parent.getObjectByName('PlayerFallback'))), false);
  await page.screenshot({ path: resolve(output, 'character-loading.png') });
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true);
  await enterTown(page);
  await page.waitForFunction(() => !document.querySelector('.scene-loading'));
  assert.equal(await page.locator('.asset-loading').count(), 0);
  assert.equal(await page.evaluate(() => Boolean(window.__twilightRuntimeAsset?.parent.getObjectByName('LinkVisual'))), true);
  const firstInstance = await page.evaluate(() => {
    const visual = window.__twilightRuntimeAsset.parent.getObjectByName('LinkVisual');
    const meshes = [];
    visual.traverse((object) => { if (object.type === 'SkinnedMesh') meshes.push(object); });
    const skeletons = [...new Set(meshes.map((mesh) => mesh.skeleton))];
    const animation = window.__twilightPlayerAnimation;
    const record = { meshes, skeletons, disposed: 0, stops: 0, uncaches: 0, correctRoot: false };
    const originalStop = animation.mixer.stopAllAction.bind(animation.mixer);
    animation.mixer.stopAllAction = () => { record.stops++; return originalStop(); };
    const originalUncache = animation.mixer.uncacheRoot.bind(animation.mixer);
    animation.mixer.uncacheRoot = (root) => {
      record.uncaches++;
      record.correctRoot = root === animation.root;
      return originalUncache(root);
    };
    for (const skeleton of skeletons) {
      const original = skeleton.dispose.bind(skeleton);
      skeleton.dispose = () => { record.disposed++; original(); };
    }
    window.__characterLifecycleReview = record;
    return { skinnedMeshes: meshes.length, skeletons: skeletons.length };
  });
  assert.equal(firstInstance.skinnedMeshes, 17);
  await page.evaluate(() => {
    const original = new Map();
    window.__twilightRuntimeAsset.traverse((object) => original.set(object, object.visible));
    window.__townVisibilityReview = original;
  });
  await page.screenshot({ path: resolve(output, 'town.png') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(() => {
    const root = window.__twilightRuntimeAsset.parent;
    const shoot = root.getObjectByName('AmbientFoliage').children[0];
    const ripple = root.getObjectByName('FountainWater').children.at(-1).children[0];
    return { x: shoot.rotation.x, z: shoot.rotation.z, scale: ripple.scale.x, opacity: ripple.material.opacity };
  }), { x: 0, z: 0, scale: 1, opacity: 0.42 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => {
    const root = window.__twilightRuntimeAsset.parent;
    const shoot = root.getObjectByName('AmbientFoliage').children[0];
    const ripple = root.getObjectByName('FountainWater').children.at(-1).children[0];
    return shoot.rotation.x !== 0 && ripple.scale.x !== 1;
  }), true, 'water and foliage did not resume after reduced motion changed');

  await page.evaluate(() => { window.__twilightPlayerPosition.current = { x: -3.7, z: -12.4 }; });
  await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.locator('.lookout-controls').waitFor();
  await page.getByText('Loading the moon… You can return to town at any time.').waitFor();
  assert.equal(await page.evaluate(() => Boolean(window.__twilightRenderInfo?.moon)), false);
  await page.screenshot({ path: resolve(output, 'moon-loading.png') });
  await page.waitForFunction(() => Boolean(window.__twilightRenderInfo?.moon));
  await page.waitForFunction(() => !document.querySelector('.moon-loading'));
  await page.screenshot({ path: resolve(output, 'moon.png') });
  await page.evaluate(() => {
    const town = window.__twilightRuntimeAsset;
    const moon = town.parent.getObjectByName('LookoutMoon');
    let mesh;
    moon.traverse((object) => { if (!mesh && object.isMesh) mesh = object; });
    const record = { town, material: mesh.material, geometry: mesh.geometry, texture: mesh.material.map, disposals: 0 };
    const dispose = mesh.material.dispose.bind(mesh.material);
    mesh.material.dispose = () => { record.disposals++; dispose(); };
    window.__moonLifecycleReview = record;
  });
  await page.keyboard.press('Escape');
  await page.locator('.lookout-controls').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => {
    let restored = true;
    window.__twilightRuntimeAsset.traverse((object) => {
      if (object.visible !== window.__townVisibilityReview.get(object)) restored = false;
    });
    return restored;
  }), true, 'town visibility did not return to its original state');
  assert.equal(await page.evaluate(() => window.__moonLifecycleReview.disposals), 1);
  for (let visit = 2; visit <= 4; visit++) {
    await page.getByText('Look at the moon', { exact: true }).waitFor();
    await page.keyboard.press('e');
    await page.locator('.lookout-controls').waitFor();
    await page.waitForFunction(() => Boolean(window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading')));
    assert.equal(await page.evaluate(() => {
      const review = window.__moonLifecycleReview;
      const moon = review.town.parent.getObjectByName('LookoutMoon');
      let mesh;
      moon.traverse((object) => { if (!mesh && object.isMesh) mesh = object; });
      return window.__twilightRuntimeAsset === review.town &&
        mesh.material !== review.material && mesh.geometry === review.geometry && mesh.material.map === review.texture;
    }), true, `lookout visit ${visit} changed town identity or cached moon resources`);
    await page.keyboard.press('Escape');
    await page.locator('.lookout-controls').waitFor({ state: 'hidden' });
    await page.waitForFunction(() => !window.__twilightRenderInfo?.moon);
    assert.equal(await page.evaluate(() => Boolean(window.__twilightRenderInfo?.moon)), false);
    assert.equal(await page.evaluate(() => window.__twilightRuntimeAsset === window.__moonLifecycleReview.town), true);
  }
  assert.equal(moonRequests, 1, 'moon GLB was requested again on a warm lookout visit');
  await page.evaluate(() => { window.__twilightPlayerPosition.current = { x: -8.3, z: -3.32 }; });
  await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.locator('.world-view.interior').waitFor();
  await page.waitForFunction(() => !document.querySelector('.scene-loading'));
  await page.screenshot({ path: resolve(output, 'interior.png') });
  await page.evaluate(() => { window.__twilightPlayerPosition.current = { x: 0, z: 2.35 }; });
  await page.waitForTimeout(150);
  await page.keyboard.press('e');
  await page.locator('.world-view.interior').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => !document.querySelector('.scene-loading'));
  await page.getByRole('button', { name: 'View portfolio' }).first().click();
  await page.locator('#about-title').waitFor();
  assert.equal(await page.evaluate(() => window.__characterLifecycleReview.disposed), 0);
  assert.deepEqual(await page.evaluate(() => {
    const review = window.__characterLifecycleReview;
    return { stops: review.stops, uncaches: review.uncaches, correctRoot: review.correctRoot };
  }), { stops: 0, uncaches: 0, correctRoot: false });
  await page.getByRole('button', { name: 'Explore town' }).click();
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true);
  assert.equal(characterRequests, 1, 'character GLB was requested again after returning from portfolio');
  assert.equal(await page.evaluate(() => {
    const previous = window.__characterLifecycleReview;
    const meshes = [];
    window.__twilightRuntimeAsset.parent.getObjectByName('LinkVisual').traverse((object) => {
      if (object.type === 'SkinnedMesh') meshes.push(object);
    });
    return meshes.length === previous.meshes.length && meshes.every((mesh, index) =>
      mesh.skeleton === previous.meshes[index].skeleton &&
      mesh.geometry === previous.meshes[index].geometry &&
      mesh.material === previous.meshes[index].material);
  }), true, 'paused instance retains its skeletons, geometry and materials');

  const abandoned = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let abandonedRequests = 0;
  abandoned.on('request', (request) => { if (request.url().includes('toon_link_animated.glb')) abandonedRequests++; });
  await abandoned.route('**/models/toon_link_animated.glb', async (route) => {
    await new Promise((done) => setTimeout(done, 1800));
    await route.continue();
  });
  await abandoned.goto(`${base}?diagnostics=1`);
  await abandoned.getByRole('heading', { name: 'Song of Time' }).waitFor();
  await abandoned.getByRole('button', { name: 'View portfolio' }).first().click();
  await abandoned.locator('#about-title').waitFor();
  await abandoned.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  await abandoned.locator('#about-title').waitFor();
  assert.equal(await abandoned.locator('.world-host[aria-hidden="true"]').count(), 1, 'background load retains one hidden, paused world');
  await abandoned.getByRole('button', { name: 'Explore town' }).click();
  await abandoned.waitForFunction(() => window.__twilightPlayerVisualLoaded === true);
  assert.equal(abandonedRequests, 1, 'abandoned load was parsed or requested again');

  const earlyReturn = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  let earlyMoonRequests = 0;
  earlyReturn.on('request', (request) => { if (request.url().includes('majoras-moon.glb')) earlyMoonRequests++; });
  await earlyReturn.route('**/models/majoras-moon.glb', async (route) => {
    await new Promise((done) => setTimeout(done, 1800));
    await route.continue();
  });
  await earlyReturn.goto(`${base}?diagnostics=1`);
  await enterTown(earlyReturn);
  await earlyReturn.waitForFunction(() => window.__twilightPlayerVisualLoaded === true);
  await earlyReturn.evaluate(() => { window.__twilightPlayerPosition.current = { x: -3.7, z: -12.4 }; });
  await earlyReturn.waitForTimeout(150);
  await earlyReturn.keyboard.press('e');
  await earlyReturn.locator('.moon-loading').waitFor();
  await earlyReturn.keyboard.press('Escape');
  await earlyReturn.locator('.lookout-controls').waitFor({ state: 'hidden' });
  await earlyReturn.waitForTimeout(2100);
  assert.equal(await earlyReturn.evaluate(() => Boolean(window.__twilightRenderInfo?.moon)), false);
  assert.equal(await earlyReturn.locator('.moon-loading').count(), 0);
  assert.equal(await earlyReturn.evaluate(() => Boolean(window.__twilightRenderInfo?.water)), true);
  await earlyReturn.keyboard.press('e');
  await earlyReturn.waitForFunction(() => Boolean(window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading')));
  assert.equal(earlyMoonRequests, 1, 'moon GLB was requested again after an interrupted lookout visit');
  await earlyReturn.keyboard.press('Escape');
  await earlyReturn.locator('.lookout-controls').waitFor({ state: 'hidden' });

  const failed = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await failed.route('**/models/toon_link_animated.glb', (route) => route.abort());
  await failed.route('**/models/majoras-moon.glb', (route) => route.abort());
  await failed.goto(`${base}?diagnostics=1`);
  await failed.getByText('The town could not load. Try again or view the portfolio.').waitFor();
  await failed.unroute('**/models/toon_link_animated.glb');
  await failed.getByRole('button', { name: 'Try again', exact: true }).click();
  await enterTown(failed);
  await failed.waitForFunction(() => Boolean(window.__twilightRuntimeAsset));
  assert.equal(await failed.evaluate(() => Boolean(window.__twilightRuntimeAsset?.parent.getObjectByName('LinkVisual'))), true);
  await failed.screenshot({ path: resolve(output, 'character-failure.png') });
  await failed.evaluate(() => { window.__twilightPlayerPosition.current = { x: -3.7, z: -12.4 }; });
  await failed.waitForTimeout(150);
  await failed.keyboard.press('e');
  await failed.getByText('Moon detail could not load; showing a simple fallback.').waitFor();
  assert.equal(await failed.evaluate(() => Boolean(window.__twilightRenderInfo?.moon)), true);
  await failed.waitForTimeout(1800);
  await failed.screenshot({ path: resolve(output, 'moon-failure.png') });
  await failed.keyboard.press('Escape');
  await failed.locator('.lookout-controls').waitFor({ state: 'hidden' });
  const unpreparable = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await unpreparable.route('**/models/toon_link_animated.glb', async (route) => {
    const response = await route.fetch();
    const body = Buffer.from(await response.body());
    const jsonEnd = 20 + body.readUInt32LE(12);
    for (const [name, replacement] of [['Idle', 'Nope'], ['Walk', 'Stop']]) {
      const index = body.indexOf(Buffer.from(`"${name}"`), 20);
      assert.ok(index > 0 && index < jsonEnd, `${name} clip not found in GLB JSON`);
      body.write(`"${replacement}"`, index);
    }
    await route.fulfill({ response, body });
  });
  await unpreparable.goto(`${base}?diagnostics=1`);
  await unpreparable.getByText('The town could not load. Try again or view the portfolio.').waitFor();
  await unpreparable.getByRole('button', { name: 'View portfolio' }).first().click();
  await unpreparable.locator('#about-title').waitFor();
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.route('**/models/toon_link_animated.glb', async (route) => {
    await new Promise((done) => setTimeout(done, 1000));
    await route.continue();
  });
  await mobile.goto(`${base}?diagnostics=1`);
  await mobile.getByRole('heading', { name: 'Song of Time' }).waitFor();
  await mobile.screenshot({ path: resolve(output, 'mobile-loading.png') });
  await mobile.waitForFunction(() => window.__twilightPlayerVisualLoaded === true);
  await enterTown(mobile);
  await mobile.screenshot({ path: resolve(output, 'mobile-town.png') });
  console.log('Loading, moon reveal, and failure recovery passed.');
} finally {
  await browser.close();
}

async function motionReview() {
  const destination = resolve(root, 'preview', process.argv.includes('--final') ? 'final-review/motion' : 'motion-review');
  mkdirSync(destination, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(`${base}?diagnostics=1`);
  await enterTown(page);
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true && Boolean(window.__twilightRenderInfo));
  await page.locator('.world-guide-close').click();
  await page.evaluate(() => {
    let info = window.__twilightRenderInfo;
    window.__motionFrames = 0;
    Object.defineProperty(window, '__twilightRenderInfo', {
      configurable: true,
      get: () => info,
      set: (value) => { info = value; window.__motionFrames++; },
    });
    window.__twilightPlayerPosition.current = { x: 0, z: 9.6 };
  });
  await page.waitForTimeout(500);
  const metric = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics
    .filter((entry) => ['TaskDuration', 'ScriptDuration'].includes(entry.name))
    .map((entry) => [entry.name, entry.value]));
  const sample = async (label, duration = 2200) => {
    const before = { time: performance.now(), frames: await page.evaluate(() => window.__motionFrames), metrics: await metric() };
    await page.waitForTimeout(duration);
    const after = { time: performance.now(), frames: await page.evaluate(() => window.__motionFrames), metrics: await metric() };
    const seconds = (after.time - before.time) / 1000;
    return { label, seconds, frames: after.frames - before.frames, fps: (after.frames - before.frames) / seconds,
      taskMsPerSecond: (after.metrics.TaskDuration - before.metrics.TaskDuration) * 1000 / seconds,
      scriptMsPerSecond: (after.metrics.ScriptDuration - before.metrics.ScriptDuration) * 1000 / seconds };
  };
  const samples = [];
  await page.screenshot({ path: resolve(destination, 'idle.png') });
  samples.push(await sample('idle'));
  await page.keyboard.down('w');
  samples.push(await sample('walking'));
  await page.keyboard.up('w');
  await page.evaluate(() => { window.__twilightPlayerPosition.current = { x: 0, z: 3.55 }; });
  await page.getByText('About Tanish').waitFor();
  await page.keyboard.press('e');
  await page.locator('dialog[open]').waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.world-view'), '::before').animationPlayState), 'paused');
  await page.screenshot({ path: resolve(destination, 'dialog.png') });
  const frozen = await page.evaluate(() => {
    const root = window.__twilightPlayerAnimation.object.parent.parent;
    return { mixer: window.__twilightPlayerAnimation.mixer.time,
      camera: window.__twilightRenderInfo.camera, position: { ...window.__twilightPlayerPosition.current },
      water: root.getObjectByName('FountainWater').children.at(-1).children[0].scale.x,
      foliage: root.getObjectByName('AmbientFoliage').children[0].rotation.z };
  });
  samples.push(await sample('dialog open'));
  assert.equal(samples.at(-1).frames, 0, 'dialog kept rendering the covered world');
  assert.deepEqual(await page.evaluate(() => {
    const root = window.__twilightPlayerAnimation.object.parent.parent;
    return { mixer: window.__twilightPlayerAnimation.mixer.time,
      camera: window.__twilightRenderInfo.camera, position: { ...window.__twilightPlayerPosition.current },
      water: root.getObjectByName('FountainWater').children.at(-1).children[0].scale.x,
      foliage: root.getObjectByName('AmbientFoliage').children[0].rotation.z };
  }), frozen);
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.world-view'), '::before').animationPlayState), 'running');
  await page.waitForTimeout(100);
  const resumed = await page.evaluate(() => {
    const root = window.__twilightPlayerAnimation.object.parent.parent;
    return { camera: window.__twilightRenderInfo.camera,
      water: root.getObjectByName('FountainWater').children.at(-1).children[0].scale.x,
      foliage: root.getObjectByName('AmbientFoliage').children[0].rotation.z };
  });
  assert.ok(Math.hypot(...resumed.camera.map((value, index) => value - frozen.camera[index])) < 2,
    'camera snapped on dialog resume');
  assert.ok(Math.abs(resumed.water - frozen.water) < 0.03 && Math.abs(resumed.foliage - frozen.foliage) < 0.01,
    'decorative motion jumped on dialog resume');
  await page.screenshot({ path: resolve(destination, 'resumed.png') });
  samples.push(await sample('resumed'));
  assert.ok(samples.at(-1).frames > 70, 'world did not resume continuous rendering');
  await page.keyboard.press('e');
  await page.locator('dialog[open]').waitFor();
  await page.getByRole('button', { name: 'Close panel' }).click();
  await page.locator('dialog[open]').waitFor({ state: 'hidden' });
  await page.keyboard.down('w');
  // Headless Edge keeps every page visible; dispatch the browser visibility
  // event with a temporary hidden getter to exercise the application's path.
  await page.evaluate(() => {
    window.__reviewHidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__reviewHidden });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(100);
  const hidden = await page.evaluate(() => ({ frames: window.__motionFrames,
    position: { ...window.__twilightPlayerPosition.current }, mixer: window.__twilightPlayerAnimation.mixer.time }));
  await page.waitForTimeout(700);
  assert.deepEqual(await page.evaluate(() => ({ frames: window.__motionFrames,
    position: { ...window.__twilightPlayerPosition.current }, mixer: window.__twilightPlayerAnimation.mixer.time })), hidden);
  await page.evaluate(() => {
    window.__reviewHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await page.keyboard.up('w');
  await page.waitForTimeout(300);
  const returned = await page.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  assert.ok(Math.hypot(returned.x - hidden.position.x, returned.z - hidden.position.z) < 0.05,
    'held input resumed after tab visibility returned');
  samples.push(await sample('after hidden tab', 1200));
  assert.ok(samples.at(-1).frames > 35, 'world did not resume after tab visibility returned');
  await page.getByRole('button', { name: 'View portfolio' }).first().click();
  await page.locator('#about-title').waitFor();
  assert.equal(await page.locator('canvas').count(), 1, 'one paused world Canvas is retained');
  await page.getByRole('button', { name: 'Explore town' }).click();
  await page.waitForFunction(() => window.__twilightPlayerVisualLoaded === true && Boolean(window.__twilightRenderInfo));
  samples.push(await sample('portfolio return', 1200));
  assert.ok(samples.at(-1).frames > 35, 'world did not render after portfolio return');
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mobile.goto(`${base}?diagnostics=1`);
  await enterTown(mobile);
  await mobile.waitForFunction(() => window.__twilightPlayerVisualLoaded === true && Boolean(window.__twilightRenderInfo));
  await mobile.locator('.world-guide-close').click();
  await mobile.evaluate(() => { window.__twilightPlayerPosition.current = { x: 0, z: 3.55 }; });
  await mobile.waitForFunction(() => !document.querySelector('.touch-interact')?.disabled);
  await mobile.getByRole('button', { name: 'Interact' }).click();
  await mobile.locator('dialog[open]').waitFor();
  await mobile.getByRole('button', { name: 'Close panel' }).click();
  await mobile.locator('dialog[open]').waitFor({ state: 'hidden' });
  await mobile.evaluate(() => { window.__twilightPlayerPosition.current = { x: 0, z: 9.6 }; });
  const start = await mobile.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  const joystick = await mobile.locator('.touch-joystick').boundingBox();
  assert.ok(joystick, 'touch joystick missing after dialog resume');
  const centerX = joystick.x + joystick.width / 2;
  const centerY = joystick.y + joystick.height / 2;
  await mobile.mouse.move(centerX, centerY);
  await mobile.mouse.down();
  await mobile.mouse.move(centerX + 42, centerY);
  await mobile.waitForTimeout(450);
  await mobile.mouse.up();
  const moved = await mobile.evaluate(() => ({ ...window.__twilightPlayerPosition.current }));
  assert.ok(Math.hypot(moved.x - start.x, moved.z - start.z) > 0.1, 'touch movement did not resume after the dialog');
  await mobile.screenshot({ path: resolve(destination, 'mobile-resumed.png') });
  const report = { renderer: await page.evaluate(() => {
    const gl = document.querySelector('canvas')?.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    return { userAgent: navigator.userAgent, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
    renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null };
  }), samples, checks: { dialogFrozen: true, dialogResume: true, simulatedHiddenTabFrozen: true, inputCleared: true, portfolioTeardown: true, mobileTouchResume: true } };
  await writeFile(resolve(destination, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

async function productionBaseline() {
  const port = 53000 + Math.floor(Math.random() * 5000);
  const url = `http://127.0.0.1:${port}/`;
  const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' });
  let baselineBrowser;
  try {
    for (let attempt = 0; attempt < 100; attempt++) {
      try { if ((await fetch(url)).ok) break; } catch { /* Server is starting. */ }
      if (attempt === 99) throw new Error('Production preview did not start');
      await new Promise((done) => setTimeout(done, 100));
    }
    baselineBrowser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--enable-precise-memory-info'] });
    const page = await baselineBrowser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const cdp = await page.context().newCDPSession(page);
    const requests = [];
    let stage = 'cold town';
    page.on('request', (request) => requests.push({ stage, path: new URL(request.url()).pathname, method: request.method() }));
    const counts = [];
    const screenshots = resolve(root, 'preview', process.argv.includes('--repeat') ? 'final-review-repeat'
      : process.argv.includes('--final') ? 'final-review'
      : process.argv.includes('--after') ? 'environment-review' : 'production-baseline');
    mkdirSync(screenshots, { recursive: true });
    const waitReady = async (scene) => {
      if (await page.locator('.ocarina-loading').count()) await enterTown(page);
      await page.waitForFunction((expected) => Boolean(window.__twilightRenderInfo?.scene === expected && window.__twilightPlayerVisualLoaded === true && !document.querySelector('.scene-loading, .asset-loading:not(.moon-loading)')), scene);
    };
    const setPosition = async (x, z) => {
      await page.evaluate(([px, pz]) => {
        window.__twilightPlayerPosition.current = { x: px, z: pz };
        window.__twilightPlayerAnimation?.object.parent?.position.set(px, 0, pz);
      }, [x, z]);
      await page.waitForTimeout(2000);
    };
    const snap = async (name) => {
      await page.screenshot({ path: resolve(screenshots, `${name}.png`) });
    };
    const resource = async (label) => {
      const result = await page.evaluate(() => ({ ...window.__twilightRenderInfo, heapBytes: performance.memory?.usedJSHeapSize ?? null }));
      counts.push({ label, ...result });
    };
    const sample = async (label, durationMs = 4000) => {
      const result = await page.evaluate(async (duration) => new Promise((done) => {
        const times = [];
        let last = 0;
        let calls = 0;
        let triangles = 0;
        const started = performance.now();
        function frame(now) {
          if (last) times.push(now - last);
          last = now;
          const info = window.__twilightRenderInfo;
          calls += info?.calls ?? 0;
          triangles += info?.triangles ?? 0;
          if (now - started < duration) requestAnimationFrame(frame);
          else {
            times.sort((a, b) => a - b);
            const pick = (fraction) => times[Math.min(times.length - 1, Math.floor(times.length * fraction))];
            const seconds = (now - started) / 1000;
            done({ seconds, frames: times.length, fps: times.length / seconds,
              meanFrameMs: times.reduce((sum, value) => sum + value, 0) / times.length,
              p95FrameMs: pick(0.95), p99FrameMs: pick(0.99),
              meanDrawCalls: calls / (times.length + 1), meanTriangles: triangles / (times.length + 1),
              geometries: info?.geometries, textures: info?.textures });
          }
        }
        requestAnimationFrame(frame);
      }), durationMs);
      return { label, ...result };
    };
    const samples = [];
    await page.goto(`${url}?diagnostics=1`);
    await waitReady('town');
    await page.waitForFunction(() => Boolean(document.querySelector('.interaction-prompt')));
    const firstPlayableMs = await page.evaluate(() => performance.now());
    await page.locator('.world-guide-close').click();
    await setPosition(0, 9.6);
    await snap('town-cold');
    await resource('town cold loaded');
    for (let index = 0; index < 3; index++) samples.push(await sample(`town idle ${index + 1}`));
    stage = 'walk';
    await page.keyboard.down('w');
    samples.push(await sample('town walking', 2200));
    if (process.argv.includes('--final')) await snap('town-walking');
    await page.keyboard.up('w');
    await page.waitForTimeout(600);
    await snap('town-stopped');
    samples.push(await sample('town stopped', 3000));
    const renderer = await page.evaluate(() => {
      const gl = document.querySelector('canvas')?.getContext('webgl2');
      const extension = gl?.getExtension('WEBGL_debug_renderer_info');
      const actual = extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : null;
      return { userAgent: navigator.userAgent, viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
        vendor: extension ? gl.getParameter(extension.UNMASKED_VENDOR_WEBGL) : gl?.getParameter(gl.VENDOR),
        renderer: actual ?? gl?.getParameter(gl.RENDERER),
        software: /swiftshader|llvmpipe|software|mesa offscreen/i.test(actual ?? '') };
    });
    let gpuInfo = null;
    try { gpuInfo = (await cdp.send('SystemInfo.getInfo')).gpu?.devices?.map((device) => ({ vendorId: device.vendorId, deviceId: device.deviceId, deviceString: device.deviceString })); } catch { /* Optional CDP details. */ }
    for (let loop = 1; loop <= 4; loop++) {
      stage = `observatory enter ${loop}`;
      await setPosition(-8.3, -3.32);
      await page.getByText('Enter observatory').waitFor();
      await page.keyboard.press('e');
      await waitReady('observatory');
      await setPosition(0, 1.4);
      if (loop === 1) await snap('observatory');
      await resource(`observatory ${loop}`);
      samples.push(await sample(`observatory ${loop}`, 2500));
      stage = `observatory return ${loop}`;
      await setPosition(0, 2.35);
      await page.getByText('Exit observatory').waitFor();
      await page.keyboard.press('e');
      await waitReady('town');
      await setPosition(0, 9.6);
      if (loop === 1) await snap('town-return');
      await resource(`town after observatory ${loop}`);
      samples.push(await sample(`town after observatory ${loop}`, 2500));
    }
    for (let loop = 1; loop <= 4; loop++) {
      stage = `lookout enter ${loop}`;
      await setPosition(-3.7, -12.4);
      await page.getByText('Look at the moon').waitFor();
      await page.keyboard.press('e');
      await page.waitForFunction(() => Boolean(window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading')));
      await page.waitForTimeout(2500);
      if (loop === 1) await snap('lookout');
      await resource(`lookout ${loop}`);
      samples.push(await sample(`lookout ${loop}`, 2500));
      stage = `lookout return ${loop}`;
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => Boolean(!document.querySelector('.lookout-controls') && !window.__twilightRenderInfo?.moon && window.__twilightRenderInfo?.water));
      await page.waitForTimeout(500);
      await resource(`town after lookout ${loop}`);
      samples.push(await sample(`town after lookout ${loop}`, 2500));
    }
    for (let loop = 1; loop <= 3; loop++) {
      stage = `portfolio ${loop}`;
      await page.getByRole('button', { name: 'View portfolio' }).first().click();
      await page.locator('#about-title').waitFor();
      stage = `world return ${loop}`;
      await page.getByRole('button', { name: 'Explore town' }).click();
      await waitReady('town');
      await setPosition(0, 9.6);
      await resource(`world return ${loop}`);
      samples.push(await sample(`world return ${loop}`, 2500));
    }
    const models = Object.fromEntries(await Promise.all(['town.glb', 'observatory.glb', 'toon_link_animated.glb', 'majoras-moon.glb'].map(async (name) => [name, (await stat(resolve(root, 'dist', 'models', name))).size])));
    const chunks = Object.fromEntries(await Promise.all((await readdir(resolve(root, 'dist', 'assets'))).filter((name) => name.endsWith('.js')).map(async (name) => [name, (await stat(resolve(root, 'dist', 'assets', name))).size])));
    const report = { generatedAt: new Date().toISOString(), source: 'production vite preview', firstPlayableMs, renderer, gpuInfo,
      models, chunks, requests, samples, resources: counts,
      note: 'Samples begin after loading status clears. Resource counts are renderer estimates, not proof of a leak.' };
    await writeFile(resolve(screenshots, 'baseline.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ renderer, gpuInfo, models, chunks, samples: samples.length, resources: counts.length, requests: requests.filter((entry) => entry.path.includes('/models/')) }, null, 2));
  } finally {
    await baselineBrowser?.close();
    server.kill();
  }
}
