'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');
const withSite = require('./with-site.cjs');

function read(dir, file) {
  return parseDocument(fs.readFileSync(path.join(dir, 'public', file), 'utf8')).children;
}
function urls(doc, cls) {
  return DomUtils.findAll(el => el.attribs.class === cls, doc)
    .flatMap(el => el.name === 'a' ? [el] : DomUtils.findAll(child => child.name === 'a', el.children))
    .map(el => el.attribs.href);
}

const root = path.join(__dirname, '..');
const home = read(root, 'index.html');
const recent = urls(home, 'recent-list');

// Build through the same CLI as production. No private Hexo APIs or changes to the published files.
withSite((stage, run) => {
  const latest = read(root, path.join(decodeURIComponent(recent[0]), 'index.html'));
  const date = DomUtils.findOne(el => el.name === 'time' && el.attribs.datetime, latest).attribs.datetime;
  const nextDate = new Date(Math.max(Date.now(), Date.parse(date) + 86400000)).toISOString();
  const slug = '预览-' + Date.now();
  const example = '用 `<img>` 加载图片 & 说明';
  fs.writeFileSync(path.join(stage, 'source', '_posts', slug + '.md'),
    ['---', 'title: Local test', 'date: ' + nextDate, '---', example, '', '第二段', ''].join('\n'), { flag: 'wx' });
  run('run', 'build', '--', '--bail', '--silent');
  const feed = parseDocument(fs.readFileSync(path.join(stage, 'public', 'atom.xml'), 'utf8'), { xmlMode: true });
  const summary = DomUtils.findOne(el => el.name === 'summary', feed.children);
  assert.equal(DomUtils.textContent(summary).trim(), '用 <img> 加载图片 & 说明');
  const next = read(stage, 'index.html');
  const index = urls(read(stage, 'posts/index.html'), 'post-index-row');
  assert(decodeURIComponent(index[0]).endsWith('/' + slug + '/'), 'Unclassified article missing from index');
  assert.equal(index.filter(url => url === index[0]).length, 1);
  assert.deepEqual(urls(next, 'recent-list'), [index[0], ...recent.slice(0, 4)]);
  assert.deepEqual(urls(next, 'featured-list'), urls(home, 'featured-list'));
  console.log('New post appears once, updates recent posts and preserves featured posts.');
});
