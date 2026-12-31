// QQ Music OpenAPI, sections 2.3, 3.1 and 4.5.2–3.
// https://y.qq.com/music_developer/#/docs/openapi#/login
// Runs inside MusicForUrl's private Worker. Only the registered site can
// request a code. No third-party app identity or public profile lookup.
'use strict'

const { decimalId } = require('./qq-library.cjs')
const endpoint = 'https://qplaycloud.y.qq.com/rpc_proxy/fcgi-bin/music_open_api.fcg'
const encoder = new TextEncoder()
const ok = n => n === 0 || n === '0'
const own = flag => flag === 1 || flag === '1'
const seconds = () => Math.floor(Date.now() / 1000)
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
const fault = (reason, status = 401) => Object.assign(new Error('AMETO_QQ_' + reason), { status })
const string = (x, max = 512) => typeof x === 'string' && x.length > 0 && x.length <= max &&
  /^[\x21-\x7e]+$/.test(x) && !['null', 'undefined'].includes(x)

function config(raw) {
  let app
  try { app = JSON.parse(raw) } catch { throw fault('applicationRequired', 503) }
  if (typeof app?.appId !== 'string' || !/^[1-9]\d{9}$/.test(app.appId) || !string(app.appKey, 256) ||
      !string(app.packageName, 180) || !/^[a-zA-Z0-9._-]+$/.test(app.packageName)) {
    throw fault('applicationRequired', 503)
  }
  return app
}

// The signing input must be the exact query sent, with an empty cookie suffix.
// The application key is never a common parameter. Only the server-side
// getToken command requires it as an additional business parameter (§3.1.3).
async function request(app, deviceId, ip, command, fields, timeout = 4500) {
  const query = new URLSearchParams({
    opi_cmd: command, app_id: app.appId, timestamp: String(seconds()),
    device_id: deviceId, client_ip: ip, ...fields,
  }).toString()
  const key = await crypto.subtle.importKey('raw', encoder.encode(app.appKey),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sign = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(query + '&cookie=')))
  let response, payload
  try {
    response = await fetch(endpoint + '?' + query, {
      headers: { Accept: 'application/json', 'X-QYOPI-Sign': sign },
      credentials: 'omit', redirect: 'manual', cache: 'no-store', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(timeout),
    })
    if (response.ok && !response.redirected) payload = await response.json()
  } catch (e) {
    throw fault(e?.name === 'TimeoutError' ? 'timeout' : 'network', 502)
  }
  if (response.status === 429 || payload?.ret === -16) throw fault('limited', 429)
  if (response.status === 401 || response.status === 403 || (payload?.vcheck != null && !ok(payload.vcheck))) {
    if (command === 'fcg_music_custom_sdk_get_qr_code.fcg') throw fault('applicationRejected', 503)
    throw fault('providerDenied')
  }
  if (!response.ok || !Number.isSafeInteger(payload?.ret)) throw fault('providerHttp', 502)
  return payload
}

// MusicForUrl stores one token per (platform, platform_user_id). Give each
// approved visit a separate row, even if the same person opens two browsers.
// The OpenID used in upstream requests stays inside the encrypted session.
async function visitOwner(appId, openId, visit) {
  if (visit !== undefined && !/^[a-f0-9]{32}$/.test(visit)) throw fault('unverified')
  // A session issued before this change can finish its original four-hour life.
  const identity = visit === undefined ? [appId, openId] : [appId, openId, visit]
  return 'qplay:' + hex(await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(identity))))
}

function qrAddress(value) {
  if (!string(value, 1024)) return false
  try {
    const url = new URL(value)
    return !url.username && !url.password && !url.port && !url.hash &&
      ((url.origin === 'https://developer.y.qq.com' && /^\/openid\/\d+\/?$/.test(url.pathname)) ||
       (url.protocol === 'qqmusic:' && url.hostname === 'qq.com' && url.pathname === '/other/openid'))
  } catch { return false }
}

async function start(raw, device, ip) {
  const app = config(raw)
  if (!/^[a-f0-9]{32}$/.test(device)) throw fault('account', 400)
  const state = String(seconds())
  const data = await request(app, device, ip, 'fcg_music_custom_sdk_get_qr_code.fcg', {
    qqmusic_open_appid: app.appId, qqmusic_package_name: app.packageName,
    qqmusic_dev_name: 'Ameto Web', qqmusic_qrcode_type: 'universal',
    qqmusic_encrypt_auth: JSON.stringify({ response_type: 'code', state }),
  })
  if (data.ret !== 0 || (data.sub_ret != null && !ok(data.sub_ret))) throw fault('applicationRejected', 503)
  if (!qrAddress(data.sdk_qr_code) || !string(data.auth_code, 350) ||
      (data.support_type != null && !(Number(data.support_type) & 4))) throw fault('unexpected', 502)
  const valid = Number(data.qrcode_expire_second ?? 120)
  if (!Number.isSafeInteger(valid) || valid < 1) throw fault('unexpected', 502)
  const key = JSON.stringify([app.appId, device, state, data.auth_code])
  if (key.length > 512) throw fault('unexpected', 502)
  return { key, qr: data.sdk_qr_code, expiresIn: Math.min(120, valid) }
}

