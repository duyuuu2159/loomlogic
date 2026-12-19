'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../loom.js');
const { Run, Journal, HISTORY, DAILY_LIMIT } = require('../journal.js');
const start = () => new Run(L.generate(1));

test('undo, redo and a new branch preserve the displayed count', () => {
  const run = start();
  assert.equal(run.undo(), false);
  assert.equal(run.redo(), false);
  run.move(0, 1);
  run.move(1, -1);
  assert.equal(run.moves, 2);
  assert.equal(run.undo(), true);
  assert.equal(run.moves, 1);
  assert.equal(run.redo(), true);
  assert.equal(run.moves, 2);
  run.undo();
  run.move(1, 1);
  assert.equal(run.redo(), false);
  assert.deepEqual(run.offsets, [1, 1, 0, 0]);
});

test('completed runs are locked until undo or reset; personal records survive', () => {
  const run = start();
  run.move(0, 1);
  run.move(2, -1);
  assert.equal(run.perfect, true);
  assert.equal(run.medal, true);
  assert.equal(run.best, 2);
  assert.equal(run.move(0, 1), false);
  assert.equal(run.tip(), null);
  run.undo();
  assert.equal(run.board.solved, false);
  run.redo();
  assert.equal(run.board.solved, true);
  run.reset();
  assert.equal(run.best, 2);
  assert.equal(run.medal, true);
  assert.equal(run.moves, 0);
});

test('hints reveal no automatic move and disqualify only the current attempt', () => {
  const run = start();
  assert.equal(run.tip().remaining, 2);
  assert.equal(run.moves, 0);
  run.move(0, 1);
  run.move(2, -1);
  assert.equal(run.medal, false);
  assert.equal(run.best, 2);
  run.reset();
  run.move(2, -1);
  run.move(0, 1);
  assert.equal(run.medal, true);
});

test('bounded history folds older moves into a resumable base without losing the total', () => {
  const run = start();
  for (let i = 0; i < HISTORY + 13; i++) run.move(1, 1);
  assert.equal(run.moves, HISTORY + 13);
  assert.equal(run.snapshot().turns.length, HISTORY);
  const resumed = new Run(run.puzzle, run.snapshot());
  assert.deepEqual(resumed.offsets, run.offsets);
  for (let i = 0; i < HISTORY; ++i) assert.equal(resumed.undo(), true);
  assert.equal(resumed.undo(), false);
  assert.equal(resumed.moves, 13);
  assert.deepEqual(resumed.offsets, [0, 3, 0, 0]);
  for (let i = 0; i < HISTORY; ++i) resumed.redo();
  assert.deepEqual(resumed.offsets, run.offsets);
});

test('saved snapshots cannot mutate a running game', () => {
  const run = start();
  run.move(2, 1);
  const saved = run.snapshot();
  const resumed = new Run(run.puzzle, saved);
  saved.turns[0] = 100;
  saved.base.fill(9);
  assert.deepEqual(resumed.snapshot(), run.snapshot());
  resumed.undo();
  assert.deepEqual(resumed.offsets, [0, 0, 0, 0]);
});

test('invalid move logs are discarded instead of partially replayed', () => {
  const run = start();
  run.move(1, -1);
  const record = run.snapshot();
  for (const patch of [
    { base: [99] }, { turns: [0] }, { turns: [99] }, { cursor: -1 }, { cursor: 9 },
    { skipped: -1 }, { skipped: Number.MAX_SAFE_INTEGER }, { medal: 'true' },
    { best: '<script>' }, { turns: Array(HISTORY + 1).fill(1) }
  ]) {
    const restored = new Run(run.puzzle, { ...record, ...patch });
    assert.equal(restored.moves, 0);
    assert.deepEqual(restored.offsets, [0, 0, 0, 0]);
  }
});

test('corrupt storage, unsupported versions and unknown locales use safe defaults', () => {
  for (const raw of ['', 'null', '[0]', 'not-json', '{"version":0,"active":99}',
    '{"version":1,"active":"constructor","records":{},"lang":"<script>"}']) {
    const book = new Journal(raw, 'zh');
    assert.equal(book.run.puzzle.id, 1);
    assert.equal(book.lang, 'zh');
    assert.equal(book.sound, false);
  }
  assert.equal(new Journal(null, 'unknown').lang, 'en');
});

test('each board owns its hints and undo history across daily and campaign switches', () => {
  const book = new Journal();
  book.open(13);
  book.run.move(4, -1);
  book.run.tip();
  book.run.undo();
  book.open('2028-02-29');
  book.run.move(0, -1);
  book.sound = true;
  book.lang = 'zh';
  const restored = new Journal(book.serialize());
  assert.equal(restored.last, 13);
  assert.equal(restored.run.puzzle.id, '2028-02-29');
  assert.equal(restored.run.moves, 1);
  assert.equal(restored.run.hinted, false);
  assert.equal(restored.sound, true);
  assert.equal(restored.lang, 'zh');
  restored.open(restored.last);
  assert.equal(restored.run.moves, 0);
  assert.equal(restored.run.hinted, true);
  assert.equal(restored.run.canRedo, true);
  restored.run.redo();
  assert.equal(restored.run.offsets[4], 6);
});

test('retention trims old daily records but never removes campaign progress', () => {
  const book = new Journal();
  book.run.move(0, 1);
  for (let i = 1; i <= 20; ++i) book.open('2028-03-' + String(i).padStart(2, '0'));
  const restored = new Journal(book.serialize());
  assert.equal(Object.keys(restored.records).filter(L.isDate).length, DAILY_LIMIT);
  assert.equal(restored.records['2028-03-01'], undefined);
  assert.ok(restored.records['2028-03-20']);
  restored.open(1);
  assert.equal(restored.run.moves, 1);
});
