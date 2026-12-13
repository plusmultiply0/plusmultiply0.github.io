'use strict';

// Hexo invalidates locals on every build, including a rebuild under hexo server.
hexo.locals.set('series', () => {
  const data = hexo.locals.get('data').series;
  const posts = hexo.locals.get('posts').sort('-date').toArray();
  const bySlug = new Map(posts.map(post => [post.slug, post]));
  const find = slug => {
    const post = bySlug.get(slug);
    if (slug && !post) hexo.log.warn('series.yml: unknown published post "%s"', slug);
    return post;
  };

  const timeline = data.years.slice().sort((a, b) => a.year - b.year).map(row => ({
    ...row, diary: find(row.diary), reading: find(row.reading)
  }));
  const years = timeline.filter(row => row.diary);
  const reading = timeline.filter(row => row.reading);
  const topics = Object.entries(data.topics).map(([id, topic]) => ({
    id, label: topic.label, posts: topic.posts.map(find).filter(Boolean)
  }));
  topics.push(
    { id: 'reading', label: '读书', posts: reading.map(row => row.reading) },
    { id: 'years', label: '年记', posts: years.map(row => row.diary) }
  );

  // Index the full collection first so an unclassified post is still listed once.
  const memberships = new Map(posts.map(post => [post.slug, []]));
  for (const topic of topics) {
    for (const post of topic.posts) memberships.get(post.slug).push(topic);
  }
  const archive = new Map();
  for (const post of posts) {
    const year = post.date.year();
    if (!archive.has(year)) archive.set(year, []);
    archive.get(year).push({ post, topics: memberships.get(post.slug) });
  }

  function navigation(slug) {
    const links = [];
    const add = (label, post) => {
      if (post && post.slug !== slug && !links.some(item => item.post.slug === post.slug)) {
        links.push({ label, post });
      }
    };
    const diaryIndex = years.findIndex(row => row.diary.slug === slug);
    const bookIndex = reading.findIndex(row => row.reading.slug === slug);
    const indexes = [];
    if (diaryIndex >= 0) {
      indexes.push({ label: '全部年记', path: '/years/' });
      if (diaryIndex > 0) add('上一篇年记', years[diaryIndex - 1].diary);
      if (years[diaryIndex + 1]) add('下一篇年记', years[diaryIndex + 1].diary);
      add('同年书单', years[diaryIndex].reading);
    }
    if (bookIndex >= 0) {
      indexes.push({ label: '读书专题', path: '/reading/' });
      if (bookIndex > 0) add('上年书单', reading[bookIndex - 1].reading);
      if (reading[bookIndex + 1]) add('下年书单', reading[bookIndex + 1].reading);
      add('同年年记', reading[bookIndex].diary);
    }
    if (!indexes.length) {
      const topic = memberships.get(slug)[0];
      add('延伸阅读', find(data.related && data.related[slug]));
      indexes.push(topic
        ? { label: '更多' + topic.label + '文章', path: '/posts/#' + topic.id }
        : { label: '全部文章', path: '/posts/' });
    }
    return { links, indexes };
  }

  return { archive, topics, years, reading, navigation };
});
