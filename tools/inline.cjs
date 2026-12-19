#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');

function inline() {
  const sources = ['loom.js', 'journal.js', 'art.js', 'app.js'];
  let html = read('index.html');
  html = html.replace('<head>', () => '<!--\n' + read('LICENSE') + '-->\n<head>');
  html = html.replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
  for (const file of sources) {
    const tag = '<script defer src="' + file + '"></script>';
    if (!html.includes(tag)) throw new Error('Missing source: ' + file);
    html = html.replace('  ' + tag + '\n', '');
  }
  const scripts = sources.map(file => {
    const code = read(file).replace(/<\/script/gi, '<\\/script');
    return '<script>\n' + code + '</script>';
  }).join('\n');
  html = html.replace('</body>', () => scripts + '\n</body>');
  if (/<script[^>]+src=|<link rel="stylesheet"/.test(html)) throw new Error('Unbundled input');
  return html;
}

function build(output) {
  const file = path.resolve(output || path.join(root, 'dist', 'loomlogic.html'));
  if (!/\.html?$/i.test(file) || path.relative(root, file).toLowerCase() === 'index.html') {
    throw new Error('Choose a separate .html output file');
  }
  if (fs.existsSync(file)) {
    const source = fs.statSync(path.join(root, 'index.html'));
    const target = fs.statSync(file);
    if (source.dev === target.dev && source.ino === target.ino) throw new Error('Refusing to overwrite the input');
  }
  const body = inline();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body, 'utf8');
  return file;
}

if (require.main === module) console.log(build(process.argv[2]));
module.exports = { inline, build };
