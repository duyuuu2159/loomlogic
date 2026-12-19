/* SPDX-License-Identifier: MIT — original, self-contained vector artwork. */
(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.LoomArt = factory();
})(globalThis, function () {
  'use strict';

  const ink = '#0b2528', ivory = '#f9ead2', gold = '#ecc786';
  const thread = ['#ee8969', '#efbe69', '#72c1b2', '#b19bce', '#dc8ea6', '#76afd1'];
  const palettes = [
    ['#214649', '#f4cb83', '#74a396', '#407973', '#df8662', '#1d4b4c'],
    ['#1e404e', '#e7eee0', '#75a9b5', '#40748d', '#87d0c0', '#235462'],
    ['#513b44', '#e9b881', '#ba8272', '#864e56', '#f4bf81', '#533d46'],
    ['#353951', '#ecd8c7', '#8685ad', '#56567c', '#ad99bc', '#2f4156']
  ];

  const escape = value => String(value).replace(/[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const dot = (x, y, r, fill, extra = '') =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
  const rect = (x, y, w, h, fill, rx = 0, extra = '') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
  const diamond = (x, y, r, fill) =>
    path(`M${x} ${y-r}l${r} ${r} -${r} ${r} -${r} -${r}Z`, fill);
  const stroke = (d, c, w = 1, extra = '') =>
    path(d, 'none', `stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}`);
  const gradient = (id, vertical, stops) =>
    `<linearGradient id="${id}" x2="${vertical ? '0' : '1'}" y2="${vertical ? '1' : '0'}">` +
    stops.map(([at, color, opacity = 1]) =>
      `<stop offset="${at}%" stop-color="${color}" stop-opacity="${opacity}"/>`).join('') +
    '</linearGradient>';
  const svg = (box, body) =>
    `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="${box}">${body}</svg>`;

  const icons = {
    patterns: 'M3 5.5q4-2.8 9 .3 5-3.1 9-.3v14q-4-2.8-9 .3-5-3.1-9-.3z M12 6v13.8',
    daily: 'M7 3v4M17 3v4M3 10h18M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M12 12.5l2.8 2.8-2.8 2.8-2.8-2.8z',
    sound: 'M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M18.5 5.5q6.4 6.5 0 13',
    mute: 'M3 9h4l5-4v14l-5-4H3z M16 10l5 5M21 10l-5 5',
    help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14M12 17v.15',
    left: 'M14.75 5.5 8.25 12l6.5 6.5',
    right: 'M9.25 5.5 15.75 12l-6.5 6.5',
    hint: 'M10 3Q9.2 11 2 12q7.2 1 8 9 .8-8 8-9-7.2-1-8-9ZM19 2v6m-3-3h6',
    undo: 'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3',
    redo: 'M16 5l5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',
    reset: 'M4 5v5h5M4.3 10a8 8 0 1 1 .5 6',
    close: 'M5 5l14 14M5 19 19 5',
    check: 'M4.5 12.5 10 18l10-12',
    save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    next: 'M4 12h16m-7-7 7 7-7 7',
    medal: 'M12 2 22 12 12 22 2 12ZM12 8l4 4-4 4-4-4Z'
  };
  const icon = key => svg('0 0 24 24', stroke(icons[key], 'currentColor', 1.8));
  const logo = () => svg('0 0 48 48',
    diamond(24, 24, 23, gold) + diamond(24, 24, 17, ink) +
    diamond(24, 24, 11, gold) + diamond(24, 24, 5, ink) +
    stroke('M12 14l22 22M14 34l22-22', ink, 2) +
    stroke('M10 14l10 10M24 28l10 10M14 38l10-10M28 24l10-10', gold, 2));

  function scene(chapter, prefix = 'vista') {
    const [sky, sun, high, low, lake, bank] = palettes[chapter];
    const rim = 'M1 130V88A158 86 0 0 1 317 88V130Z';
    let body = `<defs><clipPath id="${prefix}Arch">${path(rim, sky)}</clipPath></defs>`;
    body += `<g clip-path="url(#${prefix}Arch)">` + rect(0, 0, 318, 132, sky);
    for (let i = 0; i < 80; ++i) {
      body += diamond(i*97%313, i*17%90, 0.6+i%3*0.38, i%4 ? high : gold);
    }
    const sx = [176, 134, 200, 154][chapter];
    body += dot(sx, 57, 34, sun);
    if (chapter === 3) body += dot(sx-13, 49, 29, sky);
    for (let i = 0; i < 12; ++i) {
      body += stroke(`M${sx-36} ${63+i*2.7}h72`, sky, 0.45+i/9, 'opacity=".55"');
    }
    body += path('M0 104L55 52 79 66 127 32 169 73 188 63 221 42 318 100V130H0Z', high);
    body += path('M79 66L127 32 151 55 130 44 120 50 121 44Z M204 53L221 42 261 66 228 52 219 54 220 49Z', ivory, 'opacity=".78"');
    body += path('M0 82L47 63 85 95 120 69 143 77 176 91 233 62 271 80 318 55V130H0Z', low);
    body += path('M0 89Q50 68 98 99T214 95T318 83V130H0Z', bank);
    body += path('M0 91Q78 96 114 106T245 94L318 95V130H0Z', lake);
    for (let i = 0; i < 30; ++i) {
      body += stroke(`M${45+i*53%212} ${98+i*17%30}h${7+i%18}`, ivory, 0.9, 'opacity=".48"');
    }
    body += path('M0 84Q53 97 89 112T213 115T318 77V131H0Z', ink);
    for (let i = 0; i < 43; ++i) {
      const x = i * 7.6, y = 81 + 42*Math.sin(Math.PI*x/318);
      const h = Math.max(0, (35+16*Math.sin(i)) * (1 - 0.95*Math.sin(Math.PI*x/318)));
      if (h < 5) continue;
      body += `<g transform="translate(${x} ${y+10}) scale(${(h+11)/42})">`;
      body += path('M0-42L-5-24H-3L-9-11H-6L-11 0H11L6-11H9L3-24H5Z', ink) + '</g>';
    }
    body += '</g>' + stroke('M0 130H318', gold, 1.2) + diamond(159, 130, 4, gold);
    return svg('0 0 318 135', body);
  }

  function definitions(prefix) {
    return '<defs>' +
      gradient(prefix + 'rod', true, [
        [0, '#7b4739'], [12, '#edbc84'], [30, '#d69962'], [68, '#b46b47'],
        [90, '#88513a'], [100, '#55392d']
      ]) + gradient(prefix + 'shade', true, [
        [0, '#2a1917', 0.24], [8, '#fff3d4', 0.3], [36, ivory, 0.02],
        [76, '#402720', 0.025], [92, '#3a241c', 0.13], [100, '#482421', 0.38]
      ]) + gradient(prefix + 'warp', false, [
        [0, '#172e34'], [4, '#466569'], [11, '#33545b'], [24, '#28474e'],
        [55, '#325359'], [87, '#29484d'], [95, '#3c5a60'], [100, '#192f35']
      ]) +
      `<pattern id="${prefix}grain" width="5" height="6" patternUnits="userSpaceOnUse">` +
      stroke('M0 1H5M0 4H5', ivory, 0.75, 'opacity=".38"') +
      stroke('M0 2.5H5M0 5.5H5', '#753724', 0.6, 'opacity=".26"') +
      stroke('M1 1v2m2 1v2', ivory, 0.8, 'opacity=".25"') + '</pattern>' +
      `<pattern id="${prefix}stripe" width="5" height="8" patternUnits="userSpaceOnUse">` +
      stroke('M1 0v8M4 0v8', '#94b9b1', 1, 'opacity=".21"') +
      stroke('M2 0v8', '#193034', 0.8, 'opacity=".29"') + '</pattern></defs>';
  }

  function beam(y, width, prefix) {
    let b = rect(-13, y-7, width+26, 19, '#051619', 9, 'opacity=".5"');
    b += rect(-15, y-9, width+30, 18, `url(#${prefix}rod)`, 9);
    for (const x of [0, width]) {
      b += rect(x-5, y-10, 10, 20, '#714e37', 2);
      b += rect(x-3, y-10, 6, 20, '#cea76a', 1);
      b += dot(x, y, 4.5, '#855333') + dot(x, y-0.7, 3.5, gold);
    }
    return b;
  }

  function warp(x, top, height, prefix) {
    return rect(x-39, top, 78, height, `url(#${prefix}warp)`) +
      rect(x-37, top, 74, height, `url(#${prefix}stripe)`) +
      stroke(`M${x-32} ${top}v${height} M${x+32} ${top}v${height}`, '#82a099', 1.5, 'opacity=".5"');
  }

  function weave(rows, pins, prefix = 'loom') {
    const width = rows[0].length*100, height = rows.length*100;
    let body = definitions(prefix);
    for (let x = 50; x < width; x += 100) body += warp(x, -24, height+48, prefix);
    rows.forEach((row, r) => {
      const y = r*100+50, color = thread[r];
      body += `<g data-band="${r}">`;
      body += rect(-3, y-34, width+6, 79, '#041416', 4, 'opacity=".46"') +
        rect(-3, y-38, width+6, 76, color, 5) +
        rect(-3, y-38, width+6, 76, `url(#${prefix}grain)`, 5) +
        rect(-3, y-38, width+6, 76, `url(#${prefix}shade)`, 5);
      body += stroke(`M0 ${y-29}h${width}M0 ${y+29}h${width}`, ivory, 1.65,
        'stroke-dasharray="4.3 4.03" opacity=".8"');
      for (let c = 0; c < row.length; ++c) {
        const x = c*100+50;
        if (row[c] === '1') {
          body += diamond(x, y+1.5, 20, '#754737') + diamond(x, y, 20, '#fff2d6') +
            diamond(x, y, 13, color) + diamond(x, y, 6.5, '#fff2d6');
        }
      }
      body += '</g>';
      for (let c = 0; c < row.length; ++c) {
        if (row[c] !== '0') continue;
        const x = c*100+50;
        body += rect(x-43, y-38, 86, 76, '#071d22', 4, 'opacity=".32"');
        body += warp(x, y-47, 94, prefix);
      }
    });
    for (const [r, c] of pins) {
      const x = c*100+50, y = r*100+50;
      body += dot(x, y, 28, 'none', 'stroke="#473e29" stroke-width="8"') +
        dot(x, y, 28, 'none', 'stroke="#ffdb82" stroke-width="5"') +
        dot(x, y, 32, 'none', 'stroke="#ffebb0" stroke-width="1.6"');
      for (const sign of [-1, 1]) body += dot(x+28*sign, y, 5, '#fff1be');
    }
    body += beam(-24, width, prefix) + beam(height+24, width, prefix);
    return svg(`0 -42 ${width} ${height+84}`, body);
  }

  // The download is a piece of art, not a save file: no script or remote font.
  function postcard({ rows, title, caption, chapter }) {
    const boardWidth = 598;
    const boardHeight = boardWidth * (rows.length*100+84) / (rows[0].length*100);
    const art = scene(chapter, 'cardScene').replace('<svg ', '<svg x="215" y="45" width="330" height="140" ');
    const textile = weave(rows, [], 'cardLoom')
      .replace('<svg ', `<svg x="81" y="318" width="${boardWidth}" height="${boardHeight}" overflow="visible" `);
    const words = (y, label, size, color) =>
      `<text x="380" y="${y}" fill="${color}" text-anchor="middle" font-family="Georgia, serif" font-size="${size}">${escape(label)}</text>`;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="1020" viewBox="0 0 760 1020">' +
      rect(0, 0, 760, 1020, ink) + rect(22, 22, 716, 976, 'none', 6, 'stroke="#ecc786"') +
      art + words(247, title, 48, ivory) + words(287, caption, 22, gold) + textile +
      diamond(380, 929, 9, gold) + words(974, 'LoomLogic', 28, ivory) + '</svg>\n';
  }

  return { logo, icon, thread, scene, weave, postcard };
});
