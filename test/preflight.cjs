'use strict';

const withSite = require('./with-site.cjs');

withSite((stage, run) => {
  run('run', 'clean');
  run('run', 'build', '--', '--bail');
  run('test');
});
