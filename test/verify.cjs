'use strict';

// Check the actual files that will be published, not Hexo's in-memory routes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDocument, DomUtils } = require('htmlparser2');
const yaml = require('yaml');
const sax = require('sax');
const legacy = require('./permalinks.json');

const root = path.join(__dirname, '..');
const output = path.join(root, 'public');
const origin = 'https://plusmultiply0.github.io';
const source = path.join(root, 'source');
const dataFile = name => yaml.parse(fs.readFileSync(path.join(source, '_data', name + '.yml'), 'utf8'));

// Read the source independently of Hexo's cache and generated routes.
function articles(dir) {
  if (!fs.existsSync(path.join(source, dir))) return [];
  return fs.readdirSync(path.join(source, dir)).filter(file => file.endsWith('.md')).map(file => {
    const raw = fs.readFileSync(path.join(source, dir, file), 'utf8');
    const header = raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    const meta = header ? yaml.parse(header[1]) : {};
    const name = path.basename(file, '.md');
    return { ...meta, slug: name };
  });
}
const drafts = articles('_drafts');
const posts = [];
for (const post of articles('_posts')) {
  if (post.published === false) drafts.push(post);
  else posts.push(post);
}
const files = new Set(fs.readdirSync(output, { recursive: true })
  .filter(name => fs.statSync(path.join(output, name)).isFile())
  .map(name => '/' + name.replaceAll('\\', '/')));
const read = name => fs.readFileSync(path.join(output, name), 'utf8');
const all = (nodes, match) => DomUtils.findAll(match, nodes);
const named = (nodes, tag) => all(nodes, el => el.name === tag);
const matchClass = (nodes, cls) => all(nodes, el => (el.attribs.class || '').split(/\s+/).includes(cls));
const text = el => DomUtils.textContent(el).trim();
const href = el => el.attribs.href;
const pathname = url => decodeURIComponent(url.pathname);
const localPath = ref => pathname(new URL(ref, origin));
const slugOf = ref => localPath(ref).split('/').at(-2);
const pages = new Map();
const ids = new Map();
for (const file of files) {
  if (!file.endsWith('/index.html')) continue;
  const route = file.slice(0, -'index.html'.length);
  const doc = parseDocument(read(file)).children;
  pages.set(route, doc);
  ids.set(route, new Set(all(doc, el => el.attribs.id).map(el => el.attribs.id)));
}
function page(route) {
  route = localPath(route);
  assert(pages.has(route), 'Missing page ' + route);
  return pages.get(route);
}
function links(route, cls) {
  return matchClass(page(route), cls).flatMap(el => el.name === 'a' ? [href(el)] : named(el.children, 'a').map(href));
}
function checkTarget(from, raw) {
  const url = new URL(raw, origin + from);
  if (url.origin !== origin) return;
  const target = pathname(url);
  const route = target.replace(/\/index\.html$/, '/').replace(/\/?$/, '/');
  assert(files.has(target) || pages.has(route), from + ' links to missing file ' + raw);
  if (url.hash && pages.has(route)) {
    assert(ids.get(route).has(decodeURIComponent(url.hash.slice(1))), from + ' links to missing anchor ' + raw);
  }
}
for (const [route, doc] of pages) {
  for (const el of all(doc, node => node.attribs.href != null || node.attribs.src != null)) {
    for (const raw of [el.attribs.href, el.attribs.src]) {
      if (raw != null) checkTarget(route, raw);
    }
  }
}
const css = read('/css/style.css');
assert(css.includes('.post-index-row') && css.includes('.post-content figure.highlight .gutter'),
  'Stylus did not compile the article list or code styles');
