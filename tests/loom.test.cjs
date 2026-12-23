'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../loom.js');
const all = Array.from({ length: L.size }, (_, i) => L.generate(i + 1));
const zero = p => p.rows.map(() => 0);

// Independent brute-force oracle for small looms, with no pruning or solver calls.
function oracle({ rows, totals, pins }) {
  const width = totals.length;
  const answers = [];
  for (let code = 0; code < width ** rows.length; ++code) {
    const offsets = rows.map((_, i) => Math.floor(code / width ** i) % width);
    const on = (r, c) => rows[r][(c + width - offsets[r]) % width] === '1';
    if (!pins.every(([r, c]) => on(r, c))) continue;
    const matched = totals.every((target, c) => rows.filter((_, r) => on(r, c)).length === target);
    if (matched) answers.push(offsets);
  }
  return answers;
}

test('weave check reports surpluses and deficits, not suggested moves', () => {
  const game = all[0], board = L.progress(game, zero(game));
  const { columns, empty } = L.audit(game, board);
  assert.equal(columns.filter(c => !c.needed).length, board.matches);
  assert.equal(columns.reduce((sum, c) => sum + c.needed, 0), 0);
  assert.ok(columns.some(c => c.needed < 0));
  assert.ok(columns.some(c => c.needed > 0));
  assert.deepEqual(empty, []);
});
test('ring checks track current positions and leave board and puzzle intact', () => {
  for (const game of all.slice(6)) {
    const board = L.progress(game, zero(game));
    const before = JSON.stringify([game, board]);
    const { empty } = L.audit(game, board);
    assert.equal(empty.length, game.pins.length - board.filled);
    for (const { row, column } of empty) assert.equal(board.rows[row][column], '0');
    assert.equal(JSON.stringify([game, board]), before);
  }
});
test('a completed weave has neither column differences nor empty rings', () => {
  for (const game of [...all, L.generate('2026-12-22')]) {
    const { columns, empty } = L.audit(game, L.progress(game, L.solutions(game)[0]));
    assert.ok(columns.every(c => c.needed === 0));
    assert.deepEqual(empty, []);
  }
});

test('rotations wrap in either direction and preserve a full cycle', () => {
  assert.equal(L.rotate('10011', -1), '00111');
  assert.equal(L.rotate('10011', 1), '11001');
  assert.equal(L.rotate('10011', -49), '11001');
  assert.equal(L.rotate('10011', 5), '10011');
});

test('one move is immutable, row-local and reversible', () => {
  const start = [0, 0, 2];
  const next = L.shiftRow(start, 1, -1, 5);
  assert.deepEqual(next, [0, 4, 2]);
  assert.deepEqual(start, [0, 0, 2]);
  assert.deepEqual(L.shiftRow(next, 1, 1, 5), start);
  assert.throws(() => L.shiftRow(start, 3, 1, 5), RangeError);
  assert.throws(() => L.shiftRow(start, 1, 0, 5), RangeError);
});

test('first weave is readable and solvable in two opposite slides', () => {
  const p = all[0];
  const start = L.progress(p, zero(p));
  assert.deepEqual(start.current, [3, 2, 3, 1, 1]);
  assert.equal(start.matches, 3);
  assert.equal(L.progress(p, [1, 0, 4, 0]).solved, true);
});

test('all 24 campaign boards are nontrivial, distinct and uniquely solvable', () => {
  assert.equal(all.length, 24);
  assert.equal(new Set(all.map(p => p.rows.join(':'))).size, 24);
  for (const p of all) {
    const found = L.solutions(p, 3);
    assert.equal(found.length, 1, 'level ' + p.id);
    assert.equal(L.progress(p, zero(p)).solved, false);
    assert.equal(L.progress(p, found[0]).solved, true);
    assert.equal(L.distance(zero(p), found[0], p.totals.length), p.par);
    assert.equal(p.pins.length, p.chapter);
  }
});

test('every individual campaign ring disambiguates a real alternative', () => {
  for (const p of all.slice(6)) {
    for (const removed of p.pins) {
      const simpler = { ...p, pins: p.pins.filter(pin => pin !== removed) };
      const placements = L.solutions(simpler);
      assert.equal(placements.length, 2);
      const invalid = placements.find(offsets => !L.progress(p, offsets).solved);
      assert.ok(invalid);
      const almost = L.progress(p, invalid);
      assert.equal(almost.matches, p.totals.length);
      assert.equal(almost.filled, p.pins.length - 1);
    }
  }
});

