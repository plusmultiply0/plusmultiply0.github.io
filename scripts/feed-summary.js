// Atom summaries default to plain text. Truncating rendered HTML leaves half a tag.
const { parseDocument, DomUtils } = require('htmlparser2');

hexo.extend.filter.register('after_post_render', function (post) {
  if (post.layout !== 'post' || post.description || post.intro) return post;
  const doc = parseDocument(post.excerpt || post.content);
  const first = DomUtils.findOne(el => el.name === 'p' && DomUtils.textContent(el).trim(), doc.children);
  const text = DomUtils.textContent(first || doc).replace(/\s+/g, ' ').trim();
  const chars = Array.from(text || post.title || '');
  const limit = this.config.feed.content_limit;
  post.intro = chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : chars.join('');
  return post;
}, 20);
