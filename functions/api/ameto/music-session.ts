import qrcode from 'qrcode-generator'
import { asRow, base64, bytes, providerCall, type MusicEnv, type Provider } from '../../../server/ameto/music-provider.ts'
import { musicForUrlCall, MusicRateLimit } from '../../../server/ameto/musicforurl.ts'

const encoder = new TextEncoder()
const scanFailures = new Set([
  'authorization', 'identity', 'forbidden', 'incomplete', 'cancelled',
  'network', 'timeout', 'redirect', 'missingAuthorization', 'authorizationPage',
  'callbackTarget', 'callbackState', 'callbackCode', 'callbackRejected', 'providerDenied', 'providerHttp', 'callbackHttp',
  'account', 'unverified', 'libraryDenied', 'unexpected',
])
const responds = (data: object, status = 200, cookie?: string) => Response.json(data, {
  status, headers: {
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    ...(cookie ? { 'Set-Cookie': cookie } : {}),
  },
})
const unavailable = () => responds({ state: 'unavailable' })
const invalid = () => responds({ state: 'invalid' }, 400)
const text = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 150) : ''
function field(value: unknown, max = 1100): string {
  if (typeof value !== 'string' || !value.trim() || value === 'null' || value.length > max) throw new Error('Invalid field')
  return value
}
function lifetime(value: unknown, limit: number) {
  const n = Math.floor(Number(value))
  if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid expiry')
  return Math.min(n, limit)
}
function image(provider: Provider, value: unknown) {
  const qr = field(value, 1024)
  const url = new URL(qr)
  const trusted = provider === 'qq'
    ? (url.protocol === 'qqmusic:' && url.hostname === 'qq.com' && url.pathname === '/other/openid') ||
      (url.protocol === 'https:' && /^(?:[\w-]+\.)*y\.qq\.com$/.test(url.hostname))
    : url.protocol === 'https:' && /^(?:163cn\.tv|(?:[\w-]+\.)*music\.163\.com)$/.test(url.hostname)
  if (!trusted || url.username || url.password || url.port || /[^\x21-\x7e]/.test(qr)) throw new Error('Untrusted QR')
  const code = qrcode(0, 'M')
  code.addData(qr, 'Byte')
  code.make()
  return code.createDataURL(4, 16)
}
function artwork(value: unknown) {
  try {
    const url = new URL(text(value))
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !/^(?:p\d+[a-z]*\.music\.126\.net|y\.gtimg\.cn|qpic\.y\.qq\.com|p\.qpic\.cn)$/.test(url.hostname)) return ''
    return url.origin + url.pathname
  } catch { return '' }
}

// The random reference alone cannot access a login. The paired, short-lived
// HttpOnly cookie is sealed with a server key, bound to the origin and service.
async function vault(secret: string, context: string) {
  const raw = bytes(secret)
  if (raw.length !== 32) throw new Error('Expected a 32-byte secret')
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
  const options = (type: string, iv: Uint8Array<ArrayBuffer>) =>
    ({ name: 'AES-GCM', iv, additionalData: encoder.encode(context + ':' + type) })
  async function seal(type: string, data: object) {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const result = await crypto.subtle.encrypt(options(type, iv), key, encoder.encode(JSON.stringify(data)))
    return base64(iv) + base64(result)
  }
  async function read(type: string, value: string) {
    try {
      const raw = bytes(value)
      const result = await crypto.subtle.decrypt(options(type, raw.slice(0, 12)), key, raw.slice(12))
      return asRow(JSON.parse(new TextDecoder().decode(result)))
    } catch { return {} }
  }
  return { seal, read }
}

