/* SPDX-License-Identifier: MIT — bounded undo and defensive persistence. */
(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./loom.js'));
  else root.LoomJournal = factory(root.Loom);
})(globalThis, function (Loom) {
  'use strict';

  const HISTORY = 512;
  const DAILY_LIMIT = 14;
  const validPattern = id => Number.isInteger(id) && id >= 1 && id <= Loom.size;
  const whole = n => Number.isSafeInteger(n) && n >= 0;
  const apply = (offsets, step, width) =>
    Loom.shiftRow(offsets, Math.abs(step) - 1, Math.sign(step), width);

  function validRecord(record, height, width) {
    return record && Array.isArray(record.base) && record.base.length === height &&
      record.base.every(n => whole(n) && n < width) &&
      whole(record.skipped) && record.skipped < Number.MAX_SAFE_INTEGER - HISTORY &&
      Array.isArray(record.turns) && record.turns.length <= HISTORY &&
      record.turns.every(n => Number.isInteger(n) && n !== 0 && Math.abs(n) <= height) &&
      whole(record.cursor) && record.cursor <= record.turns.length &&
      typeof record.hinted === 'boolean' && typeof record.medal === 'boolean' &&
      (record.best === null || (whole(record.best) && record.best > 0));
  }

  class Run {
    constructor(puzzle, saved) {
      this.puzzle = puzzle;
      this.width = puzzle.totals.length;
      this.best = null;
      this.medal = false;
      this.reset();
      if (!validRecord(saved, puzzle.rows.length, this.width)) return;
      this.base = saved.base.slice();
      this.skipped = saved.skipped;
      this.turns = saved.turns.slice();
      this.cursor = saved.cursor;
      this.hinted = saved.hinted;
      this.best = saved.best;
      this.medal = saved.medal;
      this.offsets = this.turns.slice(0, this.cursor)
        .reduce((current, step) => apply(current, step, this.width), this.base);
      this.update();
    }

    reset() {
      this.base = this.puzzle.rows.map(() => 0);
      this.skipped = this.cursor = 0;
      this.turns = [];
      this.hinted = false;
      this.offsets = this.base.slice();
      this.update();
    }

    get moves() { return this.skipped + this.cursor; }
    get canUndo() { return this.cursor > 0; }
    get canRedo() { return this.cursor < this.turns.length; }
    get perfect() { return this.board.solved && !this.hinted && this.moves === this.puzzle.par; }

    update() {
      this.board = Loom.progress(this.puzzle, this.offsets);
      if (this.board.solved) {
        this.best = Math.min(this.best ?? Infinity, this.moves);
        this.medal ||= this.perfect;
      }
    }

    tip() {
      const suggestion = Loom.hint(this.puzzle, this.offsets);
      if (suggestion) this.hinted = true;
      return suggestion;
    }

    move(row, direction) {
      if (this.board.solved) return false;
      this.offsets = Loom.shiftRow(this.offsets, row, direction, this.width);
      this.turns.length = this.cursor;
      this.turns.push(direction * (row + 1));
      if (this.turns.length > HISTORY) {
        this.base = apply(this.base, this.turns.shift(), this.width);
        this.skipped++;
      }
      this.cursor = this.turns.length;
      this.update();
      return true;
    }

    undo() {
      if (!this.canUndo) return false;
      this.offsets = apply(this.offsets, -this.turns[--this.cursor], this.width);
      this.update();
      return true;
    }

    redo() {
      if (!this.canRedo) return false;
      this.offsets = apply(this.offsets, this.turns[this.cursor++], this.width);
      this.update();
      return true;
    }

    snapshot() {
      const { base, turns, cursor, skipped, hinted, best, medal } = this;
      return { base: base.slice(), turns: turns.slice(), cursor, skipped, hinted, best, medal };
    }
  }

  class Journal {
    constructor(raw, language = 'en') {
      let data;
      try { data = JSON.parse(raw); } catch { data = null; }
      if (!data || data.version !== 1) data = {};
      this.lang = ['en', 'zh'].includes(data.lang) ? data.lang : (language === 'zh' ? 'zh' : 'en');
      this.sound = data.sound === true;
      this.last = validPattern(data.last) ? data.last : 1;
      this.records = Object.create(null);
      const entries = data.records && typeof data.records === 'object' ? data.records : {};
      const dates = Object.keys(entries).filter(Loom.isDate).sort().slice(-DAILY_LIMIT);
      for (const id of [...Array.from({ length: Loom.size }, (_, i) => i + 1), ...dates]) {
        const [h, w] = id <= 6 ? [4, 5] : id <= 12 ? [5, 6] : id <= 18 ? [5, 7] : [6, 7];
        if (validRecord(entries[id], h, w)) this.records[id] = entries[id];
      }
      this.open(validPattern(data.active) || Loom.isDate(data.active) ? data.active : this.last);
    }

    open(id) {
      const puzzle = Loom.generate(id);
      if (this.run) this.remember();
      if (validPattern(id)) this.last = id;
      this.run = new Run(puzzle, this.records[id]);
    }

    remember() {
      const id = this.run.puzzle.id;
      this.records[id] = this.run.snapshot();
      const others = Object.keys(this.records).filter(k => Loom.isDate(k) && k !== id).sort();
      const keep = DAILY_LIMIT - Number(Loom.isDate(id));
      while (others.length > keep) delete this.records[others.shift()];
    }

    serialize() {
      this.remember();
      const { lang, sound, last, records } = this;
      return JSON.stringify({ version: 1, lang, sound, last, records, active: this.run.puzzle.id });
    }
  }

  return { Run, Journal, HISTORY, DAILY_LIMIT };
});
