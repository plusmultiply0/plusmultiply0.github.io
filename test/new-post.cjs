'use strict';

// Exercise a rebuild without touching source/_posts or exporting the test article.
const assert = require('node:assert/strict');
const Hexo = require('hexo');
const { parseDOM, DomUtils } = require('htmlparser2');
const site = new Hexo(require('node:path').join(__dirname, '..'), { silent: true });

async function render(route) {
  let html = '';
  for await (const chunk of site.route.get(route)) html += chunk;
  return parseDOM(html, { decodeEntities: true });
}
function urls(doc, cls) {
  return DomUtils.findAll(el => el.attribs.class === cls, doc)
    .flatMap(el => el.name === 'a' ? [el] : DomUtils.findAll(child => child.name === 'a', el.children))
    .map(el => el.attribs.href);
}
async function check() {
  await site.init();
  await site.load();
  const home = await render('index.html');
  const recent = urls(home, 'recent-list');
  const slug = '预览-' + Date.now();
  const newest = site.locals.get('posts').sort('-date').first().date.valueOf();
  await site.model('Post').insert({
    title: 'Local test', slug, source: '_posts/' + slug + '.md',
    date: new Date(Math.max(Date.now(), newest + 1000)), published: true, layout: 'post',
    content: '<p>Test</p>', _content: 'Test', raw: 'Test'
  });
  await site._generate({ cache: false });
  const next = await render('index.html');
  const index = urls(await render('posts/index.html'), 'post-index-row');
  assert(decodeURIComponent(index[0]).endsWith('/' + slug + '/'), 'Unclassified article missing from index');
  assert.equal(index.filter(url => url === index[0]).length, 1);
  assert.deepEqual(urls(next, 'recent-list'), [index[0], ...recent.slice(0, 4)]);
  assert.deepEqual(urls(next, 'featured-list'), urls(home, 'featured-list'));
  console.log('New post appears once, updates recent posts and preserves featured posts.');
}
check().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