assert(!css.includes('$hight-gutter'), 'Unresolved gutter color');
for (const [, raw] of css.matchAll(/url\(\s*['"]?([^'")\s]+)/g)) {
  checkTarget('/css/style.css', raw);
}

// Existing case-sensitive paths are a minimum, not a limit on future articles.
const twins = ['/2020/05/27/hello-world/', '/2020/05/28/hello-world/'];
const articlePaths = [...pages.keys()].filter(route => matchClass(page(route), 'post-article').length);
const originals = twins.filter(route => articlePaths.includes(route));
assert.equal(originals.length, 1, 'Expected one canonical Hello World');
const alias = twins.find(route => route !== originals[0]);
const redirect = named(page(alias), 'meta').find(el => el.attribs['http-equiv'] === 'refresh');
const canonical = named(page(alias), 'link').find(el => el.attribs.rel === 'canonical');
assert.equal(redirect?.attribs.content, '0; url=' + originals[0]);
assert.equal(canonical && href(canonical), origin + originals[0]);
assert.deepEqual(named(page(alias), 'a').map(href), originals);
for (const route of legacy) {
  assert(route === alias || articlePaths.includes(route), 'Lost original article ' + route);
}
const index = links('/posts/', 'post-index-row');
const nav = ['/', '/posts/', '/reading/', '/years/', '/about/'];
for (const route of nav) {
  const mainNav = named(page(route), 'nav').find(el => el.attribs['aria-label'] === '主导航');
  assert.deepEqual(named(mainNav.children, 'a').map(href), nav, 'Navigation at ' + route);
  assert(links(route, 'site-footer').includes('/atom.xml'), 'Missing subscription at ' + route);
}
checkTarget('/2020/10/25/transaltion-Introduction-to-Blitz-js/', '#安装-amp-基础用法');
const bySlug = new Map(posts.map(post => [post.slug, post]));
assert.equal(index.length, posts.length, 'Article count differs from published source count');
assert.equal(new Set(index).size, posts.length, 'Duplicate article in /posts/');
assert.deepEqual(index.map(localPath).sort(), articlePaths.sort());
const taxonomies = new Map();
const dates = [];
for (const route of index) {
  const slug = slugOf(route);
  const post = bySlug.get(slug);
  assert(post, 'Unknown post ' + route);
  dates.push(Date.parse(post.date));
  assert.equal(text(matchClass(page(route), 'post-title')[0]), post.title, route);
  const content = matchClass(page(route), 'post-content')[0];
  assert(content && (text(content) || named(content.children, 'img').length), 'Empty post ' + route);
  for (const [kind, cls] of [['Tag', 'post-tags'], ['Category', 'post-category']]) {
    const terms = kind === 'Tag' ? (post.tags ?? post.tag) : (post.categories ?? post.category);
    const expected = [...new Set([terms].flat(Infinity).filter(Boolean).map(String))];
    const actual = matchClass(page(route), cls).flatMap(el => named(el.children, 'a'))
      .map(el => text(el).replace(/^# /, ''));
    assert.deepEqual(actual.sort(), expected.sort(), 'Incorrect ' + kind + ' at ' + route);
  }
  const guide = links(route, 'series-nav');
  assert(guide.length && !guide.includes(route) && new Set(guide).size === guide.length, 'Invalid guide at ' + route);
  for (const target of [...links(route, 'post-tags'), ...links(route, 'post-category')]) {
    if (!taxonomies.has(target)) taxonomies.set(target, []);
    taxonomies.get(target).push(route);
  }
}
assert.deepEqual(dates, [...dates].sort((a, b) => b - a), 'Posts must be newest first');
assert.deepEqual(links('/', 'recent-list'), index.slice(0, 5));
const home = dataFile('home');
assert.deepEqual(links('/', 'featured-list').map(slugOf), home.featured.map(item => item.slug));
const series = dataFile('series');
const years = series.years.slice().sort((a, b) => a.year - b.year);
for (const [field, route, cls] of [['diary', '/years/', 'year-entry'], ['reading', '/reading/', 'reading-entry']]) {
  const expected = years.map(row => row[field]).filter(Boolean);
  assert.deepEqual(links(route, cls).map(slugOf), expected, 'Incomplete series at ' + route);
}
function archive(base) {
  const result = links(base, 'archive-item-link');
  for (let n = 2; pages.has(localPath(base + 'page/' + n + '/')); n++) {
    const rows = links(base + 'page/' + n + '/', 'archive-item-link');
    if (base === '/archives/') assert.deepEqual(links('/page/' + n + '/', 'archive-item-link'), rows);
    result.push(...rows);
  }
  return result;
}
assert.deepEqual(archive('/archives/'), index, 'Archive pagination differs from /posts/');
for (const [route, paths] of taxonomies) {
  assert.deepEqual(archive(route).sort(), [...paths].sort(), 'Incorrect classification ' + route);
}
for (const card of matchClass(page('/category/'), 'card-item')) {
  const route = href(named(card.children, 'a')[0]);
  const previews = matchClass(card.children, 'archive-item-link').map(href);
  assert.deepEqual(previews, taxonomies.get(route).slice(0, 5), 'Wrong recent articles for ' + route);
}
for (const group of ['tag', 'category']) {
  const rooted = [...taxonomies.keys()].filter(url => url.startsWith('/' + (group === 'tag' ? 'tags' : 'categories') + '/'));
  const main = named(page('/' + group + '/'), 'main')[0];
  const paths = new Set(named(main.children, 'a').map(href));
  assert(rooted.length && rooted.every(url => paths.has(url)), 'Incomplete ' + group + ' index');
}

// Draft assets may be generated in a dated folder even when the draft itself is hidden.
for (const draft of drafts) {
  for (const file of files) {
    const dated = file.match(/^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\//);
    assert(dated?.[1] !== draft.slug && !file.startsWith('/_drafts/'), 'Draft content ' + file);
  }
}
for (const post of posts) {
  const assets = path.join(source, '_posts', post.slug);
  if (!fs.existsSync(assets)) continue;
  const route = index.find(url => slugOf(url) === post.slug);
  for (const name of fs.readdirSync(assets, { recursive: true })) {
    const original = path.join(assets, name);
    if (!fs.statSync(original).isFile()) continue;
    const target = localPath(route) + name.replaceAll('\\', '/');
    assert(files.has(target), 'Missing article asset ' + target);
    assert(fs.readFileSync(original).equals(fs.readFileSync(path.join(output, target))),
      'Article asset differs from original ' + target);
  }
}

const xml = read('/atom.xml');
sax.parser(true).write(xml).close();
const feed = named(parseDocument(xml, { xmlMode: true }).children, 'feed')[0];
assert.equal(feed.attribs.xmlns, 'http://www.w3.org/2005/Atom');
assert.equal(text(named(feed.children, 'icon')[0]), origin + '/favicon.ico');
assert(files.has('/favicon.ico'));
const entries = named(feed.children, 'entry');
assert.equal(entries.length, Math.min(index.length, 20));
entries.forEach((entry, i) => {
  const summary = named(entry.children, 'summary')[0];
  assert(summary && text(summary) && !summary.children.some(node => node.type === 'tag'),
    'Expected a plain text Atom summary at ' + index[i]);
  const link = href(named(entry.children, 'link')[0]);
  assert.equal(new URL(link).origin, origin);
  assert.equal(localPath(link), localPath(index[i]));
  assert.equal(text(named(entry.children, 'id')[0]), link);
  assert.equal(text(named(entry.children, 'title')[0]), text(matchClass(page(index[i]), 'post-title')[0]));
});
console.log('Verified %d pages, %d posts, %d tag/category archives and %d Atom entries.',
  pages.size, posts.length, taxonomies.size, entries.length);
