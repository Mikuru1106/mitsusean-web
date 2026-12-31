// The browser never chooses a host, supplies provider credentials or sends a UID.
export type Provider = 'qq' | 'netease'
export type MusicEnv = {
  AMETO_MUSIC_SESSION_KEY?: string
  AMETO_MUSICFORURL?: { fetch(url: string, init: RequestInit): Promise<Response> }
  AMETO_NETEASE_APP_ID?: string
  AMETO_NETEASE_PRIVATE_KEY?: string
  AMETO_NETEASE_DEVICE?: string
  AMETO_QQ_MUSIC?: Pick<Fetcher, 'fetch'>
}
type Row = Record<string, unknown>
export type ProviderCall = (operation: 'start' | 'poll' | 'lists' | 'tracks' | 'logout', input: Row) => Promise<Row>
const enc = new TextEncoder()
export function asRow(x: unknown): Row {
  return x && typeof x === 'object' && !Array.isArray(x) ? x as Row : {}
}
export function bytes(value: string) {
  return Uint8Array.from(atob(value), c => c.charCodeAt(0))
}
export function base64(value: ArrayBuffer | Uint8Array) {
  return btoa(String.fromCharCode(...new Uint8Array(value)))
}

function netease(env: MusicEnv, ip: string, send: typeof fetch): ProviderCall | null {
  const appId = env.AMETO_NETEASE_APP_ID?.trim()
  const pem = env.AMETO_NETEASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
  const settings = env.AMETO_NETEASE_DEVICE
  if (!appId || !pem || !settings) return null
  const config = asRow(JSON.parse(settings))
  const device: Row = {}
  // Use only the device/channel information allocated to this application.
  for (const key of ['channel', 'deviceType', 'appVer', 'os', 'osVer', 'brand', 'model', 'netStatus']) {
    const field = config[key]
    if (typeof field !== 'string' || !field.trim() || field.length > 96) return null
    device[key] = field
  }
  if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(device.appVer))) return null
  const pkcs8 = bytes(pem.replace(/-----(BEGIN|END) PRIVATE KEY-----|\s+/g, ''))
  let key: Promise<CryptoKey> | undefined
  async function call(path: string, deviceId: unknown, content: Row, token?: unknown) {
    const params: Record<string, string> = {
      appId: appId!, signType: 'RSA_SHA256', timestamp: String(Date.now()),
      device: JSON.stringify({ ...device, deviceId, clientIp: ip }), bizContent: JSON.stringify(content),
    }
    if (typeof token === 'string' && token) params.accessToken = token
    const canonical = Object.keys(params).sort().map(k => k + '=' + params[k]).join('&')
    key ??= crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
    params.sign = base64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await key, enc.encode(canonical)))
    const result = await send('https://openapi.music.163.com/openapi/music/basic/' + path, {
      method: 'POST', body: new URLSearchParams(params).toString(), redirect: 'error',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      signal: AbortSignal.timeout(5200),
    })
    if (!result.ok) throw new Error('OpenAPI not available')
    const payload = asRow(await result.json())
    if ([payload.code, payload.subCode].some(code => [1406, 1407, 1408].includes(Number(code)))) return { state: 'expired' }
    if (Number(payload.code) !== 200) throw new Error('OpenAPI refused request')
    if (!payload.data && String(payload.subCode) === '10007') return { records: [], tracks: [] }
    if (!payload.data) throw new Error('No OpenAPI data')
    return asRow(payload.data)
  }
  return async (op, { deviceId, token, challenge, offset, id, limit }) => {
    if (op === 'start') {
      const anonymous = await call('oauth2/login/anonymous', deviceId, { clientId: appId })
      if (!anonymous.accessToken) throw new Error('Anonymous login unavailable')
      const code = await call('user/oauth2/qrcodekey/get/v2', deviceId, { type: 2, expiredKey: '300' }, anonymous.accessToken)
      return { qr: code.qrCodeUrl, token: anonymous.accessToken, challenge: code.uniKey, expiresIn: 300 }
    }
    if (op === 'poll') {
      const result = await call('oauth2/device/login/qrcode/get', deviceId, { key: challenge, clientId: appId }, token)
      if (result.state === 'expired' || Number(result.status) === 800) return { state: 'expired' }
      if (Number(result.status) === 801) return { state: 'waiting' }
      if (Number(result.status) === 802) return { state: 'confirm' }
      if (Number(result.status) !== 803) return { state: 'denied' }
      const access = asRow(result.accessToken)
      return { state: 'authorized', token: access.accessToken, expiresIn: access.expireTime }
    }
    if (op === 'logout') return { state: 'signedOut' }
    const lists = op === 'lists'
    const data = lists
      ? await call('playlist/created/get/v2', deviceId, { limit, offset }, token)
      : await call('playlist/song/list/get/v5', deviceId, { playlistId: id, limit, offset, qualityFlag: false }, token)
    if (data.state === 'expired') return { state: 'expired' }
    const rows = lists ? data.records : data.tracks
    if (!Array.isArray(rows)) throw new Error('Invalid list')
    return {
      total: lists ? data.recordCount : data.trackCount,
      items: rows.map(asRow).filter(x => x.visible !== false).map(x => lists
        ? { id: x.id, title: x.name, count: x.trackCount, cover: x.coverImgUrl }
        : { title: x.name, artist: Array.isArray(x.artists) ? x.artists.map(a => asRow(a).name).join(' / ') : '' }),
    }
  }
}

// The optional partner API requires a registered application and its own verified
// callback. Only a privately bound, approved integration can implement that part.
export function providerCall(provider: Provider, env: MusicEnv, ip: string, send = fetch): ProviderCall | null {
  if (provider === 'netease') return netease(env, ip, send)
  const service = env.AMETO_QQ_MUSIC
  if (!service || typeof service.fetch !== 'function') return null
  return async (op, args) => {
    const response = await service.fetch('https://qq-music.internal/' + op, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args),
      redirect: 'error', signal: AbortSignal.timeout(6500),
    })
    if (!response.ok) throw new Error('QQ service unavailable')
    return asRow(await response.json())
  }
}
