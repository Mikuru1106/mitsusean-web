# Cloudflare Pages 部署

本项目使用 **Cloudflare Pages + Pages Functions**。Pages 托管前端静态文件，`functions/` 提供同域 B 站 API 代理和伴学页的音乐服务。

## Git 集成部署（推荐）

1. 将仓库推送到 GitHub，并在 Cloudflare Dashboard 打开 **Workers & Pages → Create application → Pages → Connect to Git**。
2. 选择此仓库和 `main` 分支。
3. 构建设置填写：
   - Framework preset：`Vite`
   - Build command：`npm run build`
   - Build output directory：`dist`
   - Node.js version：`22`
4. 在 Pages 项目的 **Settings → Environment variables** 中，为 Preview 和 Production 分别添加 Secret：
   - 名称：`BILI_COOKIE`
   - 值：你的 B 站 Cookie（如未使用需要登录态的接口，可不配置）
5. 保存并部署。`functions/api/` 会随 Pages 一起部署，生产环境会提供：
   - `/api/bili/x/relation/stat?vmid=431115683`
   - `/api/bili/x/web-interface/view?bvid=...`

> 音乐播放已不再经过 B 站：音源只读 `public/audio/` 下的归档文件，歌词来自 LyricSense（`scripts/lyrics-snapshot.mjs` 抓取到 `public/lyrics/`），因此原先的 `/api/bili-audio` 代理函数已移除。

GitHub Actions 会每天生成 `public/data/fans-history.json` 和 `public/data/videos.json`。如果 Pages 已连接 GitHub，快照提交会自动触发重新构建；也可以在 Pages 项目中手动重新部署。

## 伴学页的在线音乐

访客在 `/ameto/index.html` 的「音乐列表 → 在线音乐」中选择 QQ 音乐或网易云音乐。用手机 QQ 或网易云音乐 App 扫码并确认后，只显示当前账号的自建歌单和曲目。点击曲目后在原页打开官方播放器。

- 登录使用同源 `POST /api/ameto/music-session`。本地运行 `npm run ameto:music` 准备 MusicForUrl。线上使用私有 Worker、专用 D1 和 Pages 服务绑定 `AMETO_MUSICFORURL`，并分别设置 Worker 和 Pages 的密钥。
- 线上请连同 `functions/` 和 `server/` 一起构建，保留 `public/_routes.json` 中的 `/api/*` 路由。仅上传静态 `dist` 无法启用扫码。应用配置及联调方法见[伴学页扫码接入说明](./ameto-music-login.md)。
- 旧的独立分享链接仍由 `POST /api/ameto/music-library` 查询公开 QQ 歌单曲目，`POST /api/ameto/netease-share` 解析网易云分享短链。这两个接口均不能登录或查询账号。

## Wrangler 部署

首次使用需要登录：

```bash
npx wrangler login
```

然后构建并部署 Pages：

```bash
npm ci
npm run build
npx wrangler pages deploy dist --project-name mitsusean-web
```

首次部署时 Wrangler 会提示创建 Pages 项目。通过 Wrangler 部署时，Functions 会从仓库根目录的 `functions/` 一起识别；若使用 Dashboard Git 集成，Functions 会自动参与构建。

## 本地验证

```bash
npm run build
npx wrangler pages dev dist
```

然后检查：

- `http://localhost:8788/`
- `http://localhost:8788/about`
- `http://localhost:8788/api/bili/x/relation/stat?vmid=431115683`

不要把 `BILI_COOKIE` 写进代码、`.env`、GitHub 日志或公开 Pages 变量。

## 自定义域名

部署成功后，在 Pages 项目的 **Custom domains** 中添加域名。若域名使用 Cloudflare DNS，按控制台提示添加记录并等待证书签发。

## 重要说明

- `/api/*` 由 Pages Functions 处理；其他页面和资源由 `dist/` 静态托管。
- 前端仍使用同域 `/api/...` 路径，开发环境由 Vite 代理，生产环境由 Pages Functions 处理。
- B 站接口与视频 CDN 可能受 B 站风控、Cookie 过期或 Referer 校验影响；接口失败时页面会回退到仓库中的静态快照。