async function poll(raw, key, ip, expectedDevice) {
  const app = config(raw)
  let parts
  try { parts = JSON.parse(key) } catch { throw fault('callbackState') }
  if (!Array.isArray(parts) || parts.length !== 4) throw fault('callbackState')
  const [appId, device, state, authCode] = parts
  if (appId !== app.appId || device !== expectedDevice || !/^[a-f0-9]{32}$/.test(device) || !/^\d{10}$/.test(state) ||
      !string(authCode, 350)) throw fault('callbackState')
  const data = await request(app, device, ip, 'fcg_music_custom_qrcode_auth_poll.fcg', {
    qqmusic_openid_appId: appId, qqmusic_openid_authCode: authCode, state,
  })
  if (data.ret === -11) return { code: 801 }
  if (data.ret === -19) return { code: 802 }
  if (data.ret === -10) return { code: 800 }
  if (data.ret === -14 || data.ret === -18) return { code: 804 }
  if (data.ret !== 0 || (data.sub_ret != null && !ok(data.sub_ret))) throw fault('providerDenied')
  if (data.state != null && String(data.state) !== state) throw fault('callbackState')
  if (!string(data.encryptString, 1024)) throw fault('callbackCode')
  return { code: 803, grant: data.encryptString, device }
}

async function redeem(raw, result, ip) {
  const app = config(raw)
  const data = await request(app, result.device, ip, 'fcg_music_oauth_get_accesstoken.fcg', {
    cmd: 'getToken', app_key: app.appKey, code: result.grant,
  })
  if (data.ret !== 0 || (data.sub_ret != null && !ok(data.sub_ret))) throw fault('providerDenied')
  let token
  try { token = JSON.parse(data.encryptString) } catch { throw fault('unverified') }
  if (!string(token?.qqmusic_open_id, 256) || !string(token?.qqmusic_access_token, 2048) ||
      (token.qqmusic_open_appid != null && String(token.qqmusic_open_appid) !== app.appId)) {
    throw fault('unverified')
  }
  const expiry = Number(token.expireTime ?? seconds() + 14400)
  if (!Number.isSafeInteger(expiry) || expiry <= seconds()) throw fault('unverified')
  // Persist only the short-lived access needed for this visit. No refresh token.
  const visit = crypto.randomUUID().replaceAll('-', '')
  const userId = await visitOwner(app.appId, token.qqmusic_open_id, visit)
  const until = Math.min(expiry, seconds() + 14400)
  const session = JSON.stringify({
    appId: app.appId, device: result.device, openId: token.qqmusic_open_id,
    access: token.qqmusic_access_token, until, visit,
  })
  // A usable login must also authorize the authenticated self-library command.
  await lists(raw, ip, userId, session, 0, 1)
  return { userId, session, expiresIn: until - seconds() }
}

async function libraryRequest(raw, ip, userId, session, command, fields) {
  const app = config(raw)
  let auth
  try { auth = JSON.parse(session) } catch { throw fault('unverified') }
  if (auth?.appId !== app.appId || !string(auth.openId) || !string(auth.access, 2048) ||
      !/^[a-f0-9]{32}$/.test(auth.device) || !Number.isSafeInteger(auth.until) || auth.until <= seconds() ||
      await visitOwner(app.appId, auth.openId, auth.visit) !== userId) throw fault('unverified')
  const data = await request(app, auth.device, ip, command, {
    login_type: '6', qqmusic_open_appid: app.appId, qqmusic_open_id: auth.openId,
    qqmusic_access_token: auth.access, ...fields,
  })
  if (data.ret !== 0 || (data.sub_ret != null && !ok(data.sub_ret))) throw fault('libraryDenied', 502)
  if (data.qqmusic_open_id != null && data.qqmusic_open_id !== auth.openId) throw fault('identity')
  return data
}

async function lists(raw, ip, userId, session, offset, limit) {
  const result = await libraryRequest(raw, ip, userId, session, 'fcg_music_custom_get_songlist_self.fcg')
  if (!Array.isArray(result.data)) throw fault('libraryDenied', 502)
  const byId = new Map()
  let malformed = false
  for (const row of result.data) {
    const id = decimalId(row?.diss_id)
    const name = typeof row?.diss_name === 'string' ? row.diss_name.trim() : ''
    // The self directory also includes two built-in folders.
    if (row?.dir_id != null ? Number(row.dir_id) >= 200 : ['我喜欢', '默认列表'].includes(name)) continue
    if (!id || !name) { malformed = true; continue }
    if (byId.has(id) || (row.owner_flag != null && !own(row.owner_flag))) continue
    byId.set(id, { id, userId, name, trackCount: row.song_num, cover: row.diss_pic })
  }
  if (!byId.size && malformed) throw fault('libraryDenied', 502)
  return { playlists: Array.from(byId.values()).slice(offset, offset + limit),
    count: byId.size, hasMore: offset + limit < byId.size }
}

async function tracks(raw, ip, userId, session, id, offset) {
  if (!decimalId(id) || !Number.isSafeInteger(offset) || offset < 0 || offset % 50) throw fault('identity', 400)
  // The site requests 50 songs. Two 25-record pages stay under QPlay's cap
  // of 30 and preserve upstream positions even if an item is omitted.
  const items = []
  let more = false, total = 0
  for (let page = offset / 25; page < offset / 25 + 2; page++) {
    const data = await libraryRequest(raw, ip, userId, session, 'fcg_music_custom_get_songlist_detail.fcg', {
      dissid: id, page: String(page), page_size: '25',
    })
    if (decimalId(data.diss_id) !== id || !own(data.owner_flag) ||
        !Array.isArray(data.song_list) || data.song_list.length > 25) throw fault('libraryDenied', 502)
    for (const song of data.song_list) {
      if (!song || typeof song !== 'object') continue
      items.push({ name: song.song_name || song.song_title || '', artist: song.singer_name || '' })
    }
    total = Number(data.total_num)
    more = data.has_more === true || own(data.has_more)
    if (!more) break
  }
  if (!offset && !more && total > 0 && !items.length) throw fault('libraryDenied', 502)
  return { platform: 'qq', id, tracks: items, total, more }
}

module.exports = { start, poll, redeem, lists, tracks }
