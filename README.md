# plusmultiply0 的博客

使用 Hexo 8.1.2 和 Chic 主题。文章放在 `source/_posts/`，首页选文和年度专题分别在 `source/_data/home.yml`、`source/_data/series.yml` 维护。按文件名填写 slug，并保留原有大小写。

## 本地发布前检查

使用 Node.js 24，在项目根目录运行以下命令。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run audit
npm run preflight
```

仓库还跟踪了一部分旧版 `public/` 文件。在工作树里使用 `preflight`，它会在临时子目录中按上海时区执行清理、构建和测试，结束后移除本次临时目录，保留原 `public/` 和 `db.json`。测试不会推送代码。

需要打开网页时，在独立的源码副本里执行以下命令。这里的 `clean` 会清除该副本的 `public/` 和 `db.json`。

```sh
npm run clean
npm run build -- --bail
npm test
npm run server -- --static --ip 127.0.0.1 --port 4000
```

在浏览器打开 [本地博客](http://127.0.0.1:4000/)。检查首页、文章、读书、年记、关于，切换深浅色，尝试按 Tab 和 Enter 访问导航及筛选。用窄屏和 200% 缩放抽查 RSSHub 的图片与代码、2023 年书单、2021 年记。关闭脚本后可直接浏览全部文章、展开目录并打开 Atom 订阅。

## 自动校验

- `test/verify.cjs` 对照 Markdown 源稿和专题数据核对实际生成的文件，包括站内链接与锚点、标题、首页、归档分页、分类标签、专题、附件及 Atom。外站图片只保留原链接。
- `test/permalinks.json` 收录改版前的 24 个原文地址，作为最低保障。新增文章允许自动加入。特例是 Hello World 的两条历史地址，其中一条应以静态跳转和普通链接指向另一条。
- `test/new-post.cjs` 在独立副本里新建一篇没有筛选分组的 Markdown 文章并重新构建，检查文章列表、最近五篇和固定精选。测试文章不会写入源稿或发布目录。

## 安全维护

- 使用 Node.js 24 和提交的 `package-lock.json`。运行 `npm run audit` 会把锁文件中的包名和版本提交给 npm 官方漏洞库进行检查，涵盖构建和测试依赖。GitHub Actions 会在 `hexo` 分支推送后并行运行只读审计，结果与部署任务分开显示。
- `hexo-renderer-stylus` 间接依赖旧版 `glob`。在 `package.json` 的 `overrides` 中仅对 Stylus 指定 [修复过的 glob 版本](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g)。上游升级后，先用 `npm ls stylus glob` 核对依赖树，再尝试去掉这项覆盖并重跑审计和预检。
- 本地预览默认只监听 `127.0.0.1`。升级前若有旧版 Hexo 生成的缓存，可直接用 `npm run preflight` 在全新目录验证。
- Atom 优先采用文章中设置的 `description` 或 `intro`。未提供时，取首个非空段落作为纯文本摘要，最多 140 个字符。

## 发布与回滚

[Pages 工作流](.github/workflows/pages.yml) 只在推送到 `hexo` 分支时触发。页面任务的测试通过后，工作流先用 [upload-artifact](https://github.com/actions/upload-artifact) 保存与源码提交对应的静态文件 30 天，再用 [actions-gh-pages](https://github.com/peaceiris/actions-gh-pages) 发布到 `gh-pages`。页面构建或测试失败时，部署步骤会跳过。

发布前记下 `hexo` 与 `gh-pages` 两个提交号，并另存上一版可用的静态产物。发布后复查双日期入口、订阅、归档和专题。出现问题时，先暂停后续发布，在独立分支还原引入问题的源码变更，运行检查后再走正常发布流程。紧急情况下，可用上一版已验收的静态产物恢复发布分支，再同步修正源码。不要直接发布工作树里的旧缓存、含草稿的历史快照、源码包或本地测试报告。
