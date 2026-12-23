/* SPDX-License-Identifier: MIT — UI, local journal, input and sound. */
(() => {
  'use strict';
  const Art = window.LoomArt;
  const $ = id => document.getElementById(id);
  const two = n => String(n).padStart(2, '0');
  const storageKey = 'loomlogic.v1';
  const today = () => new Date().toISOString().slice(0, 10);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let raw;
  try { raw = localStorage.getItem(storageKey); } catch { /* Session-only mode. */ }
  const book = new LoomJournal.Journal(raw, navigator.language.startsWith('zh') ? 'zh' : 'en');
  const game = () => book.run.puzzle;
  const say = (en, zh) => book.lang === 'zh' ? zh : en;
  const names = [
    ['First Light', '晨光'], ['River Mist', '江雾'], ['Pine Dew', '松露'], ['Wild Rye', '野麦'],
    ['Hillside', '山坡'], ['Sunbeam', '曦晖'], ['Tide Pool', '潮池'], ['Sea Glass', '海玻璃'],
    ['Skylark', '云雀'], ['Salt Wind', '咸风'], ['Lagoon', '潟湖'], ['Blue Hour', '蓝调时分'],
    ['Saffron', '番红花'], ['Foxglove', '毛地黄'], ['Old Oak', '古橡'], ['Firefly', '流萤'],
    ['Cinder', '余烬'], ['Afterglow', '晚霞'], ['Polaris', '北辰'], ['Orchid', '幽兰'],
    ['Moonrise', '月升'], ['Starfall', '星落'], ['Solstice', '冬至'], ['Aurora', '极光']
  ];
  const chapters = [['Dawn', '破晓'], ['Coast', '海岸'], ['Ember', '暮色'], ['Night', '星夜']];
  const title = id => Loom.isDate(id) ? say('Daily Loom', '每日织局') : say(...names[id-1]);
  const label = (id, text) => {
    $(id).title = text;
    $(id).setAttribute('aria-label', text);
  };
  const button = (id, icon, text, visible = false) => {
    label(id, text);
    $(id).innerHTML = Art.icon(icon) + (visible ? '<span>' + text + '</span>' : '');
  };
  const modalButton = (action, text, icon = '', css = 'primary') =>
    `<button data-action="${action}" class="${css}">${icon ? Art.icon(icon) : ''}${text}</button>`;
  const isDaily = () => Loom.isDate(game().id);
  const directionText = dir => dir < 0 ? say('left', '左') : say('right', '右');
  let selected = 0;
  let suggestion = null;
  let context;
  let drag = null;

  function persist() {
    let saved = true;
    const data = book.serialize();
    try { localStorage.setItem(storageKey, data); } catch { saved = false; }
    $('saved').innerHTML = Art.icon('medal') + (saved
      ? say('Progress saved locally', '已在本机保存进度')
      : say('Session only · storage unavailable', '存储不可用 · 仅本次有效'));
  }

  function soundButton() {
    button('audio', book.sound ? 'sound' : 'mute', say('Sound', '音效'));
    $('audio').setAttribute('aria-pressed', String(book.sound));
  }

  function play(row = 0, solved = false) {
    if (!book.sound) return;
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') context.resume().catch(() => {});
      const scale = [294, 330, 392, 440, 494, 587];
      const notes = solved ? [294, 392, 494, 587] : [scale[row]];
      notes.forEach((frequency, index) => {
        const osc = context.createOscillator(), gain = context.createGain();
        const t = context.currentTime + index * 0.095;
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.095, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        osc.connect(gain).connect(context.destination);
        osc.start(t);
        osc.stop(t + 0.43);
      });
    } catch {
      book.sound = false;
      soundButton();
      $('feedback').textContent = say('Sound unavailable here.', '当前设备无法播放音效。');
    }
  }

  function layout() {
    const { chapter, id, totals, rows, par, pins } = game();
    document.documentElement.lang = book.lang === 'zh' ? 'zh-CN' : 'en';
    document.title = title(id) + ' · LoomLogic';
    $('nav').setAttribute('aria-label', say('Game menu', '游戏菜单'));
    $('tools').setAttribute('aria-label', say('Progress and controls', '进度与操作'));
    $('loom').setAttribute('aria-label', say('Loom', '织机'));
    $('logo').innerHTML = Art.logo();
    button('patterns', 'patterns', say('Patterns', '关卡'), true);
    button('daily', 'daily', isDaily() ? say('Return', '返回') : say('Daily', '每日挑战'), true);
    $('daily').classList.toggle('active', isDaily());
    button('help', 'help', say('How to play', '玩法'));
    button('close', 'close', say('Close', '关闭'));
    button('undo', 'undo', say('Undo', '撤销'));
    button('redo', 'redo', say('Redo', '重做'));
    button('reset', 'reset', say('Restart', '重新开始'));
    $('inspect').textContent = say('Check weave', '核对织样');
    label('inspect', say('Check weave without a hint (C)', '核对织样，不计提示（C）'));
    soundButton();
    label('language', say('切换到中文', 'Switch to English'));
    $('language').textContent = say('中文', 'EN');
    $('scene').innerHTML = Art.scene(chapter);
    $('chapter').textContent = isDaily() ? id + ' · UTC'
      : two(id) + '  /  ' + Loom.size + '   ·   ' + say(...chapters[chapter]);
    $('name').textContent = title(id);
    $('goal').innerHTML = pins.length
      ? say('Match each column’s target <strong>and</strong> slide a diamond into every gold ring.',
        '左右滑动彩带，让每列菱形数达到目标，<strong>并让所有金环内都有菱形</strong>。')
      : say('Slide each ribbon until the bright diamonds in every column match the <strong>target</strong> above.',
        '左右滑动彩带，让每列亮色菱形的数量与上方的<strong>目标数</strong>相同。');
    $('movesText').textContent = say('Moves', '步数');
    $('parText').textContent = say('Par', '最优');
    $('matchesText').textContent = say('Matched', '达标列');
    $('par').textContent = par;
    $('shortcuts').innerHTML = [
      ['↑ ↓', say('Select a row', '选择行')], ['← →', say('Slide', '滑动')],
      ['Z / Y', say('Undo & redo', '撤销与重做')], ['H', say('Hint', '提示')]
    ].map(([keys, text]) => `<span class="shortcut"><kbd>${keys}</kbd>${text}</span>`).join('');

    const loom = $('loom');
    loom.style.setProperty('--columns', totals.length);
    loom.style.setProperty('--rows', rows.length);
    loom.style.setProperty('--edge', (4200 / (rows.length * 100 + 84)) + '%');
    loom.toggleAttribute('data-wide', totals.length > 5);
    $('targets').innerHTML = totals.map((n, i) =>
      `<div role="listitem" class="counter"><span></span><small>/</small><b>${n}</b><div class="tick">${Art.icon('check')}</div></div>`).join('');
    for (const [side, dir] of [['left', -1], ['right', 1]]) {
      $(side).innerHTML = rows.map((row, i) =>
        `<button class="arrow" data-row="${i}" data-dir="${dir}" style="--thread:${Art.thread[i]}">${Art.icon(side)}</button>`).join('');
    }
    selected = 0;
    drag = null;
    render();
  }

  function highlight(show = true) {
    document.querySelectorAll('.arrow').forEach(el => {
      const row = Number(el.dataset.row), direction = Number(el.dataset.dir);
      el.classList.toggle('selected', show && row === selected);
      el.classList.toggle('suggested', suggestion?.row === row && suggestion.direction === direction);
    });
  }

  function render(motion = null) {
    const { rows, current, matches, filled, solved } = book.run.board;
    const { pins, totals } = game();
    suggestion = null;
    $('loom').classList.toggle('solved', solved);
    $('fabric').innerHTML = Art.weave(rows, pins);
    if (motion && !reduced.matches) {
      const band = document.querySelector(`[data-band="${motion.row}"]`);
      band.animate([{ transform: `translateX(${-16 * motion.direction}px)` }, { transform: 'translateX(0)' }],
        { duration: 170, easing: 'ease-out' });
    }
    Array.from($('targets').children).forEach((el, i) => {
      el.firstElementChild.textContent = current[i];
      el.classList.toggle('matched', current[i] === totals[i]);
      el.setAttribute('aria-label', say(
        `Column ${i+1}: ${current[i]} of ${totals[i]}`, `第 ${i+1} 列：当前 ${current[i]}，目标 ${totals[i]}`));
    });
    document.querySelectorAll('.arrow').forEach(el => {
      const row = Number(el.dataset.row), direction = directionText(Number(el.dataset.dir));
      const pin = pins.filter(([r]) => r === row).map(([, c]) => c + 1);
      const rings = pin.length ? say('; ring at ' + pin.join(', '), '；金环在第 ' + pin.join('、') + ' 列') : '';
      const state = Array.from(rows[row], bit => bit === '1' ? say('on', '亮') : say('off', '暗')).join(' ');
      el.setAttribute('aria-label', say(`Slide row ${row+1} ${direction}`, `第 ${row+1} 行向${direction}移`) + ': ' + state + rings);
      el.disabled = solved;
    });
    highlight(Boolean(motion));
    $('moves').textContent = book.run.moves;
    const report = say('Column totals: ', '各列针数：') +
      current.map((n, i) => n + '/' + totals[i]).join(', ');
    $('announcement').textContent = motion ? report : '';
    $('matches').textContent = matches + ' / ' + totals.length;
    $('undo').disabled = !book.run.canUndo;
    $('redo').disabled = !book.run.canRedo;
    $('reset').disabled = !book.run.moves && !book.run.canRedo && !book.run.hinted;
    button('hint', solved ? 'medal' : 'hint', solved ? say('Result', '成绩') : say('Hint', '提示'), true);
    $('feedback').textContent = solved ? say('Pattern complete!', '织样完成！') :
      (pins.length ? say(`Gold rings: ${filled} / ${pins.length}`, `金环：${filled} / ${pins.length}`) : '');
    persist();
  }

  function inspect() {
    const { columns, empty } = Loom.audit(game(), book.run.board);
    const rows = columns.map(({ column, target, current, needed }) => {
      const state = needed === 0 ? say('Matched', '已达标')
        : needed > 0 ? say(`Need ${needed}`, `少 ${needed} 针`) : say(`${-needed} extra`, `多 ${-needed} 针`);
      return `<tr><th scope="row">${column+1}</th><td>${current} / ${target}</td>
        <td class="${needed ? 'gap' : 'matched'}">${state}</td></tr>`;
    }).join('');
    let pins = '';
    if (game().pins.length) {
      pins = `<h3>${say('Empty gold rings', '未填满的金环')} · ${empty.length}</h3>`;
      pins += empty.map(({ row, column }) =>
        `<button class="outlined" data-inspect-row="${row}">${say(
          `Select row ${row+1} · ring in column ${column+1}`,
          `定位第 ${row+1} 行 · 金环在第 ${column+1} 列`)}</button>`
      ).join('') || `<p>${say('All rings filled.', '金环已全部填满。')}</p>`;
    }
    show('inspect', say('Check weave', '核对织样'), `<div id="weaveReport">
      <p>${say('Read the clues without using a hint or spending a move.', '只核对当前针数和金环，不消耗步数，不计入提示。')}</p>
      <table><thead><tr><th scope="col">${say('Column', '列')}</th>
      <th scope="col">${say('Now / goal', '当前 / 目标')}</th><th scope="col">${say('Status', '差额')}</th></tr></thead>
      <tbody>${rows}</tbody></table>${pins}</div>
      ${modalButton('close', say('Back to the loom', '返回织机'))}`);
  }

  function showHint() {
    if (book.run.board.solved) return result();
    suggestion = book.run.tip();
    const { row, direction, remaining } = suggestion;
    selected = row;
    highlight();
    $('feedback').textContent = say(
      `Row ${row+1} ${directionText(direction)} · ${remaining} optimal ${remaining === 1 ? 'move' : 'moves'} left`,
      `第 ${row+1} 行向${directionText(direction)}移 · 最少还需 ${remaining} 步`);
    persist();
  }

  function act(type, row, direction) {
    const run = book.run;
    if (type !== 'move') {
      const step = type === 'undo' ? -run.turns[run.cursor-1] : run.turns[run.cursor];
      if (!step) return;
      row = Math.abs(step) - 1;
      direction = Math.sign(step);
    }
    if (!run[type](row, direction)) return;
    selected = row;
    render({ row, direction });
    play(row, run.board.solved);
    if (run.board.solved) result();
  }

  function show(id, title, content) {
    $('dialog').dataset.screen = id;
    $('dialogTitle').textContent = title;
    $('content').innerHTML = content;
    $('dialog').showModal();
    $('dialog').scrollTop = 0;
  }

  function choose(id) {
    $('dialog').close();
    book.open(id);
    layout();
  }

  function patterns() {
    book.remember();
    const done = names.filter((_, i) => book.records[i+1]?.best).length;
    let html = '';
    chapters.forEach((pair, ch) => {
      const number = ch * 6 + 1;
      const { totals, rows } = Loom.generate(number);
      html += `<div class="collection label">${say(...pair)}<span>${totals.length} × ${rows.length}</span></div><div class="tiles">`;
      for (let id = number; id < number + 6; id++) {
        const entry = book.records[id];
        const description = two(id) + ' · ' + title(id) + (entry?.best ? say(' · Best ', ' · 最佳 ') + entry.best : '');
        const mark = !entry?.best ? '' : `<span class="mark ${entry.medal ? 'perfect' : ''}">${Art.icon(entry.medal ? 'medal' : 'check')}</span>`;
        html += `<button class="${id === game().id ? 'current' : ''}" data-level="${id}" title="${description}" aria-label="${description}">${two(id)}${mark}</button>`;
      }
      html += '</div>';
    });
    html += `<p class="legend"><span class="sample">${Art.icon('check')}${say('Completed', '已完成')}</span><span class="sample">${Art.icon('medal')}${say('Par without hints', '无提示最优解')}</span></p>`;
    show('patterns', say('Patterns', '关卡') + ' · ' + done + ' / ' + Loom.size, html);
  }

  function help() {
    show('help', say('How to play', '玩法'), `
      <h3>${say('1. Read the counters', '1. 查看列计数')}</h3>
      <p>${say('Each diamond counts as one stitch. A counter of <b>2 / 3</b> means two now, three needed. Match every column to turn all the counters green.',
        '每个亮色菱形计 1 针。<b>2 / 3</b> 表示当前 2 针，目标 3 针。让所有列的计数都匹配并变绿。')}</p>
      <h3>${say('2. Slide a whole row', '2. 平移整行')}</h3>
      <p>${say('Tap the side arrows or swipe a ribbon. Every slide is one space. A stitch leaving one edge comes back on the opposite edge.',
        '轻点两边的箭头或左右滑动彩带。每次移动一格，移出边缘的针脚会从另一端出现。')}</p>
      <h3>${say('3. Fill the rings', '3. 填满金环')}</h3>
      <p>${say('From pattern 07, every gold ring must also hold a diamond. Gold rings never move.',
        '从第 07 关开始，固定不动的金环里也必须有菱形。')}</p>
      <h3>${say('Check the weave (C)', '核对织样（C）')}</h3>
      <p>${say('Compare current and target counts. Select an empty ring to focus its row without using a hint.',
        '查看每列多几针或少几针。点未填满的金环可以定位到对应行，不算使用提示。')}</p>
      <h3>${say('Try for a perfect weave', '挑战完美织样')}</h3>
      <p>${say('Par is the fewest possible moves. Finish at par without hints for a gold mark. Undo removes a move. A hint highlights one optimal slide, but never plays it for you.',
        '最优步数是理论最少步数。无提示且以最优步数完成可获得金色标记。撤销会减去一步，提示只标出最优方向，不代替你操作。')}</p>
      ${modalButton('close', say('Back to the loom', '返回织机'))}`);
  }

  function reset() {
    if (!book.run.moves && !book.run.canRedo && !book.run.hinted) return;
    show('reset', say('Start again?', '重新开始？'),
      '<p>' + say('Clear the current moves and hints. Your best score will stay.', '本局步数和提示将被清空，最佳成绩会保留。') + '</p>' +
      modalButton('restart', say('Restart', '重新开始'), 'reset'));
  }

  function result() {
    const run = book.run;
    const heading = run.perfect ? say('Perfect weave', '完美织样') : say('Pattern complete', '织样完成');
    const onward = isDaily() ? say('Return to patterns', '返回常规关卡') :
      (game().id === Loom.size ? say('All patterns', '查看全部关卡') : say('Next pattern', '下一关'));
    const marks = run.hinted ? say(' · Hints used', ' · 已用提示') : say(' · No hints', ' · 无提示');
    const score = say(`${run.moves} moves · Par ${game().par}`, `${run.moves} 步 · 最优 ${game().par} 步`);
    show('result', heading,
      `<div class="preview">${Art.weave(run.board.rows, [], 'preview')}</div>
      <h3 class="medal">${Art.icon(run.perfect ? 'medal' : 'check')}${title(game().id)}</h3>
      <p>${score + marks}</p>` +
      modalButton('next', onward, 'next') +
      modalButton('card', say('Save SVG postcard', '保存 SVG 明信片'), 'save', 'outlined download') +
      modalButton('restart', say('Play again', '再来一局'), 'reset', 'outlined download'));
  }

  function download() {
    if (!book.run.board.solved) return;
    const { id, chapter, par } = game();
    const prefix = isDaily() ? id : two(id) + ' / ' + Loom.size;
    const caption = prefix + say(`   ·   ${book.run.moves} moves   ·   Par ${par}`, `   ·   ${book.run.moves} 步   ·   最优 ${par} 步`);
    const postcard = Art.postcard({ rows: book.run.board.rows, title: title(id), caption, chapter });
    const blob = new Blob([postcard], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'loomlogic-' + (isDaily() ? id : two(id)) + '.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  $('patterns').onclick = patterns;
  $('daily').onclick = () => choose(isDaily() ? book.last : today());
  $('help').onclick = help;
  $('language').onclick = () => { book.lang = say('zh', 'en'); layout(); };
  $('audio').onclick = () => {
    book.sound = !book.sound;
    soundButton();
    play();
    persist();
  };
  $('undo').onclick = () => act('undo');
  $('redo').onclick = () => act('redo');
  $('hint').onclick = showHint;
  $('inspect').onclick = inspect;
  $('reset').onclick = reset;
  $('close').onclick = () => $('dialog').close();
  $('content').onclick = event => {
    const el = event.target.closest('button');
    if (!el) return;
    if (el.dataset.level) return choose(Number(el.dataset.level));
    if (el.dataset.inspectRow !== undefined) {
      selected = Number(el.dataset.inspectRow);
      $('dialog').close();
      $('left').children[selected].focus();
      highlight();
      return;
    }
    switch (el.dataset.action) {
      case 'close': return $('dialog').close();
      case 'restart':
        $('dialog').close();
        book.run.reset();
        selected = 0;
        return render();
      case 'next':
        $('dialog').close();
        if (isDaily()) return choose(book.last);
        if (game().id === Loom.size) return patterns();
        return choose(game().id + 1);
      case 'card': return download();
    }
  };
  $('loom').onclick = event => {
    const arrow = event.target.closest('.arrow');
    if (arrow) act('move', Number(arrow.dataset.row), Number(arrow.dataset.dir));
  };

  function stopDrag() {
    if (drag?.band) drag.band.style.transform = '';
    drag = null;
  }

  $('fabric').onpointerdown = event => {
    if (book.run.board.solved || !event.isPrimary || event.button !== 0) return;
    const rect = $('fabric').getBoundingClientRect();
    const unit = rect.width / game().totals.length;
    const row = Math.floor((event.clientY - rect.top) / unit - 0.42);
    if (row < 0 || row >= game().rows.length) return;
    const band = document.querySelector(`[data-band="${row}"]`);
    drag = { row, id: event.pointerId, x: event.clientX, y: event.clientY, unit, band };
    $('fabric').setPointerCapture(event.pointerId);
    selected = row;
    highlight();
  };
  $('fabric').onpointermove = event => {
    if (drag?.id !== event.pointerId || reduced.matches) return;
    const dx = Math.max(-13, Math.min(13, (event.clientX - drag.x) * 55 / drag.unit));
    drag.band.style.transform = 'translateX(' + dx + 'px)';
  };
  $('fabric').onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const { x, y, row, unit } = drag;
    stopDrag();
    const dx = event.clientX - x, dy = Math.abs(event.clientY - y);
    if (Math.abs(dx) >= Math.max(12, unit * 0.23) && Math.abs(dx) > dy) act('move', row, Math.sign(dx));
  };
  $('fabric').onpointercancel = $('fabric').onlostpointercapture = stopDrag;

  document.addEventListener('keydown', event => {
    if ($('dialog').open || event.altKey || event.isComposing || drag) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key !== 'z' && key !== 'y') return;
    }
    if (key === 'arrowup' || key === 'arrowdown') {
      if (book.run.board.solved) return;
      const n = game().rows.length;
      selected = (selected + (key === 'arrowup' ? -1 : 1) + n) % n;
      highlight();
      const side = document.activeElement?.dataset.dir === '1' ? 'right' : 'left';
      $(side).children[selected].focus({ preventScroll: true });
    } else if (key === 'arrowleft' || key === 'arrowright') {
      act('move', selected, key === 'arrowleft' ? -1 : 1);
    } else if (key === 'z' && !event.shiftKey) act('undo');
    else if (key === 'y' || (key === 'z' && event.shiftKey)) act('redo');
    else if (key === 'h') showHint();
    else if (key === 'c') inspect();
    else if (key === '?') help();
    else return;
    event.preventDefault();
  });
  $('loom').addEventListener('focusin', event => {
    if (!event.target.classList.contains('arrow')) return;
    selected = Number(event.target.dataset.row);
    highlight();
  });
  layout();
})();
