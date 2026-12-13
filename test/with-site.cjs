'use strict';

// public/ contains tracked files. Use a fresh child directory so Node can
// resolve the parent's locked dependencies without copying node_modules.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = fs.realpathSync(path.join(__dirname, '..'));
module.exports = function withSite(check) {
  const stage = fs.mkdtempSync(path.join(root, '.hexo-check-'));
  const run = (...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: stage, stdio: 'inherit', env: { ...process.env, TZ: 'Asia/Shanghai' }
  });
  try {
    for (const name of ['package.json', '_config.yml', 'scripts', 'source', 'themes', 'test']) {
      fs.cpSync(path.join(root, name), path.join(stage, name), { recursive: true });
    }
    check(stage, run);
  } finally {
    if (path.dirname(fs.realpathSync(stage)) === root && path.basename(stage).startsWith('.hexo-check-')) {
      fs.rmSync(stage, { recursive: true, maxRetries: 3 });
    }
  }
};
