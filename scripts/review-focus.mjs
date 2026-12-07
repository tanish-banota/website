import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const before = process.argv.includes('--before');
const output = resolve(root, 'preview/focus-review', before ? 'before' : 'after');
mkdirSync(output, { recursive: true });
const executablePath = process.env.TWILIGHT_BROWSER || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
const port = 59000 + Math.floor(Math.random() * 1000);
const server = spawn(process.execPath, [resolve(root, 'node_modules/vite/bin/vite.js'), '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' });
const report = [];
let browser;
try {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  browser = await chromium.launch({ executablePath, headless: true });
  for (const mobile of [false, true]) {
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile });
    const describe = (selector) => page.locator(selector).evaluate((element) => {
      const style = getComputedStyle(element);
      return { focused: element === document.activeElement, focusVisible: element.matches(':focus-visible'), hovered: element.matches(':hover'), borderColor: style.borderColor, background: style.backgroundColor, outline: style.outlineStyle, shadow: style.boxShadow, activeElement: document.activeElement?.outerHTML.slice(0, 180) };
    });
    await page.goto(`http://127.0.0.1:${port}/?diagnostics=1`);
    await page.locator('.world-host[data-ready="true"]').waitFor({ state: 'attached', timeout: 60000 });
    if (mobile) await page.getByRole('button', { name: 'Enter town', exact: true }).tap();
    else await page.getByRole('button', { name: 'Enter town', exact: true }).click();
    await page.locator('.ocarina-loading').waitFor({ state: 'detached' });
    const guide = await describe('.world-guide-close');
    assert.equal(guide.focused, false);
    assert.equal(guide.focusVisible, false);
    if (!before) assert.equal(guide.borderColor, 'rgba(0, 0, 0, 0)');
    await page.screenshot({ path: resolve(output, mobile ? 'mobile-guide.png' : 'desktop-guide.png') });
    if (mobile) await page.locator('.world-guide-close').tap(); else await page.locator('.world-guide-close').click();
    await page.evaluate(() => {
      window.__twilightPlayerPosition.current = { x: 0, z: 3.55 };
      window.__twilightPlayerAnimation.object.parent.position.set(0, 0, 3.55);
      document.querySelector('.world-view').focus();
    });
    await page.waitForTimeout(300);
    if (mobile) await page.locator('.touch-interact').tap(); else await page.keyboard.press('e');
    await page.getByRole('dialog').waitFor();
    const dialog = await describe('.dialog-close');
    const headingFocused = await page.locator('#dialog-title').evaluate((element) => document.activeElement === element);
    assert.equal(headingFocused, true);
    assert.equal(dialog.focused, false);
    assert.equal(dialog.focusVisible, false);
    if (!before) assert.equal(dialog.borderColor, 'rgba(0, 0, 0, 0)');
    await page.screenshot({ path: resolve(output, mobile ? 'mobile-panel.png' : 'desktop-panel.png') });
    await page.keyboard.press('Tab');
    const keyboard = await describe('.dialog-close');
    assert.equal(keyboard.focused, true);
    assert.equal(keyboard.focusVisible, true);
    assert.notEqual(keyboard.outline, 'none');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    report.push({ mobile, guide, dialog, keyboard, headingFocused, afterClose: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 180)) });
    await page.close();
  }
  writeFileSync(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser?.close(); server.kill();
}