test('pruned search agrees with exhaustive enumeration on opening and ring boards', () => {
  for (const p of all.slice(0, 12)) {
    assert.deepEqual(L.solutions(p, 50), oracle(p));
    const loose = { ...p, pins: [] };
    assert.deepEqual(L.solutions(loose, 100).map(String).sort(), oracle(loose).map(String).sort());
  }
});

test('ambiguous and impossible placements are not accepted as unique', () => {
  const p = { rows: ['1000', '1000', '1000'], totals: [1, 1, 1, 0], pins: [] };
  assert.equal(L.solutions(p).length, 2);
  assert.equal(L.solutions(p, 9).length, 6);
  assert.throws(() => L.hint(p, zero(p)), /one solution/);
  const impossible = { ...p, pins: [[1, 0], [1, 3]] };
  assert.deepEqual(L.solutions(impossible), []);
  assert.throws(() => L.hint(impossible, zero(p)), /one solution/);
});

test('malformed boards, repeated motifs and malformed date keys are rejected', () => {
  const p = all[0];
  for (const patch of [
    { rows: ['1010', '1000', '0110'], totals: [1, 2, 1, 1] },
    { rows: ['abc'] }, { totals: [0, 0, 0, 0, 0] }, { pins: [[99, 0]] },
    { pins: [[1, 0], [1, 0]] }, { pins: [[0, 0.1]] }, { totals: ['3', 3, 2, 1, 1] }
  ]) assert.throws(() => L.solutions({ ...p, ...patch }), TypeError);
  for (const key of [0, 25, -1, 1.5, '1', '2027-02-29', '2027-2-1', undefined]) {
    assert.throws(() => L.generate(key), RangeError);
  }
  assert.throws(() => L.solutions(p, 0), RangeError);
});

test('optimal hints solve every campaign board even after arbitrary detours', () => {
  for (const p of all) {
    const target = L.solutions(p)[0];
    const width = p.totals.length;
    for (const start of [zero(p), p.rows.map((_, i) => (p.id + i * 3) % width)]) {
      let offsets = start;
      const count = L.distance(offsets, target, width);
      for (let n = count; n > 0; n--) {
        const { row, direction, remaining } = L.hint(p, offsets);
        assert.equal(remaining, n);
        offsets = L.shiftRow(offsets, row, direction, width);
        assert.equal(L.distance(offsets, target, width), n - 1);
      }
      assert.equal(L.progress(p, offsets).solved, true);
      assert.equal(L.hint(p, offsets), null);
    }
  }
});

test('independent BFS confirms the hint distance on all 625 opening positions', () => {
  const p = all[0];
  const queue = oracle(p);
  const map = new Map([[String(queue[0]), 0]]);
  for (const offsets of queue) {
    for (let r = 0; r < 4; ++r) {
      for (const d of [-1, 1]) {
        const next = offsets.slice();
        next[r] = (next[r] + 5 + d) % 5;
        if (map.has(String(next))) continue;
        map.set(String(next), map.get(String(offsets)) + 1);
        queue.push(next);
      }
    }
  }
  assert.equal(queue.length, 625);
  for (const offsets of queue) {
    const tip = L.hint(p, offsets);
    assert.equal(tip?.remaining ?? 0, map.get(String(offsets)));
  }
});

test('daily seed fixture is stable and freshly allocated', () => {
  const original = L.generate('2026-12-19');
  assert.deepEqual(original.rows, ['1000110', '1001001', '0101100', '1110111', '0010111', '0001001']);
  assert.equal(original.par, 10);
  const another = L.generate('2026-12-19');
  assert.deepEqual(another, original);
  another.rows[0] = '';
  assert.deepEqual(L.generate('2026-12-19'), original);
});

test('366 UTC dates include leap day, no duplicate starts and one solution per day', () => {
  const starts = new Set();
  for (let i = 0; i < 366; i++) {
    const date = new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(0, 10);
    const p = L.generate(date);
    assert.equal(p.id, date);
    const found = L.solutions(p);
    assert.equal(found.length, 1, date);
    assert.equal(L.progress(p, found[0]).solved, true);
    assert.equal(L.solutions({ ...p, pins: [] }).length, 2);
    assert.equal(L.distance(zero(p), found[0], p.totals.length), p.par);
    starts.add(p.rows.join(':'));
  }
  assert.equal(starts.size, 366);
});
