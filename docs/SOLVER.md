# Why LoomLogic can promise a shortest hint

## Model

A ribbon is a binary word of width **w**. A one is a bright diamond, a zero passes behind a vertical band. Row offsets increase to the right, modulo **w**. A valid final placement has each column sum equal to its target, and a one at every fixed ring.

Every ribbon used by the generator is **primitive**: no nonzero rotation below **w** leaves it unchanged. The search therefore does not count an identical visible state twice on one row.

## Search

1. Build each row's candidate list from all rotations satisfying that row's rings.
2. Visit rows in order of increasing candidate count.
3. For each column and each suffix of unplaced rows, count the rows that **must** contribute one, and those that **can** contribute one.
4. Subtract the current choice from the remaining targets. Reject any branch outside those suffix bounds.
5. The final suffix contributes exactly zero. A surviving leaf is a complete solution. Stop at two solutions when checking uniqueness.

Every rejected branch violates a necessary bound. Every surviving leaf satisfies all columns and all rings. Exploring the finite domain this way distinguishes zero, one and several accepting placements without enumerating move histories.

Patterns 01–06 use curated starts. Later boards begin as a satisfying weave, are scrambled to a specified distance, and pass the uniqueness check. For regular patterns each individual ring is also tested by removing it: another solution must then exist. Daily boards require the ring set as a whole to matter. The seeded daily search has a finite retry budget; in the unlikely event it expires, the date is assigned a verified final-chapter board instead. Dates are not guaranteed to be globally distinct.

## Distance

For row **i** with current offset **aᵢ** and target **bᵢ**, let **dᵢ** be the smaller of the right and left circular distances:

```text
dᵢ = min((bᵢ − aᵢ) mod w, (aᵢ − bᵢ) mod w)
D  = Σ dᵢ
```

One move affects one row by one place. Any route to the unique target needs at least **dᵢ** moves on that row, so **D** is a lower bound. Conversely, move each ribbon along its shorter arc, in any order. Intermediate positions need not satisfy the final clues. The resulting legal path uses exactly **D** moves, proving the bound is tight.

Hints inspect only moves reducing **D** by one. Among ties they prefer more matched counters and occupied rings. Sometimes an optimal move will still turn a green counter off temporarily.

## Try it in Node

```js
const Loom = require('./loom.js');
const puzzle = Loom.generate(7);            // or '2028-02-29'
let position = puzzle.rows.map(() => 0);
while (!Loom.progress(puzzle, position).solved) {
  const { row, direction, remaining } = Loom.hint(puzzle, position);
  console.log(remaining, row + 1, direction > 0 ? 'right' : 'left');
  position = Loom.shiftRow(position, row, direction, puzzle.totals.length);
}
```

The test suite cross-checks the solver against independent brute-force enumeration on the first twelve boards. A separate breadth-first search measures all 625 positions of the opening loom and checks each hint distance. A leap-year sweep checks one solution and the advertised par for 366 daily seeds.

## 中文摘要

每行是循环二进制串，1 表示菱形在经线上方。按金环约束筛选各行的旋转位置，再从候选最少的行开始搜索。对每列计算剩余各行必然和可能贡献的针数，若剩余目标超出区间则剪枝。找到两个解即可判定不唯一。

每一步只能改变一行一格。唯一解确定后，每行至少要走到目标的最短环形距离；又因为中间状态不必立即满足计数与金环，所以将各行分别沿最短方向移动，恰好能达到这个总距离。提示只会选择使总距离减少一步的操作。

每日关卡按 UTC 日期确定种子。若有限次尝试仍未生成合格题面，会选取一个已验证的末章关卡作为保底；不保证所有日期永不重复。
