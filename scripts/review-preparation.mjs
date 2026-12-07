import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const before = process.argv.includes('--before');
const output = resolve(root, 'preview/preparation-review', before ? 'before' : 'after');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const port = 61000 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
  await page.addInitScript(() => {
    window.__frames = []; window.__longTasks = []; window.__phases = [{ name: 'boot', at: 0 }];
    let previous = 0;
    const frame = (now) => {
      if (previous) window.__frames.push({ at: now, duration: now - previous });
      previous = now; requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    new PerformanceObserver((list) => { for (const item of list.getEntries()) window.__longTasks.push({ at: item.startTime, duration: item.duration }); }).observe({ type: 'longtask', buffered: true });
  });
  const errors = []; const requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  const phase = (name) => page.evaluate((name) => { window.__twilightMeasurementPhase = name; window.__phases.push({ name, at: performance.now() }); }, name);
  await page.goto(`http://127.0.0.1:${port}/?diagnostics=1`);
  await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
  const readyMs = await page.evaluate(() => performance.now());
  await page.getByRole('button', { name: 'Enter town', exact: true }).click();
  await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
  if (await page.locator('.world-guide-close').count()) await page.locator('.world-guide-close').click();
  const teleport = async (x, z) => {
    await page.evaluate(([x, z]) => { window.__twilightPlayerPosition.current = { x, z }; window.__twilightPlayerAnimation.object.parent.position.set(x, 0, z); document.querySelector('.world-view').focus(); }, [x, z]);
    await page.waitForTimeout(350);
  };
  const uses = []; const retained = [];
  if (!before) {
    await phase('background-walking');
    await teleport(0, 9.6);
    await page.keyboard.down('a');
    await page.waitForFunction(() => window.__twilightDestinationStatus?.moon === 'ready' && window.__twilightDestinationStatus?.observatory === 'ready', null, { timeout: 60000 });
    await page.keyboard.up('a');
  }
  for (let visit = 1; visit <= 3; visit++) {
    await phase(`moon-${visit}-approach`); await teleport(-3.7, -12.4);
    await page.getByText('Look at the moon', { exact: true }).waitFor();
    await phase(`moon-${visit}`);
    const start = await page.evaluate(() => performance.now());
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo?.moon && !document.querySelector('.moon-loading, .destination-pending'), null, { timeout: 60000 });
    const visible = await page.evaluate(() => performance.now());
    await page.waitForTimeout(1000);
    if (visit === 1) await page.screenshot({ path: resolve(output, 'moon.png') });
    uses.push({ kind: 'moon', visit, readyMs: visible - start });
    await phase(`moon-${visit}-return`);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__twilightRenderInfo.moon);
    await page.waitForTimeout(300);
    retained.push(await page.evaluate(() => ({ geometries: window.__twilightRenderInfo.geometries, textures: window.__twilightRenderInfo.textures, canvases: document.querySelectorAll('canvas').length })));
    await phase(`observatory-${visit}-approach`); await teleport(-8.3, -3.32);
    await page.getByText('Enter observatory', { exact: true }).waitFor();
    await phase(`observatory-${visit}`);
    const entry = await page.evaluate(() => performance.now());
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo?.scene === 'observatory' && !document.querySelector('.scene-loading, .destination-pending'), null, { timeout: 60000 });
    const shown = await page.evaluate(() => performance.now());
    await page.waitForTimeout(500);
    if (visit === 1) await page.screenshot({ path: resolve(output, 'observatory.png') });
    uses.push({ kind: 'observatory', visit, readyMs: shown - entry });
    await teleport(0, 2.35); await page.getByText('Exit observatory', { exact: true }).waitFor();
    await phase(`observatory-${visit}-return`); await page.keyboard.press('e');
    await page.waitForFunction(() => window.__twilightRenderInfo?.scene === 'town' && !document.querySelector('.scene-loading'));
    await page.waitForTimeout(300);
  }
  const profile = (await cdp.send('Profiler.stop')).profile;
  writeFileSync(resolve(output, 'runtime.cpuprofile'), JSON.stringify(profile));
  const data = await page.evaluate(() => ({ work: window.__twilightWork, phases: window.__phases, frames: window.__frames, longTasks: window.__longTasks,
    resources: performance.getEntriesByType('resource').filter((entry) => /\.(glb|js)$/.test(new URL(entry.name).pathname)).map((entry) => ({ name: new URL(entry.name).pathname, start: entry.startTime, duration: entry.duration, transfer: entry.transferSize })),
    render: window.__twilightRenderInfo }));
  const summary = data.phases.map((item, index) => {
    const end = data.phases[index + 1]?.at ?? Infinity;
    const work = data.work.filter((event) => event.at >= item.at && event.at < end);
    const frames = data.frames.filter((event) => event.at >= item.at && event.at < end);
    return { phase: item.name, maxFrameMs: Math.max(0, ...frames.map((event) => event.duration)), framesOver50: frames.filter((event) => event.duration > 50).length,
      maxSubmitMs: Math.max(0, ...work.filter((event) => event.name === 'renderer.submit').map((event) => event.duration)),
      work: work.filter((event) => event.name !== 'renderer.submit') };
  });
  if (!before) {
    assert.deepEqual(retained[1], retained[2], 'resource counts must stop growing on repeat visits');
    assert.equal(retained[2].canvases, 1);
    for (const name of ['town.glb', 'observatory.glb', 'majoras-moon.glb', 'toon_link_animated.glb']) assert.equal(requests.filter((path) => path.endsWith(`/${name}`)).length, 1, name);
    for (const name of ['instance.town.glb', 'instance.observatory.glb', 'instance.moon.clone', 'environment.pmrem']) assert.equal(data.work.filter((event) => event.name === name).length, 1, name);
  }
  const report = { readyMs, uses, retained, requests, summary, errors, ...data, limitations: 'Renderer submission is CPU/driver wall time. GPU execution is not separately timed. Frame gaps include browser/OS scheduling.' };
  writeFileSync(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ readyMs, uses, retained, models: requests.filter((path) => path.endsWith('.glb')), summary: summary.map(({ phase, maxFrameMs, framesOver50, maxSubmitMs }) => ({ phase, maxFrameMs, framesOver50, maxSubmitMs })), errors }, null, 2));
} finally {
  await browser?.close(); server.kill();
}
