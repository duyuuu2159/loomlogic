> **Development has moved.** [Open the maintained project](https://github.com/duyuuu2159/duyu-offline/tree/main/apps/loomlogic). This repository preserves the original versions and history.

# LoomLogic

[简体中文](README.zh-CN.md) · [Solver notes](docs/SOLVER.md) · [MIT](LICENSE)

Slide the ribbons. Count the diamonds. Weave a pattern that satisfies every column, then save the finished fabric as a postcard.

![First Light, the opening loom with four movable ribbons](docs/desktop.png)

## Play

Open **index.html** in a modern browser. No installation, account, server, web fonts or internet connection is required. The interface supports English and Simplified Chinese.

- A counter such as **2 / 3** means two bright diamonds are visible in this column, but three are needed. Match every counter.
- Slide a whole ribbon one place left or right. Diamonds wrap around at the edges.
- Starting with pattern 07, every fixed gold ring must **also** contain a diamond. All-green counters alone may not be enough.
- **Check weave** (C) compares every column to its target. Select an empty ring to focus that row. This does not use a hint, take a move or disqualify a perfect result.
- **Par** is the exact minimum number of moves from the start. Undo removes a move. Reach par without using a hint to earn a gold mark.
- On completion, download an original SVG postcard of the fabric. It is an image, not a save file.

| Input | Action |
| --- | --- |
| Side arrows, horizontal swipe or drag | Slide one row by one space |
| ↑ / ↓ | Select a row |
| ← / → | Slide the selected row |
| Z / Y | Undo / redo; Ctrl or Cmd shortcuts also work |
| H | Highlight a shortest-path move without taking it |
| ? / Esc | Open help / close a dialog |

There are **24 patterns in four chapters**. All are available from the pattern book. **Daily** selects a deterministic challenge using the device's current UTC date; **Return** resumes your last regular pattern. Progress is kept separately for each pattern and up to 14 daily boards.

The game uses local browser storage only. If storage is unavailable, you can still play, but progress will not survive a reload. Browser treatment of local file URLs varies; moving the HTML file or switching browsers may start a fresh journal. Keep one game tab open at a time. Sound is opt-in. The interface honors reduced motion and marks matched counters with both a check and a color change.

## Build a portable copy

Use Node.js 20 or newer for development; the game itself needs no Node installation. The standard test suite and build use only built-in Node modules.

```sh
npm test
npm run build
# Or choose an output path:
node tools/inline.cjs "out/My Loom.html"
```

Open **dist/loomlogic.html** or send that single file to a friend. For static hosting, either serve the generated HTML as the site index, or keep the source page together with its CSS and four JavaScript files. The single-file build uses inline CSS and scripts; use the separate source files when an inline-script policy would block it.

## Why the hints work

The solver enumerates cyclic row placements, pruning impossible column totals. A board must have one accepting placement. Removing **any individual ring** from a campaign puzzle introduces another valid arrangement, so these clues are never decorative.

Since slides affect just one row, summing the shortest circular distance to each row's unique target gives the exact remaining move count. Every hint reduces that sum by one, even after a detour. The [solver notes](docs/SOLVER.md) include the proof and a small Node example.

## Browser checks

The optional browser suite requires the separate `playwright-core` module and an existing Edge or Chromium executable. It opens a local file in an offline context, verifies desktop and mobile interactions, checks the downloaded SVG and reports attempted network requests.

```sh
npm install --no-save --ignore-scripts --no-package-lock playwright-core
npm run build
# Set BROWSER_EXE to the path of your installed browser.
# STUDIO_PATH defaults to index.html; QA_OUT defaults to qa/.
npm run test:browser
```

For example, in PowerShell:

```powershell
$env:BROWSER_EXE = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$env:STUDIO_PATH = 'dist\loomlogic.html'
$env:QA_OUT = 'qa'
node tests/browser.cjs
```

## Source map

| File | Responsibility |
| --- | --- |
| `loom.js` | Pure rules, seeded generator, constraint search and optimal hints |
| `journal.js` | Bounded undo, replay, best scores and defensive save parsing |
| `art.js` | Original textile patterns, landscapes, icons and SVG postcards |
| `app.js` | Accessible controls, gestures, localization and synthesized sound |
| `tools/inline.cjs` | Deterministic HTML bundler |

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before changing the daily generator or save format. Code and artwork are released under the [MIT License](LICENSE).
