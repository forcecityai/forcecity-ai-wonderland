# 官网网页版发布（https://forcecity.cn/demo/ai-wonderland/）

- 公开访问，裸域与 www 域均可进入。
- ECS：`i-2ze5upbvm2j1lqpgdh1m`（cn-beijing，官网），通过已授权的 `workbench` CLI 操作。
- 生效 Nginx：`/www/server/nginx/sbin/nginx -c /www/server/nginx/conf/nginx.conf`。
- Nginx 扩展：`/www/server/panel/vhost/nginx/extension/www.forcecity.cn/ai-wonderland.conf`，同时被裸域与 www 域配置 include。
- 静态发行：`/opt/forcecity-demos/ai-wonderland/releases/<release>/`，`current` 软链原子切换；旧版保留用于回退。

网页版用 `python build_web.py` 生成 `dist-web/`：大厅只保留元数据和外部封面，8 个体验作为独立静态 HTML 按需加载；`src/portal.js` 的 `experiences/<file>` 回退路径负责载入。构建后对 HTML 生成 `.gz` 预压缩文件，由 Nginx `gzip_static` 直接提供。摄像头、麦克风和全屏通过 `Permissions-Policy` 作用于本路径，MediaPipe 模型仍走公开 CDN。离线单文件版 `index.html` 与 `build.py` 不受影响。

## 发布与验收

1. 在目标提交执行 `python build.py`、`python tests/verify.py`、`python build_web.py`，并对 `dist-web/index.html` 与 `dist-web/experiences/*.html` 生成 `.gz`（`gzip -9 -k`）。在本机通过 HTTP 启动 `dist-web/`，用真实 Chrome 验收大厅 8 张卡片、逐个进入场景与返回、hash 直达、390px 布局及首屏资源体积。
2. 打包 `dist-web/` 为发行压缩包并记录 SHA256；把 `deploy/ai-wonderland.conf` 与 `deploy/activate.py` 上传到 `/opt/forcecity-demos/staging/<release>/`，把发行包解压到 `/opt/forcecity-demos/ai-wonderland/releases/<release>/`，核对文件权限与校验和。
3. 以 root 运行 `python3 /opt/forcecity-demos/staging/<release>/activate.py <release>`。脚本备份旧配置与旧 `current` 指向到 `/var/backups/forcecity-demos/<时间>-ai-wonderland/`，写入 `rollback.sh`，原子切换 `current`、安装或更新 Nginx 扩展，`nginx -t` 通过后 reload，并检查两个域名的入口、场景、封面与 308 尾斜杠，同时确认官网首页内容哈希未变化。
4. 线上用真实浏览器完整进入 8 个场景，检查响应头 `Content-Encoding: gzip`、`Permissions-Policy`、缓存头与 `X-Robots-Tag`；确认 `/demo/manufacturing/` 仍为 401、`/agent/customerservice/` 与其他既有页面正常。
5. 若失败，执行本次备份目录的 `rollback.sh` 恢复 Nginx 扩展与旧 `current`（首次发布则移除配置和软链），随后 `nginx -t` 并 reload。

## 回退与注意

- `current` 只切代码发行，不覆盖任何外部 CDN 资源；旧版目录保留。
- 发布产物不包含 `source-*.zip`、`ForceCity_*.zip` 或仅用于本地运行的 `serve.py`。
- 首次发布前 `https://forcecity.cn/demo/ai-wonderland` 会命中主站 SPA 回退页；扩展安装成功后应返回 308，再跳转到尾斜杠页面。
