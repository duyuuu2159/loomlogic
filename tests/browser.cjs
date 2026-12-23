#!/usr/bin/env node
'use strict';
// Optional Edge/Chromium integration suite. No server, npm runtime or network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const input = path.resolve(process.env.STUDIO_PATH || path.join(root, 'index.html'));
const url = pathToFileURL(fs.statSync(input).isDirectory() ? path.join(input, 'index.html') : input).href;
const output = path.resolve(process.env.QA_OUT || path.join(root, 'qa'));
const executablePath = process.env.BROWSER_EXE ||
  (process.platform === 'win32' ? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe' : undefined);
fs.mkdirSync(output, { recursive: true });

async function main() {
  const browser = await chromium.launch({ executablePath });
  const errors = [], remote = [], evidence = [], checks = [];
  const step = name => { checks.push(name); console.log('ok:', name); };
  const page = async (mobile = false) => {
    const context = await browser.newContext({
      locale: 'en-US',
      reducedMotion: mobile ? 'reduce' : 'no-preference',
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      isMobile: mobile, hasTouch: mobile, acceptDownloads: true, offline: true
    });
    context.on('request', request => {
      if (/^https?:/i.test(request.url())) remote.push(request.url());
    });
    const tab = await context.newPage();
    tab.setDefaultTimeout(15000);
    tab.on('pageerror', err => errors.push(String(err)));
    tab.on('console', m => {
      if (['error', 'warning'].includes(m.type())) errors.push(m.type() + ': ' + m.text());
    });
    return tab;
  };
  async function shot(tab, name) {
    const file = 'loomlogic-' + name + '.png';
    await tab.screenshot({ path: path.join(output, file), animations: 'disabled' });
    evidence.push(file);
  }
  async function fits(tab) {
    const geometry = await tab.evaluate(() => {
      const rect = id => document.getElementById(id).getBoundingClientRect();
      return {
        noScrollX: document.documentElement.scrollWidth <= innerWidth,
        controls: rect('reset').bottom <= innerHeight,
        counters: rect('targets').bottom <= rect('fabric').top,
        visible: rect('fabric').height > 180 && rect('fabric').width > 215,
        text: !Array.from(document.querySelectorAll('h1, #chapter, .counter, .actions button'))
          .some(item => item.scrollWidth > item.clientWidth + 6)
      };
    });
    assert.ok(Object.values(geometry).every(Boolean), JSON.stringify(geometry));
  }
  try {
    const tab = await page();
    await tab.goto(url);
    const get = selector => tab.locator(selector).textContent();
    const click = selector => tab.locator(selector).click();
    const press = key => tab.keyboard.press(key);
    const moves = async n => assert.equal(await get('#moves'), String(n));
    const level = async n => {
      await click('#patterns');
      await click(`[data-level="${n}"]`);
    };
    assert.equal(tab.url(), url);
    assert.equal(await tab.title(), 'First Light · LoomLogic');
    assert.equal(await get('#matches'), '3 / 5');
    assert.equal(await tab.locator('.arrow').count(), 8);
    await fits(tab);
    await shot(tab, 'desktop');
    step('First paint, visible counters and desktop layout');
    await press('c'); assert.equal(await get('#dialogTitle'), 'Check weave');
    assert.equal(await tab.locator('#weaveReport tbody tr').count(), 5);
    await press('Escape'); await moves(0);

    await click('#help');
    assert.equal(await get('#dialogTitle'), 'How to play');
    await press('Escape');
    await click('#audio');
    assert.equal(await tab.getAttribute('#audio', 'aria-pressed'), 'true');
    await click('#audio');
    await click('#language');
    assert.equal(await get('#name'), '晨光');
    await tab.reload();
    assert.equal(await tab.getAttribute('html', 'lang'), 'zh-CN');
    await click('#language');
    step('Help, sound toggle and language persistence');

    await press('ArrowDown');
    await press('ArrowRight');
    await moves(1);
    assert.match(await tab.getAttribute('#right .selected', 'aria-label'), /row 2 right/);
    await press('Control+z');
    await moves(0);
    await tab.reload();
    await press('y');
    await moves(1);
    await click('#reset');
    await press('Escape');
    await moves(1);
    await click('#reset');
    await click('[data-action="restart"]');
    await moves(0);
    step('Keyboard row movement, persisted redo and restart confirmation');

    await press('ArrowRight');
    await moves(1);
    await click('#daily');
    assert.match(await get('#chapter'), /^\d{4}-\d{2}-\d{2} · UTC$/);
    assert.equal(await get('#name'), 'Daily Loom');
    await click('#right .arrow:first-child');
    await moves(1);
    await click('#daily');
    await moves(1);
    assert.equal(await get('#name'), 'First Light');
    await click('#daily');
    await moves(1);
    await click('#daily');
    await click('#left [data-row="2"]');
    assert.equal(await get('#dialogTitle'), 'Perfect weave');
    await shot(tab, 'solved');
    step('UTC daily, independent save slots and an unassisted optimum');

    const [download] = await Promise.all([tab.waitForEvent('download'), click('[data-action="card"]')]);
    assert.equal(download.suggestedFilename(), 'loomlogic-01.svg');
    const card = path.join(output, download.suggestedFilename());
    await download.saveAs(card);
    const xml = fs.readFileSync(card, 'utf8');
    assert.match(xml, /First Light/);
    assert.doesNotMatch(xml, /<script|\bonload=|href=/i);
    const postcard = await page();
    await postcard.goto(pathToFileURL(card).href);
    assert.equal(await postcard.locator('parsererror').count(), 0);
    assert.equal(await postcard.locator('svg').first().getAttribute('width'), '760');
    await postcard.setViewportSize({ width: 760, height: 1020 });
    await shot(postcard, 'postcard');
    await postcard.close();
    step('Downloaded SVG opens as a standalone, script-free image');

    await click('[data-action="next"]');
    assert.equal(await get('#name'), 'River Mist');
    await click('#patterns');
    assert.equal(await tab.locator('.tiles button').count(), 24);
    assert.equal(await tab.locator('.mark.perfect').count(), 1);
    await click('[data-level="24"]');
    assert.equal(await get('#name'), 'Aurora');
    await fits(tab);
    await shot(tab, 'night');
    for (let i = 0; i < 14; ++i) {
      await press('h');
      assert.equal(await tab.locator('.suggested').count(), 1);
      assert.match(await get('#feedback'), new RegExp('· ' + (14 - i) + ' optimal'));
      await click('.suggested');
      await moves(i + 1);
    }
    assert.equal(await get('#dialogTitle'), 'Pattern complete');
    await click('[data-action="next"]');
    assert.equal(await tab.locator('.mark').count(), 2);
    assert.equal(await tab.locator('.mark.perfect').count(), 1);
    await press('Escape');
    await tab.reload();
    assert.equal(await get('#hint'), 'Result');
    await click('#hint');
    await click('[data-action="restart"]');
    await moves(0);
    step('Pattern book, fourteen optimal hints, medals, solved reload and replay');

    await tab.setViewportSize({ width: 1280, height: 720 });
    await fits(tab);
    await level(1);
    await click('#hint');
    await click('[data-action="restart"]');
    await shot(tab, 'compact');
    await tab.setViewportSize({ width: 800, height: 1024 });
    await fits(tab);
    step('Compact laptop and tablet sizing');

    const touch = await page(true);
    await touch.goto(url);
    await fits(touch);
    await shot(touch, 'mobile');
    const box = await touch.locator('#fabric').boundingBox();
    const session = await touch.context().newCDPSession(touch);
    const y = Math.floor(box.y + box.width / 5 * 0.92);
    const touchAt = async (type, x) => session.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }]
    });
    await touchAt('touchStart', 115);
    await touchAt('touchMove', 151);
    await touchAt('touchMove', 179);
    // Pause the finger before release: an instantaneous CDP fling can swallow
    // the next tap while the browser is still settling its scroll gesture.
    await touch.waitForTimeout(180);
    await touchAt('touchEnd', 179);
    await touch.locator('#moves').getByText('1', { exact: true }).waitFor();
    await touch.tap('#undo');
    await touch.locator('#moves').getByText('0', { exact: true }).waitFor();
    await touch.tap('#redo');
    await touch.locator('#moves').getByText('1', { exact: true }).waitFor();
    await touch.tap('#patterns');
    await touch.tap('[data-level="24"]');
    await touch.tap('#language');
    await touch.locator('#name').getByText('极光', { exact: true }).waitFor();
    await touch.tap('#inspect');
    assert.match(await touch.innerText('#weaveReport'), /金环/);
    await touch.locator('[data-inspect-row]').first().tap();
    assert.equal(await touch.innerText('#moves'), '0');
    assert.equal(await touch.locator('.arrow:focus').count(), 1);
    step('Read-only weave check, keyboard shortcut and touch navigation to an empty ring');
    await touch.tap('#hint');
    await touch.locator('.suggested').waitFor();
    await fits(touch);
    await shot(touch, 'mobile-zh');
    await touch.setViewportSize({ width: 320, height: 640 });
    await fits(touch);
    step('Real touch swipe, tap undo/redo, narrow viewport and Chinese UI');

    const locked = await page();
    await locked.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      configurable: true, get() { throw new DOMException('Storage denied', 'SecurityError'); }
    }));
    await locked.goto(url);
    await locked.click('#left .arrow:first-child');
    assert.equal(await locked.textContent('#moves'), '1');
    assert.match(await locked.textContent('#saved'), /Session only/);
    step('Storage denial still permits a complete session');
    assert.deepEqual(errors, []);
    assert.deepEqual(remote, []);
    step('No runtime warnings, errors or network requests');
    fs.writeFileSync(path.join(output, 'loomlogic-browser.json'), JSON.stringify({
      url, browser: browser.version(), checks, evidence, errors, remote
    }, null, 2) + '\n');
    console.log(checks.length + ' checks passed; evidence: ' + output);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
