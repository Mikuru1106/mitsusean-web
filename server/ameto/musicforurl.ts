import { asRow, type MusicEnv, type Provider, type ProviderCall } from './music-provider.ts'

type Service = NonNullable<MusicEnv['AMETO_MUSICFORURL']>

// Accept only a PNG or the exact two-path, monochrome QR format produced by
// MusicForUrl's qrcode renderer. Never pass through a URL or arbitrary markup.
function qrImage(provider: Provider, image: unknown) {
  if (typeof image !== 'string' || image.length > 40000) throw new Error('Invalid QR')
  if (provider === 'qq' && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/u.test(image)) return image
  const prefix = 'data:image/svg+xml;charset=utf-8,'
  if (provider === 'netease' && image.startsWith(prefix)) {
    const svg = decodeURIComponent(image.slice(prefix.length)).trim()
    const safe = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="256" height="256" viewBox="0 0 (\d{2,3}) \1" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h\1v\1H0z"\/><path stroke="#000000" d="M[0-9.Mhm ]+"\/><\/svg>$/
    if (safe.test(svg)) return 'data:image/svg+xml;base64,' + btoa(svg)
  }
  throw new Error('Unsupported QR image')
}
function numberId(value: unknown) {
  if (typeof value === 'number' && !Number.isSafeInteger(value)) return ''
  return typeof value === 'string' || typeof value === 'number'
    ? (/^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : '') : ''
}
function accountRef(provider: Provider, value: unknown) {
  if (provider === 'qq' && typeof value === 'string' && /^qplay:[0-9a-f]{64}$/.test(value)) return value
  return numberId(value)
}
function field(value: unknown, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Missing service field')
  return value
}

export class MusicRateLimit extends Error {}

// /auth/qrcode/check uses 400 and 401 for several distinct outcomes. Never
// forward the service's error text, which can include private provider details.
// A page without a usable return and an explicit access_denied response
// have different outcomes. Neither one permits a playlist request.
function scanFailure(status: number, message: unknown) {
  if (status === 400 && message === '二维码已过期，请刷新') return { expired: true }
  if (message === '登录身份不一致，请重新扫码') return { refused: 'identity' }
  if (status === 403) return { refused: 'forbidden' }
  if (status === 401) {
    const stage = typeof message === 'string' &&
      /^AMETO_QQ_(callbackTarget|callbackState|callbackCode)_(Q[123][1-6][0-5][012])$/.exec(message)
    if (stage) return { refused: stage[1], check: stage[2] }
    switch (message) {
      case 'AMETO_QQ_network': return { refused: 'network' }
      case 'AMETO_QQ_timeout': return { refused: 'timeout' }
      case 'AMETO_QQ_redirect': return { refused: 'redirect' }
      case 'AMETO_QQ_callbackTarget': return { refused: 'callbackTarget' }
      case 'AMETO_QQ_callbackState': return { refused: 'callbackState' }
      case 'AMETO_QQ_callbackCode': return { refused: 'callbackCode' }
      case 'AMETO_QQ_callbackRejected': return { refused: 'callbackRejected' }
      case 'AMETO_QQ_providerDenied': return { refused: 'providerDenied' }
      case 'AMETO_QQ_providerHttp': return { refused: 'providerHttp' }
      case 'AMETO_QQ_callbackHttp': return { refused: 'callbackHttp' }
      case 'AMETO_QQ_grant': return { refused: 'missingAuthorization' }
      case 'AMETO_QQ_page': return { refused: 'authorizationPage' }
      case 'AMETO_QQ_cancelled': return { refused: 'cancelled' }
      case 'AMETO_QQ_account': return { refused: 'account' }
      case 'AMETO_QQ_identity': return { refused: 'identity' }
      case 'AMETO_QQ_unverified': return { refused: 'unverified' }
      case 'AMETO_QQ_libraryDenied': return { refused: 'libraryDenied' }
      case 'AMETO_QQ_unexpected': return { refused: 'unexpected' }
    }
  }
  if (status === 401 || message === 'QQ 音乐授权未完成，请重新扫码') return { refused: 'authorization' }
  return { refused: 'incomplete' }
}

