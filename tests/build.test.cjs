'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');
const { inline, build } = require('../tools/inline.cjs');
const Art = require('../art.js');
const Loom = require('..');
const root = path.resolve(__dirname, '..');

test('HTML build has no runtime dependency or external asset', () => {
  const page = inline();
  assert.equal(page, inline());
  assert.ok(page.includes(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8').replace(/\r\n/g, '\n')));
  assert.doesNotMatch(page, /<script[^>]+src=|<link rel="stylesheet"|@import\b|\bfetch\(/);
  assert.match(page, /晨光/);
  const code = Array.from(page.matchAll(/<script>([\s\S]*?)<\/script>/g), m => m[1]);
  assert.equal(code.length, 4);
  for (const block of code) assert.doesNotThrow(() => new vm.Script(block));
  const engine = vm.runInNewContext(code[0] + ';Loom');
  assert.equal(JSON.stringify(engine.generate(24)), JSON.stringify(Loom.generate(24)));
});

test('CLI writes a reproducible UTF-8 page at a nested path with spaces', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'loomlogic-'));
  const target = path.join(folder, '我的 织机', 'play.html');
  try {
    const stdout = execFileSync(process.execPath, [path.join(root, 'tools', 'inline.cjs'), target],
      { cwd: folder, encoding: 'utf8' });
    assert.equal(stdout.trim(), target);
    assert.equal(fs.readFileSync(target, 'utf8'), inline());
  } finally {
    if (fs.existsSync(target)) fs.unlinkSync(target);
    if (fs.existsSync(path.dirname(target))) fs.rmdirSync(path.dirname(target));
    fs.rmdirSync(folder);
  }
});

test('builder refuses to overwrite the input HTML or other source files', () => {
  const original = fs.readFileSync(path.join(root, 'index.html'));
  for (const name of ['index.html', 'app.js', 'loom.js']) {
    assert.throws(() => build(path.join(root, name)), /与源码分离/);
  }
  assert.deepEqual(fs.readFileSync(path.join(root, 'index.html')), original);
});

test('builder CLI has Chinese help and rejects surplus output paths without writing', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'loomlogic-cli-'));
  const cli = path.join(root, 'tools', 'inline.cjs');
  try {
    const help = spawnSync(process.execPath, [cli, '--help'], { cwd: folder, encoding: 'utf8' });
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /用法：node tools\/inline\.cjs/);
    assert.equal(help.stderr, '');

    const extra = spawnSync(process.execPath,
      [cli, 'first.html', 'ignored.html'], { cwd: folder, encoding: 'utf8' });
    assert.equal(extra.status, 2);
    assert.match(extra.stderr, /只接受一个输出路径/);
    assert.doesNotMatch(extra.stderr, /\n\s+at /);
    assert.equal(fs.existsSync(path.join(folder, 'first.html')), false);
    assert.equal(fs.existsSync(path.join(folder, 'ignored.html')), false);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test('postcard escapes user-facing text and contains no active links or scripts', () => {
  const p = Loom.generate(24);
  const art = Art.postcard({ rows: p.rows, chapter: p.chapter, title: '<script>"x"</script>', caption: 'A & B' });
  assert.match(art, /&lt;script&gt;&quot;x&quot;&lt;\/script&gt;/);
  assert.match(art, /A &amp; B/);
  assert.doesNotMatch(art, /<script|\bhref=|\bonload=/);
  const ids = Array.from(art.matchAll(/ id="([^"]+)"/g), m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const m of art.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]));
});

test('the four chapter scenes differ, and every ribbon has one rendered band', () => {
  assert.equal(new Set([0, 1, 2, 3].map(ch => Art.scene(ch))).size, 4);
  for (const id of [1, 7, 13, 19]) {
    const p = Loom.generate(id);
    const art = Art.weave(p.rows, p.pins);
    assert.equal(Array.from(art.matchAll(/data-band=/g)).length, p.rows.length);
    assert.doesNotMatch(art, /undefined|NaN/);
  }
});
