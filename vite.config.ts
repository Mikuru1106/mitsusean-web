import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'
import { musicLibrary } from './functions/api/ameto/music-library.ts'
import { musicSession } from './functions/api/ameto/music-session.ts'
import { neteaseShare } from './functions/api/ameto/netease-share.ts'
import { localMusicForUrl } from './server/ameto/musicforurl-local.ts'

// Mirror the Pages endpoints without exposing application secrets in client JS.
function registerMusicShare(server: ViteDevServer | PreviewServer) {
  const music = localMusicForUrl(server.config.root)
  server.httpServer?.once('close', music.close)
  server.middlewares.use('/api/ameto/music-session', async (req, res) => {
    const headers = new Headers()
    for (const name of ['origin', 'sec-fetch-site', 'x-ameto-session', 'cookie']) {
      const value = req.headers[name]
      if (typeof value === 'string') headers.set(name, value)
    }
    const request = new Request('http://' + req.headers.host + '/api/ameto/music-session', {
      method: req.method, headers,
    })
    const result = await musicSession(request, {
      AMETO_MUSIC_SESSION_KEY: process.env.AMETO_MUSIC_SESSION_KEY,
      AMETO_NETEASE_APP_ID: process.env.AMETO_NETEASE_APP_ID,
      AMETO_NETEASE_PRIVATE_KEY: process.env.AMETO_NETEASE_PRIVATE_KEY,
      AMETO_NETEASE_DEVICE: process.env.AMETO_NETEASE_DEVICE,
      ...music.settings(),
    })
    res.statusCode = result.status
    result.headers.forEach((value, key) => res.setHeader(key, value))
    const cookies = result.headers.getSetCookie()
    if (cookies.length > 1) res.setHeader('Set-Cookie', cookies)
    res.end(await result.text())
  })
  for (const [route, header, handler] of [
    ['netease-share', 'x-ameto-share', neteaseShare],
    ['music-library', 'x-ameto-library', musicLibrary],
  ] as const) {
    server.middlewares.use('/api/ameto/' + route, async (req, res) => {
      const result = await handler(req.method, req.headers[header])
      res.statusCode = result.status
      result.headers.forEach((value, key) => res.setHeader(key, value))
      res.end(await result.text())
    })
  }
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages 项目页部署在 /<repo>/ 子路径下，由 CI 通过 VITE_BASE 注入；
  // 本地开发与根域名部署保持 '/'，站内资源统一走 src/lib/asset.ts 拼接。
  base: process.env.VITE_BASE || '/',
  plugins: [react(), {
    name: 'ameto-music',
    configureServer: registerMusicShare,
    configurePreviewServer: registerMusicShare,
  }],
  build: {
    rollupOptions: { input: ['index.html', 'limgrave/index.html'] },
  },
  server: {
    // dev 时经本地代理请求 B站公开接口，绕过浏览器 CORS。
    // 仅服务于「数据观测 / 视频列表」的实时刷新，音乐播放已不经过 B 站。
    proxy: {
      '/api/bili': {
        target: 'https://api.bilibili.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/bili/, ''),
        headers: {
          'User-Agent': UA,
          Referer: 'https://space.bilibili.com/',
        },
      },
    },
  },
})
