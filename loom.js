/* SPDX-License-Identifier: MIT
 * The rule engine: independent of the DOM, wall clock and storage.
 * Each bit describes the ribbon's position relative to the warp.
 */
(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Loom = factory();
})(globalThis, function () {
  'use strict';

  const mod = (n, m) => ((n % m) + m) % m;
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);
  const ones = row => row.split('1').length - 1;
  const rotate = (row, n) => {
    const cut = mod(-n, row.length);
    return row.slice(cut) + row.slice(0, cut);
  };
  const rotations = row => Array.from(row, (_, i) => rotate(row, i));
  const counts = rows => Array.from(rows[0], (_, c) =>
    rows.reduce((total, row) => total + Number(row[c]), 0));

  function validate(puzzle) {
    const { rows, totals, pins } = puzzle;
    if (!Array.isArray(rows) || rows.length < 3 || rows.length > 6 ||
        !Array.isArray(totals) || totals.length < 4 || totals.length > 7 ||
        rows.some(row => typeof row !== 'string' || row.length !== totals.length ||
          /[^01]/.test(row) || new Set(rotations(row)).size !== row.length) ||
        totals.some(t => !Number.isInteger(t) || t < 0 || t > rows.length) ||
        sum(totals) !== sum(rows.map(ones)) || !Array.isArray(pins) ||
        pins.some(pin => !Array.isArray(pin) || pin.length !== 2 ||
          !pin.every(Number.isInteger) || pin[0] < 0 || pin[0] >= rows.length ||
          pin[1] < 0 || pin[1] >= totals.length) ||
        new Set(pins.map(String)).size !== pins.length) {
      throw new TypeError('Invalid loom puzzle');
    }
    return puzzle;
  }

  function progress(puzzle, offsets) {
    const rows = puzzle.rows.map((row, i) => rotate(row, offsets[i]));
    const current = counts(rows);
    const matches = current.filter((value, i) => puzzle.totals[i] === value).length;
    const filled = puzzle.pins.filter(([r, c]) => rows[r][c] === '1').length;
    const solved = matches === current.length && filled === puzzle.pins.length;
    return { rows, current, matches, filled, solved };
  }

  // This is a readout of the visible clues, not a call to the solver.
  function audit(puzzle, board) {
    const columns = puzzle.totals.map((target, column) => ({
      column, target, current: board.current[column], needed: target - board.current[column]
    }));
    const empty = puzzle.pins.filter(([row, column]) => board.rows[row][column] !== '1')
      .map(([row, column]) => ({ row, column }));
    return { columns, empty };
  }

  // Enumerate placements, not paths. Order the most constrained ribbons first.
  // Suffix bounds give the minimum / maximum possible contributions to each
  // column from *all remaining* ribbons, including those constrained by rings.
  function solutions(puzzle, limit = 2) {
    const { rows, totals, pins } = validate(puzzle);
    if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Bad limit');
    const choices = rows.map((row, index) => {
      const required = pins.filter(([r]) => r === index).map(([, c]) => c);
      const options = rotations(row).map((bits, shift) => ({
        bits: Array.from(bits, Number), shift
      })).filter(({ bits }) => required.every(c => bits[c]));
      return { index, options };
    }).sort((a, b) => a.options.length - b.options.length);
    if (choices.some(choice => choice.options.length === 0)) return [];

    const n = rows.length;
    const lo = Array.from({ length: n + 1 }, () => totals.map(() => 0));
    const hi = lo.map(row => row.slice());
    for (let i = n - 1; i >= 0; --i) {
      const { options } = choices[i];
      for (let c = 0; c < totals.length; ++c) {
        lo[i][c] = lo[i + 1][c] + Number(options.every(o => o.bits[c]));
        hi[i][c] = hi[i + 1][c] + Number(options.some(o => o.bits[c]));
      }
    }

    const remaining = totals.slice();
    const offsets = Array(n).fill(0);
    const found = [];
    function search(i) {
      if (i === n) {
        found.push(offsets.slice());
        return;
      }
      const { index, options } = choices[i];
      for (const { bits, shift } of options) {
        let viable = true;
        for (let c = 0; c < totals.length; ++c) {
          const left = remaining[c] - bits[c];
          if (left < lo[i + 1][c] || left > hi[i + 1][c]) {
            viable = false;
            break;
          }
        }
        if (!viable) continue;
        offsets[index] = shift;
        for (let c = 0; c < totals.length; ++c) remaining[c] -= bits[c];
        search(i + 1);
        for (let c = 0; c < totals.length; ++c) remaining[c] += bits[c];
        if (found.length >= limit) return;
      }
    }
    search(0);
    return found;
  }

  function distance(a, b, width) {
    return sum(a.map((x, i) => Math.min(mod(x - b[i], width), mod(b[i] - x, width))));
  }

  function shiftRow(offsets, row, direction, width) {
    if (!Number.isInteger(row) || row < 0 || row >= offsets.length ||
        (direction !== 1 && direction !== -1)) throw new RangeError('Bad slide');
    const result = offsets.slice();
    result[row] = mod(result[row] + direction, width);
    return result;
  }

  // Generated puzzles have one accepting placement. Since a move affects one
  // coordinate, any move reducing the sum of circular distances is optimal.
  function hint(puzzle, offsets) {
    const places = solutions(puzzle);
    if (places.length !== 1) throw new Error('Hints need one solution');
    const width = puzzle.totals.length;
    const remaining = distance(offsets, places[0], width);
    let best = null;
    for (let row = 0; row < offsets.length; ++row) {
      for (const direction of [-1, 1]) {
        const next = shiftRow(offsets, row, direction, width);
        if (distance(next, places[0], width) !== remaining - 1) continue;
        const { matches, filled } = progress(puzzle, next);
        const score = matches + filled;
        if (!best || score > best.score) best = { row, direction, score, remaining };
      }
    }
    return best;
  }

  // Seeded, non-cryptographic shuffles make daily games reproducible offline.
  function dice(seed) {
    let state = 0x712ac39d;
    for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
    if (state === 0) state = 1;
    return maximum => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      return Math.floor((state >>> 0) / 4294967296 * maximum);
    };
  }

  function shuffle(list, pick) {
    const result = list.slice();
    for (let i = result.length - 1; i > 0; --i) {
      const j = pick(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  const catalogs = new Map();
  function motifs(width) {
    if (!catalogs.has(width)) {
      const entries = [];
      for (let n = 1; n < 2 ** width - 1; ++n) {
        const row = n.toString(2).padStart(width, '0');
        const orbit = rotations(row);
        if (new Set(orbit).size === width && orbit.sort()[0] === row) entries.push(row);
      }
      catalogs.set(width, entries);
    }
    return catalogs.get(width);
  }

  // Six curated openings introduce wraparound without any extra pin constraints.
  const dawn = [
    ['10101 10100 11110 01000', '33211'],
    ['00111 01000 01100 11110', '12313'],
    ['00100 10111 00111 01100', '23131'],
    ['11101 01000 00110 10011', '21313'],
    ['01001 00100 10101 10111', '12331'],
    ['11010 01111 01010 00001', '32113']
  ];
  const campaign = [
    [5, 4, 0, [2, 3, 4, 4, 5, 6]],
    [6, 5, 1, [5, 6, 7, 7, 8, 9]],
    [7, 5, 2, [7, 8, 8, 9, 10, 11]],
    [7, 6, 3, [9, 10, 11, 12, 13, 14]]
  ];
  const size = campaign.length * 6;
  function isDate(id) {
    if (typeof id !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(id)) return false;
    const value = new Date(id + 'T00:00:00Z');
    return !Number.isNaN(+value) && value.toISOString().slice(0, 10) === id;
  }

  // Start with a satisfying fabric, constrain a few crossings, then choose a
  // scramble with exactly the requested par. Reject any ambiguous result.
  function generate(id) {
    const daily = isDate(id);
    if (!daily && (!Number.isInteger(id) || id < 1 || id > size)) {
      throw new RangeError('Expected a pattern number or a UTC calendar date');
    }
    const pick = dice('loomlogic/v1/' + id);
    const chapter = daily ? 3 : Math.floor((id - 1) / 6);
    const [width, height, rings, pars] = campaign[chapter];
    const par = daily ? 9 + pick(5) : pars[(id - 1) % 6];
    if (!chapter) {
      const [layout, goals] = dawn[id - 1];
      return { id, chapter, rows: layout.split(' '), totals: Array.from(goals, Number), pins: [], par };
    }
    const half = Math.floor(width / 2);
    for (let attempt = 0; attempt < 512; ++attempt) {
      const target = shuffle(motifs(width), pick).slice(0, height)
        .map(row => rotate(row, pick(width)));
      const totals = counts(target);
      if (totals.some(t => !t || t === height) || new Set(totals).size < 2) continue;
      const candidates = shuffle(target.map((_, i) => i), pick)
        .filter(i => ones(target[i]) > 1 && ones(target[i]) <= Math.ceil(width / 2));
      if (candidates.length < rings) continue;
      const pins = candidates.slice(0, rings).map(r => {
        const columns = Array.from(target[r], (_, c) => c).filter(c => target[r][c] === '1');
        return [r, columns[pick(columns.length)]];
      });
      const turns = target.map(() => 0);
      for (let i = 0; i < par; ++i) {
        const choices = turns.map((_, r) => r).filter(r => turns[r] < half);
        ++turns[choices[pick(choices.length)]];
      }
      const rows = target.map((row, i) => rotate(row, turns[i] * (pick(2) ? 1 : -1)));
      const game = { id, chapter, rows, totals, pins, par };
      const start = progress(game, rows.map(() => 0));
      if (rings && start.filled === rings) continue;

      if (solutions(game).length !== 1) continue;
      // Ring clues do real work. Campaign boards must become ambiguous when
      // *any one* ring is removed. For dailies the ring set must matter.
      const essential = daily
        ? solutions({ ...game, pins: [] }).length > 1
        : pins.every(pin => solutions({ ...game, pins: pins.filter(p => p !== pin) }).length > 1);
      if (essential) return game;
    }
    // A verified campaign board bounds daily generation even for an unlucky seed.
    if (daily) return { ...generate(19 + pick(6)), id };
    throw new Error('No unique fabric for ' + id);
  }

  return { rotate, progress, audit, solutions, shiftRow, distance, hint, generate, isDate, size };
});
