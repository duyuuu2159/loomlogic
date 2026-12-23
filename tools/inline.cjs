#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const usage = '用法：node tools/inline.cjs [--help | 输出文件.html]（可省略输出文件；默认 dist/loomlogic.html）';

function inline() {
  const sources = ['loom.js', 'journal.js', 'art.js', 'app.js'];
  let html = read('index.html');
  html = html.replace('<head>', () => '<!--\n' + read('LICENSE') + '-->\n<head>');
  html = html.replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>');
  for (const file of sources) {
    const tag = '<script defer src="' + file + '"></script>';
    if (!html.includes(tag)) throw new Error('模板缺少脚本资源：' + file);
    html = html.replace('  ' + tag + '\n', '');
  }
  const scripts = sources.map(file => {
    const code = read(file).replace(/<\/script/gi, '<\\/script');
    return '<script>\n' + code + '</script>';
  }).join('\n');
  html = html.replace('</body>', () => scripts + '\n</body>');
  if (/<script[^>]+src=|<link rel="stylesheet"/.test(html)) {
    throw new Error('生成页面仍引用未内联的资源。');
  }
  return html;
}

function build(output) {
  const file = path.resolve(output || path.join(root, 'dist', 'loomlogic.html'));
  if (!/\.html?$/i.test(file) || path.relative(root, file).toLowerCase() === 'index.html') {
    throw new Error('请选择与源码分离的 .html 输出文件。');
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

function main(args = process.argv.slice(2)) {
  if (args.length === 1 && ['-h', '--help'].includes(args[0])) {
    console.log(usage);
    return 0;
  }
  if (args.length > 1) throw new Error('只接受一个输出路径；请删除多余参数。');
  if (args.length === 1 && !args[0]) throw new Error('输出路径不能为空。');
  console.log(build(args[0]));
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main();
  } catch (error) {
    console.error('loomlogic：' + error.message);
    console.error(usage);
    process.exitCode = 2;
  }
}
module.exports = { inline, build, main };
