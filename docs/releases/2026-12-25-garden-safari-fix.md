# 2026-12-25 情绪花园 Safari 花种菜单修复

- 问题：Safari 中进入「AI 情绪花园」后，左侧花种菜单按钮竖向间距被明显拉大；Chrome 正常。
- 原因：`#kinds` 为固定定位的 CSS Grid。Safari 将自动行拉伸填满容器高度，`align-items:center` 让按钮在各自行内居中，形成大间距；v2.0.1 的 `height:max-content` 在 Safari 中未阻止该拉伸。
- 修复：`#kinds` 改为 `height:auto; align-content:start; grid-auto-rows:max-content`，强制网格行按内容高度排列，不再随容器高度拉伸；同时保留 `bottom:auto`，继续避免短屏被上下约束拉伸。
- 调整：单文件 `index.html` 与网页版 `dist-web/` 同步重建；新增离线包 `ForceCity_8_202.zip`（README 更新为 2.0.2），移除旧 `ForceCity_8_201.zip`；`tests/web.cjs` 增加花种菜单高度与行距断言。

## 验证

- 本机：`python tests/verify.py`、`node tests/media.cjs`、`node tests/web.cjs` 通过；Chrome 与 Playwright WebKit 在 1440/1324/784/712/390 宽度下花种菜单布局一致，按钮行距约 40px。
- 回归机制：在浏览器中人为把 `#kinds` 高度强制为 700px，修复后行距仍为 44px（修复前会被拉伸到约 115px）。
- 线上：发布 `20261225-147372d`，`garden.html` 响应为 gzip 679,161 字节并包含新样式；生产环境 8 个场景进入/返回全部通过，无页面错误；首页 SHA256 未变化。
- 实际 Safari：在官网页面验证修复后花种菜单行距正常。

## 发布记录

- 发行 ID：`20261225-147372d`，来源 `forcecityai/forcecity-ai-wonderland@147372dd875d417d63f359d9435daba96da374df`。
- 发行包 SHA256：`e458827d26e14fb6f2563e1cc09774481a5ebad4a593dbca7e345572f0ebba98`。
- `current` 指向 `/opt/forcecity-demos/ai-wonderland/releases/20261225-147372d`。
- 回退备份：`/var/backups/forcecity-demos/20261225T084413Z-ai-wonderland/`（执行其中 `rollback.sh` 恢复上一版）。