export function musicForUrlCall(provider: Provider, service: Service, ip: string) {
  const prefix = provider === 'qq' ? '/api/qq' : '/api'
  const authHeader = provider === 'qq' ? 'x-qq-token' : 'x-token'
  async function call(path: string, token?: unknown, body?: Record<string, string>, device?: unknown): Promise<Record<string, unknown>> {
    const headers = new Headers({ Accept: 'application/json', 'CF-Connecting-IP': ip })
    const polling = path.startsWith(prefix + '/auth/qrcode/check?')
    if (token !== undefined) headers.set(authHeader, field(token, 1024))
    if (provider === 'qq' && (polling || path === '/api/qq/auth/qrcode')) headers.set('x-ameto-device', field(device, 32))
    if (body) headers.set('Content-Type', 'application/json')
    const res = await service.fetch('https://ameto-music.internal' + path, {
      // The pinned Workers runtime lacks redirect: 'error'. A manual response
      // is checked below and never forwarded to another origin.
      method: body ? 'POST' : 'GET', headers, redirect: provider === 'qq' ? 'manual' : 'error',
      body: body ? JSON.stringify(body) : undefined,
      // The final check may include several sequential authorization requests.
      signal: AbortSignal.timeout(polling ? 30000 : 10500),
    })
    if (res.redirected || (res.status >= 300 && res.status < 400)) throw new Error('Unexpected music service redirect')
    if (res.status === 429) throw new MusicRateLimit()
    if (provider === 'qq' && path === prefix + '/auth/qrcode' && res.status === 503) {
      const body = asRow(await res.json().catch(() => null))
      if (body.success === false && body.message === 'AMETO_QQ_callbackRejected') {
        return { refused: 'callbackRejected' }
      }
      if (body.success === false && body.message === 'AMETO_QQ_applicationRequired') return { refused: 'applicationRequired' }
      if (body.success === false && body.message === 'AMETO_QQ_applicationRejected') return { refused: 'applicationRejected' }
      throw new Error('Service unavailable')
    }
    if (polling && [400, 401, 403].includes(res.status)) {
      const body = asRow(await res.json().catch(() => null))
      return scanFailure(res.status, body.message)
    }
    if (res.status === 401 || res.status === 403) return { expired: true }
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) throw new Error('Service unavailable')
    const result = asRow(await res.json())
    if (polling && result.success === false) return scanFailure(200, result.message)
    if (result.success !== true) throw new Error('Service error')
    return result
  }
  // This checks MusicForUrl's private session table only. An older tab can
  // still have a valid sealed cookie after another tab has revoked the login.
  async function activeVisit(ownerId: unknown, token: unknown) {
    if (provider !== 'qq') return true
    const owner = accountRef(provider, ownerId)
    if (!owner) return false
    if (!owner.startsWith('qplay:')) return true
    const { data } = await call('/api/qq/auth/status', token)
    const status = asRow(data)
    const user = asRow(status.user)
    return status.logged === true && user.platform === 'qq' && user.userId === owner
  }
  const perform: ProviderCall = async (op, { deviceId, token, challenge, ownerId, id, offset, limit }) => {
    if (op === 'start') {
      const { data, refused } = await call(prefix + '/auth/qrcode', undefined, undefined, deviceId)
      if (refused) return { state: 'denied', reason: refused }
      const qr = asRow(data)
      if (provider === 'qq' && typeof qr.qr === 'string') {
        return {
          qr: field(qr.qr, 1024), challenge: field(qr.key, 512), token: crypto.randomUUID(),
          expiresIn: qr.expiresIn,
        }
      }
      return {
        image: qrImage(provider, qr.qrimg), challenge: field(qr.key, 512),
        token: crypto.randomUUID(), expiresIn: 120,
      }
    }
    if (op === 'logout') {
      // A pending challenge belongs to one scan and has no account token.
      if (!challenge) await call(prefix + '/auth/logout', token, {})
      else if (provider === 'qq') await call(prefix + '/auth/qrcode/cancel', undefined, { key: field(challenge, 512) })
      return { state: 'signedOut' }
    }
    if (op === 'poll') {
      const result = await call(prefix + '/auth/qrcode/check?key=' + encodeURIComponent(field(challenge, 512)),
        undefined, undefined, deviceId)
      if (result.refused) return { state: 'denied', reason: result.refused, check: result.check }
      const code = typeof result.code === 'number' ? String(result.code) : result.code
      if (result.expired || code === '800') return { state: 'expired' }
      if (code === '801') return { state: 'waiting' }
      if (code === '802') return { state: 'confirm' }
      if (code !== '803') return { state: 'denied', reason: code === '804' ? 'cancelled' : 'incomplete' }
      const data = asRow(result.data)
      const user = accountRef(provider, asRow(data.user).userId)
      if (!user || typeof data.token !== 'string' || !data.token.trim() || data.token === 'null' || data.token.length > 1024) {
        return { state: 'denied', reason: 'incomplete' }
      }
      return { state: 'authorized', token: data.token, ownerId: user,
        expiresIn: user.startsWith('qplay:') ? data.expiresIn : 4 * 3600 }
    }
    const owner = accountRef(provider, ownerId)
    if (!owner || typeof offset !== 'number' || typeof limit !== 'number') return { state: 'expired' }
    const qplay = owner.startsWith('qplay:')
    if (op === 'lists') {
      // Identity comes exclusively from the successful scan. /playlist/user can
      // also contain subscriptions to other people's lists on NetEase.
      const page = await call(prefix + '/playlist/user?offset=' + offset + '&limit=' + limit, token)
      if (page.expired || !await activeVisit(owner, token)) return { state: 'expired' }
      if (!Array.isArray(page.data)) throw new Error('Invalid playlists')
      const items = page.data.map(asRow).filter(row => accountRef(provider, row.userId) === owner && numberId(row.id))
        .map(row => ({
          id: numberId(row.id), title: row.name, cover: row.cover, count: row.trackCount ?? row.songCount,
          webId: provider === 'netease' ? numberId(row.id) : '',
        }))
      // QQ filters other accounts before returning a page. Even a completely
      // filtered page can be followed by one of the owner's playlists.
      const more = provider === 'qq' && typeof page.more === 'boolean'
        ? page.more : page.data.length >= limit && offset + limit < Number(page.total)
      return { items, total: items.length, more }
    }
    if (!numberId(id)) throw new Error('Invalid list')
    // This is the metadata endpoint. Never forward the player grant or use
    // MusicForUrl's media, URL generation, or source resolution endpoints.
    const result = await call(qplay ? '/api/qq/playlist/tracks?id=' + id + '&offset=' + offset
      : '/api/player/playlist?platform=' + provider + '&id=' + id, token)
    if (result.expired || !await activeVisit(owner, token)) return { state: 'expired' }
    const playlist = asRow(result.data)
    if (playlist.platform !== provider || numberId(playlist.id) !== id || !Array.isArray(playlist.tracks)) {
      throw new Error('Unexpected playlist')
    }
    if (qplay) {
      return {
        total: playlist.total, more: playlist.more === true,
        items: playlist.tracks.slice(0, limit).map(asRow).map(track => ({ title: track.name, artist: track.artist })),
      }
    }
    return {
      total: playlist.tracks.length,
      items: playlist.tracks.slice(offset, offset + limit).map(asRow).map(track => ({
        title: track.name, artist: track.artist, webId: numberId(provider === 'qq' ? track.songId : track.id),
      })),
    }
  }
  return Object.assign(perform, { activeVisit })
}