export async function musicSession(request: Request, env: MusicEnv, send = fetch) {
  if (request.method !== 'POST') return responds({ state: 'invalid' }, 405)
  const url = new URL(request.url)
  const secure = url.protocol === 'https:'
  if ((!secure && !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) ||
      request.headers.get('origin') !== url.origin ||
      (request.headers.get('sec-fetch-site') || 'same-origin') !== 'same-origin') return responds({ state: 'invalid' }, 403)
  const header = request.headers.get('X-Ameto-Session')
  if (!header || header.length > 1400) return invalid()
  let query: Record<string, unknown>
  try { query = asRow(JSON.parse(header)) } catch { return invalid() }
  const { provider, action, offset = 0 } = query
  if ((provider !== 'qq' && provider !== 'netease') || typeof action !== 'string' ||
      !['status','start','poll','lists','tracks','logout','cancel'].includes(action)) return invalid()
  if (Object.keys(query).some(k => !['provider','action','session','offset','list'].includes(k))) return invalid()
  const session = action === 'start' ? crypto.randomUUID() : query.session
  if (session !== undefined && (typeof session !== 'string' || !/^[a-f0-9-]{36}$/.test(session))) return invalid()
  if (typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) return invalid()
  const name = 'ameto_' + provider + '_' + session
  const info = action === 'status' && env.AMETO_MUSICFORURL ? { service: 'musicforurl' } : {}
  const cookie = (value: string, seconds: number, cookieName = name) =>
    cookieName + '=' + value + '; HttpOnly; SameSite=Strict; Path=' + url.pathname +
    '; Max-Age=' + seconds + (secure ? '; Secure' : '')
  const clear = (state: string, reason?: string, check?: string) =>
    responds({ state, ...info, reason, check }, 200, cookie('', 0))
  const forget = action === 'logout' || action === 'cancel'
  if (!session && action !== 'status') return invalid()
  let access: Awaited<ReturnType<typeof vault>>, service, musicForUrl
  try {
    const secret = env.AMETO_MUSIC_SESSION_KEY
    if (!secret) return forget ? clear('signedOut') : unavailable()
    const mfu = env.AMETO_MUSICFORURL
    const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1'
    access = await vault(secret, url.origin + ':' + name + (mfu ? ':mfu' : ''))
    musicForUrl = mfu ? musicForUrlCall(provider, mfu, ip) : undefined
    service = musicForUrl ?? providerCall(provider, env, ip, send)
    if (!service) return forget ? clear('signedOut') : unavailable()
  } catch { return forget ? clear('signedOut') : unavailable() }
  if (!session) return responds({ state: 'signedOut', ...info })

  async function issue(data: object, seconds: number, response: object) {
    const encrypted = await access.seal('cookie', { ...data, until: Date.now() + seconds * 1000 })
    if (encrypted.length > 3600) throw new Error('Session too large')
    return responds({ ...response, session, expiresIn: seconds }, 200, cookie(encrypted, seconds))
  }

  try {
    if (action === 'start') {
      // QPlay needs the same device identifier on a later scan. The random
      // browser ID never contains an account, challenge or music credential.
      const qqMfu = provider === 'qq' && env.AMETO_MUSICFORURL
      const deviceName = 'ameto_qq_device'
      const existing = qqMfu && request.headers.get('cookie')?.split(/;\s*/).find(x => x.startsWith(deviceName + '='))
      const deviceVault = qqMfu ? await vault(env.AMETO_MUSIC_SESSION_KEY!, url.origin + ':' + deviceName) : null
      const stored = existing && deviceVault ? (await deviceVault.read('device', existing.slice(deviceName.length + 1))).id : null
      const deviceId = typeof stored === 'string' && /^[a-f0-9]{32}$/.test(stored)
        ? stored : crypto.randomUUID().replaceAll('-', '')
      const result = await service('start', { deviceId })
      if (qqMfu && result.state === 'denied' &&
          ['callbackRejected', 'applicationRequired', 'applicationRejected'].includes(text(result.reason))) {
        return responds({ state: 'denied', reason: text(result.reason) })
      }
      const seconds = lifetime(result.expiresIn, 300)
      const rendered = env.AMETO_MUSICFORURL && !result.qr ? result.image : image(provider, result.qr)
      const response = await issue({
        deviceId, token: field(result.token), challenge: field(result.challenge, 512),
      }, seconds, { state: 'waiting', image: rendered })
      if (deviceVault && result.qr && deviceId !== stored) {
        response.headers.append('Set-Cookie', cookie(await deviceVault.seal('device', { id: deviceId }), 30 * 86400, deviceName))
      }
      return response
    }
    const pair = request.headers.get('cookie')?.split(/;\s*/).find(x => x.startsWith(name + '='))
    const saved = await access.read('cookie', pair?.slice(name.length + 1) || '')
    const { token, deviceId, challenge, ownerId } = saved
    if (action === 'poll' && (!token || !deviceId)) return clear('expired', 'interrupted')
    if (!token || !deviceId || !(Number(saved.until) > Date.now())) return clear(forget ? 'signedOut' : 'expired')
    if (forget) {
      try { await service('logout', { deviceId, token, challenge }) } catch { /* local sign-out still takes effect */ }
      return clear('signedOut')
    }
    if (action === 'poll') {
      if (!challenge) return invalid()
      const result = await service('poll', { deviceId, token, challenge })
      if (result.state === 'waiting' || result.state === 'confirm') return responds({ state: result.state })
      if (result.state === 'expired') return clear('expired')
      if (result.state !== 'authorized') {
        const reason = text(result.reason)
        const check = !secure && provider === 'qq' && env.AMETO_MUSICFORURL &&
          typeof result.check === 'string' && /^Q[123][1-6][0-5][012]$/.test(result.check)
          ? result.check : undefined
        return clear('denied', scanFailures.has(reason) ? reason : undefined, check)
      }
      if (result.token === token) return clear('denied')
      return await issue({ deviceId, token: field(result.token), ownerId: result.ownerId },
        lifetime(result.expiresIn, 4 * 3600), { state: 'authorized' })
    }
    if (challenge) return responds({ state: 'signedOut' })
    if (action === 'status') {
      if (provider === 'qq' && musicForUrl &&
          (!await musicForUrl.activeVisit(ownerId, token) || Number(saved.until) <= Date.now())) {
        return clear('expired')
      }
      return responds({
        state: 'authorized', ...info, expiresIn: Math.max(1, Math.floor((Number(saved.until) - Date.now()) / 1000)),
      })
    }
    const lists = action === 'lists'
    const limit = lists ? 100 : 50
    if (offset % limit) return invalid()
    const id = lists ? undefined : (await access.read('playlist', textTicket(query.list))).id
    if (!lists && !id) return invalid()
    const data = await service(lists ? 'lists' : 'tracks', { deviceId, token, ownerId, id, offset, limit })
    if (data.state === 'expired' || (provider === 'qq' && musicForUrl && Number(saved.until) <= Date.now())) return clear('expired')
    if (!Array.isArray(data.items)) throw new Error('Invalid page')
    const items = await Promise.all(data.items.slice(0, limit + 1).map(async item => {
      const r = asRow(item)
      const title = text(r.title)
      const webId = typeof r.webId === 'string' && /^[1-9]\d{0,19}$/.test(r.webId) ? r.webId : ''
      // An OpenAPI resource ID cannot be used as a web player ID.
      if (!lists) return { title, artist: text(r.artist), id: webId }
      const listId = field(r.id, 250)
      return {
        title: title || '未命名歌单', cover: artwork(r.cover), count: count(r.count), webId,
        list: await access.seal('playlist', { id: listId }),
        key: base64(await crypto.subtle.digest('SHA-256', encoder.encode(session + ':' + listId))),
      }
    }))
    const total = count(data.total)
    const more = data.more ?? (data.items.length > 0 && offset + limit < total)
    const next = more && offset + limit <= 100000 ? offset + limit : null
    return responds({ state: 'authorized', items, next, total })
  } catch (error) {
    if (error instanceof MusicRateLimit) return responds({ state: 'limited' }, 429)
    return responds({ state: 'error' }, 502)
  }
}

function textTicket(value: unknown) {
  return typeof value === 'string' && value.length <= 1000 ? value : ''
}
function count(value: unknown) {
  const n = Number(value)
  return Number.isSafeInteger(n) && n >= 0 ? n : 0
}
export function onRequest({ request, env }: { request: Request, env: MusicEnv }) {
  return musicSession(request, env)
}
