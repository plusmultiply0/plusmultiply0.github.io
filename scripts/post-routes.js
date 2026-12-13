'use strict';

// Different build time zones have put the same post at both of these URLs.
hexo.extend.generator.register('hello-world-alias', function (locals) {
  const post = locals.posts.findOne({ slug: 'hello-world' });
  if (!post) return;

  const paths = ['2020/05/27/hello-world/', '2020/05/28/hello-world/'];
  const current = post.path.replace(/index\.html$/, '');
  if (!paths.includes(current)) return;

  const target = this.config.root + current;
  return {
    path: paths.find(path => path !== current) + 'index.html',
    data: `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hello World</title>
<link rel="canonical" href="${post.permalink}">
<meta http-equiv="refresh" content="0; url=${target}">
</head>
<body><a href="${target}">阅读原文《Hello World》</a></body>
</html>`
  };
});

// The older Markdown renderer slugified the escaped ampersand in this title.
hexo.extend.filter.register('after_post_render', function (post) {
  if (post.slug === 'transaltion-Introduction-to-Blitz-js') {
    post.content = post.content.replace('<h4 id="安装-基础用法">',
      '<span id="安装-amp-基础用法"></span><h4 id="安装-基础用法">');
  }
  return post;
});

// The asset generator also visits posts omitted from the public build.
// Use the same selection as the post generator so --draft still works locally.
hexo.extend.filter.register('after_generate', function () {
  const included = new Set(this.locals.get('posts').toArray().map(post => post._id));
  this.model('PostAsset').forEach(asset => {
    if (!included.has(asset.post) && asset.path) {
      this.route.remove(asset.path);
    }
  });
});
