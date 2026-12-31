// Private Worker entry. The module name resolves to the verified upstream
// package at build time. This Worker never serves MusicForUrl's public site.
import musicForUrl from 'music-for-url'

const allowed = new Map([
  ['/auth/qrcode', []],
  ['/auth/qrcode/check', ['key']],
  ['/playlist/user', ['offset', 'limit']],
  ['/auth/logout', []],
])
function accepts(request) {
  const url = new URL(request.url)
  if (url.origin !== 'https://ameto-music.internal') return false
  if (url.pathname === '/api/qq/auth/status') {
    return request.method === 'GET' && !url.search && !!request.headers.get('x-qq-token')
  }
  if (url.pathname === '/api/qq/auth/qrcode/cancel') {
    return request.method === 'POST' && !url.search && request.headers.get('content-type') === 'application/json'
  }
  if (url.pathname === '/api/qq/playlist/tracks') {
    return request.method === 'GET' && url.searchParams.size === 2 &&
      /^[1-9]\d{0,19}$/.test(url.searchParams.get('id')) && /^(?:0|[1-9]\d{0,5})$/.test(url.searchParams.get('offset')) &&
      Number(url.searchParams.get('offset')) <= 100000 && Number(url.searchParams.get('offset')) % 50 === 0
  }
  if (url.pathname === '/api/player/playlist') {
    return request.method === 'GET' && ['qq', 'netease'].includes(url.searchParams.get('platform')) &&
      /^[1-9]\d{0,19}$/.test(url.searchParams.get('id')) && url.searchParams.size === 2
  }
  const path = url.pathname.match(/^\/api(?:\/qq)?(\/.*)$/)?.[1]
  const keys = allowed.get(path)
  return keys && request.method === (path === '/auth/logout' ? 'POST' : 'GET') &&
    keys.length === url.searchParams.size && keys.every(key => url.searchParams.has(key))
}

async function purge(db) {
  const now = Date.now()
  await db.batch([
    db.prepare('DELETE FROM users WHERE token_expires_at_ms <= ?').bind(now),
    db.prepare('DELETE FROM playlists WHERE expires_at_ms <= ?').bind(now),
    db.prepare('DELETE FROM qr_sessions WHERE expires_at_ms <= ?').bind(now),
    db.prepare('DELETE FROM rate_limits WHERE bucket < ?').bind(Math.floor(now / 60000) - 2),
  ])
}

export default {
  async fetch(request, env, ctx) {
    if (!accepts(request)) return new Response(null, { status: 404 })
    const result = await musicForUrl.fetch(request, {
      DB: env.DB, ENCRYPTION_KEY: env.ENCRYPTION_KEY, TOKEN_TTL_HOURS: '4', CACHE_TTL: '60',
      AMETO_QQ_QPLAY: env.AMETO_QQ_QPLAY,
    }, ctx)
    if (request.method === 'POST' && result.ok) ctx.waitUntil(purge(env.DB))
    return result
  },
  scheduled(_event, env, ctx) {
    ctx.waitUntil(purge(env.DB))
  },
}
