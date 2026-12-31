import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { musicSession } from '../functions/api/ameto/music-session.ts'
import { localMusicForUrl } from '../server/ameto/musicforurl-local.ts'
import { beginAuthorization, checkReturn, rejectedBeforeScan, validateHop, webReturn } from '../vendor/musicforurl/qq-web-authorization.cjs'
import { createdPage, playlistDetail } from '../vendor/musicforurl/qq-library.cjs'

const site = 'https://ameto.test'
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
const svg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 25 25" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h25v25H0z"/><path stroke="#000000" d="M2 2.5h7m4 0h2m1 0h7"/></svg>')
function fixture() {
  const log = []
  const scans = new Map()
  const accounts = new Map()
  const options = { code: 803 }
  const env = {
    AMETO_MUSIC_SESSION_KEY: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))),
    AMETO_MUSICFORURL: { async fetch(url, init) {
      const { origin, pathname, searchParams: params } = new URL(url)
      assert.equal(origin, 'https://ameto-music.internal')
      const qq = pathname.startsWith('/api/qq/') || params.get('platform') === 'qq'
      assert.equal(init.redirect, qq ? 'manual' : 'error')
      const prefix = qq ? '/api/qq' : '/api'
      const headers = new Headers(init.headers)
      const token = headers.get(qq ? 'x-qq-token' : 'x-token')
      assert.equal(headers.has(qq ? 'x-token' : 'x-qq-token'), false)
      assert.equal(headers.has('cookie'), false)
      assert.equal(headers.has('authorization'), false)
      const account = accounts.get(token)
      const ok = data => Response.json({ success: true, ...data })
      log.push({ pathname, token })
      if (options.status) return Response.json({ success: false, message: options.message ?? 'internal-only' }, { status: options.status })
      if (pathname === prefix + '/auth/qrcode') {
        assert.equal(token, null)
        const key = 'scan-secret+&=' + crypto.randomUUID()
        scans.set(key, { qq, uid: String(9191000 + scans.size) })
        return ok({ data: { key, qrimg: options.image ?? (qq ? png : svg) } })
      }
      if (pathname === '/api/qq/auth/qrcode/cancel') {
        assert.equal(init.method, 'POST')
        assert.equal(token, null)
        assert.equal(params.size, 0)
        assert.equal(headers.get('content-type'), 'application/json')
        const { key } = JSON.parse(init.body)
        assert.equal(scans.get(key)?.qq, true)
        scans.delete(key)
        return ok({})
      }
      if (pathname === prefix + '/auth/qrcode/check') {
        assert.equal(token, null)
        const scan = scans.get(params.get('key'))
        assert.equal(scan.qq, qq)
        if (options.pollReply) return ok(options.pollReply)
        if (options.code !== 803) return ok({ code: options.code })
        const issued = 'secret-token-' + scan.uid
        accounts.set(issued, scan)
        return ok({ code: 803, data: { token: issued, user: { userId: scan.uid, nickname: 'internal-only' } } })
      }
      if (!account || account.qq !== qq) return Response.json({}, { status: 401 })
      if (pathname === prefix + '/auth/logout') {
        assert.equal(init.method, 'POST')
        accounts.delete(token)
        return ok({})
      }
      assert.equal(init.method, 'GET')
      if (pathname === prefix + '/playlist/user') {
        assert.deepEqual([...params.keys()].sort(), ['limit', 'offset'])
        const own = { id: 701, userId: Number(account.uid), name: '自建' + account.uid.slice(-1), trackCount: 51 }
        const foreign = { id: '702', userId: '1234', name: 'internal-only' }
        if (options.paged) return ok({ data: Number(params.get('offset')) ? [own] : Array(100).fill(foreign), total: 101 })
        return ok({ data: [own, foreign, { id: -5, name: 'internal-only' }], total: 3 })
      }
      assert.equal(pathname, '/api/player/playlist')
      assert.equal(params.get('id'), '701')
      assert.deepEqual([...params.keys()].sort(), ['id', 'platform'])
      const tracks = Array.from({ length: 51 }, (_, index) => ({
        id: qq ? 'mid' + index : String(810 + index), songId: index === 1 ? undefined : 910 + index,
        name: '歌曲' + index, artist: '歌手', mediaUrl: 'internal-only',
      }))
      return ok({ data: { id: options.listId ?? '701', platform: qq ? 'qq' : 'netease', grant: 'internal-only', tracks } })
    } },
  }
  return { env, log, options }
}

function visitor(env, provider, origin = site, previous = {}) {
  let { cookie, session, device } = previous
  async function call(action, extra = {}) {
    const r = await musicSession(new Request(origin + '/api/ameto/music-session', { method: 'POST', headers: {
      origin, cookie: [cookie, device].filter(Boolean).join('; '),
      'X-Ameto-Session': JSON.stringify({ provider, action, session, ...extra }),
    } }), env, () => assert.fail('No public network request'))
    const data = await r.json()
    const headers = r.headers.getSetCookie()
    for (const header of headers) {
      if (header.startsWith('ameto_qq_device=')) device = header.split(';')[0]
      else cookie = header.split(';')[0]
      assert.match(header, /HttpOnly; SameSite=Strict; Path=\/api\/ameto\/music-session; Max-Age=\d+/)
      assert.equal(header.endsWith('; Secure'), origin.startsWith('https://'))
    }
    if (data.session) session = data.session
    assert.equal(r.headers.get('cache-control'), 'private, no-store')
    assert.doesNotMatch(JSON.stringify(data) + headers.join(''), /internal-only|mediaUrl|grant|scan-secret|secret-token|919100\d|userId|ownerId|x-qq-token|qplay:|privateFixture|qqmusic_access_token/)
    return { ...data, status: r.status }
  }
  async function login() {
    assert.equal((await call('start')).state, 'waiting')
    assert.equal((await call('poll')).state, 'authorized')
  }
  return { call, login, fork: () => visitor(env, provider, origin, { cookie, session, device }) }
}

for (const provider of ['qq', 'netease']) {
  test(provider + ' — QR states, self-created lists, safe web IDs and sign-out', async () => {
    const { env, log, options } = fixture()
    const { call } = visitor(env, provider)
    const initial = await call('status')
    assert.equal(initial.service, 'musicforurl')
    assert.equal(initial.state, 'signedOut')
    assert.equal(log.length, 0)
    const qr = await call('start')
    assert.match(qr.image, provider === 'qq' ? /^data:image\/png;base64,/ : /^data:image\/svg\+xml;base64,/)
    assert.equal(qr.expiresIn, 120)
    for (const [code, state] of [[801, 'waiting'], [802, 'confirm'], [803, 'authorized']]) {
      options.code = code
      assert.equal((await call('lists')).state, 'signedOut')
      assert.equal((await call('poll')).state, state)
    }
    const restored = await call('status')
    assert.equal(restored.state, 'authorized')
    assert.ok(restored.expiresIn > 0 && restored.expiresIn <= 4 * 3600)
    const lists = await call('lists')
    assert.equal(lists.total, 1)
    assert.deepEqual(lists.items.map(x => x.title), ['自建0'])
    const list = lists.items[0].list
    const tracks = await call('tracks', { list })
    assert.equal(tracks.next, 50)
    assert.equal(tracks.items.length, 50)
    assert.equal(tracks.items[0].id, provider === 'qq' ? '910' : '810')
    assert.equal(tracks.items[1].id, provider === 'qq' ? '' : '811')
    const last = await call('tracks', { list, offset: 50 })
    assert.equal(last.items[0].title, '歌曲50')
    assert.equal(last.next, null)
    assert.equal((await call('logout')).state, 'signedOut')
    assert.match(log.at(-1).pathname, /\/auth\/logout$/)
    assert.equal((await call('lists')).state, 'expired')
  })
}

test('cancelling a QQ challenge revokes that scan without signing out an existing listener', async () => {
  const { env, log } = fixture()
  const a = visitor(env, 'qq'), b = visitor(env, 'qq')
  await a.login()
  await b.call('start')
  assert.equal((await b.call('cancel')).state, 'signedOut')
  assert.deepEqual(log.at(-1), { pathname: '/api/qq/auth/qrcode/cancel', token: null })
  assert.equal((await b.call('poll')).state, 'expired')
  assert.equal((await a.call('lists')).items.length, 1)
})

test('visitors and platforms cannot exchange playlist tickets or choose an account', async () => {
  const { env, log } = fixture()
  const a = visitor(env, 'qq'), b = visitor(env, 'qq'), c = visitor(env, 'netease')
  await Promise.all([a.login(), b.login(), c.login()])
  const pages = await Promise.all([a.call('lists'), b.call('lists'), c.call('lists')])
  assert.equal(new Set(pages.map(p => p.items[0].title)).size, 3)
  const list = pages[0].items[0].list
  const calls = log.length
  for (const v of [b, c]) assert.equal((await v.call('tracks', { list })).status, 400)
  for (const extra of [{ ownerId: '1' }, { userId: '1' }, { token: 'injected' }, { url: 'example.org' }]) {
    assert.equal((await a.call('lists', extra)).status, 400)
  }
  assert.equal(log.length, calls)
  await a.call('logout')
  assert.equal((await b.call('lists')).items.length, 1)
})

test('expired, denied, cancelled and invalid scans cannot become logins', async () => {
  const { env, options, log } = fixture()
  for (const [code, state] of [[800, 'expired'], [804, 'denied'], [0, 'denied']]) {
    const { call } = visitor(env, 'qq')
    await call('start')
    options.code = code
    assert.equal((await call('poll')).state, state)
    assert.equal((await call('lists')).state, 'expired')
  }
  const { call } = visitor(env, 'netease')
  await call('start')
  const length = log.length
  assert.equal((await call('cancel')).state, 'signedOut')
  assert.equal((await call('poll')).state, 'expired')
  assert.equal(log.length, length)
  for (const image of ['https://example.invalid', svg + encodeURIComponent('<script/>'), png]) {
    options.image = image
    assert.equal((await call('start')).status, 502)
  }
})

test('phone confirmation distinguishes a rejected QQ grant from genuine QR expiry', async () => {
  for (const [status, message, state, reason] of [
    [401, 'QQ 音乐授权未完成，请重新扫码', 'denied', 'authorization'],
    [401, '登录身份不一致，请重新扫码', 'denied', 'identity'],
    [401, 'AMETO_QQ_unverified', 'denied', 'unverified'],
    [401, 'AMETO_QQ_grant', 'denied', 'missingAuthorization'],
    [401, 'AMETO_QQ_page', 'denied', 'authorizationPage'],
    [401, 'AMETO_QQ_cancelled', 'denied', 'cancelled'],
    [401, 'AMETO_QQ_account', 'denied', 'account'],
    [401, 'AMETO_QQ_identity', 'denied', 'identity'],
    [401, 'AMETO_QQ_redirect', 'denied', 'redirect'],
    [401, 'AMETO_QQ_network', 'denied', 'network'],
    [401, 'AMETO_QQ_timeout', 'denied', 'timeout'],
    [401, 'AMETO_QQ_unexpected', 'denied', 'unexpected'],
    [401, 'AMETO_QQ_internal-only', 'denied', 'authorization'],
    [403, 'internal-only', 'denied', 'forbidden'],
    [400, '登录状态异常', 'denied', 'incomplete'],
    [400, '二维码已过期，请刷新', 'expired', undefined],
    [200, 'internal-only', 'denied', 'incomplete'],
  ]) {
    const { env, options, log } = fixture()
    const { call } = visitor(env, 'qq')
    await call('start')
    options.code = 802
    assert.equal((await call('poll')).state, 'confirm')
    Object.assign(options, { status, message })
    const response = await call('poll')
    assert.equal(response.state, state)
    assert.equal(response.reason, reason)
    assert.equal(response.message, undefined)
    assert.equal((await call('lists')).state, 'expired')
    assert.equal(log.length, 3)
    delete options.status
    options.code = 803
    assert.equal((await call('start')).state, 'waiting')
    assert.equal((await call('poll')).state, 'authorized')
    assert.equal((await call('lists')).items.length, 1)
  }
})

test('diagnostic categories never include provider strings and are confined to local QQ login', async () => {
  const local = 'http://127.0.0.1:5173'
  for (const [origin, provider, detail, expected] of [
    [local, 'qq', 'Q2211', 'Q2211'],
    [site, 'qq', 'Q2211', undefined],
    [local, 'netease', 'Q2211', undefined],
    [local, 'qq', 'Q9999', undefined],
    [local, 'qq', 'Q2211_internal-only', undefined],
  ]) {
    const { env, options } = fixture()
    const { call } = visitor(env, provider, origin)
    await call('start')
    Object.assign(options, { status: 401, message: 'AMETO_QQ_callbackTarget_' + detail })
    const result = await call('poll')
    assert.equal(result.state, 'denied')
    assert.equal(result.check, expected)
    assert.equal((await call('lists')).state, 'expired')
  }
})

test('a confirmed phone without a verified music session never loads a playlist', async () => {
  for (const provider of ['qq', 'netease']) {
    const { env, options, log } = fixture()
    const { call } = visitor(env, provider)
    for (const data of [
      {}, { token: 'internal-only' }, { user: { userId: 123 } },
      { token: 'null', user: { userId: 123 } }, { token: 'internal-only', user: { userId: 0 } },
    ]) {
      await call('start')
      options.pollReply = { code: '802' }
      assert.equal((await call('poll')).state, 'confirm')
      options.pollReply = { code: '803', data }
      const result = await call('poll')
      assert.equal(result.state, 'denied')
      assert.equal(result.reason, 'incomplete')
      assert.equal((await call('lists')).state, 'expired')
    }
    assert.ok(log.every(entry => entry.pathname.includes('/auth/qrcode')))
  }
})

test('a lost page session cannot be confused with a scan rejected by the platform', async () => {
  const { env, log } = fixture()
  const scan = await visitor(env, 'qq').call('start')
  const other = visitor(env, 'qq')
  const result = await other.call('poll', { session: scan.session })
  assert.equal(result.reason, 'interrupted')
  assert.equal(log.length, 1)
})

test('paging over foreign subscriptions, metadata mismatch and service errors fail safely', async () => {
  const { env, options } = fixture()
  const { call, login } = visitor(env, 'netease')
  await login()
  options.paged = true
  const first = await call('lists')
  assert.equal(first.next, 100)
  assert.deepEqual(first.items, [])
  const second = await call('lists', { offset: 100 })
  assert.equal(second.next, null)
  options.listId = '999'
  assert.equal((await call('tracks', { list: second.items[0].list })).status, 502)
  options.status = 429
  assert.equal((await call('lists')).status, 429)
  options.status = 401
  assert.equal((await call('lists')).state, 'expired')
  assert.equal((await call('status')).state, 'expired')
})

const callback = 'https://y.qq.com/cgi-bin/musicu.fcg'
function authorizationAttempt() {
  const start = new URL('https://graph.qq.com/oauth2.0/authorize')
  start.searchParams.set('client_id', 'test-application')
  start.searchParams.set('response_type', 'code')
  start.searchParams.set('redirect_uri', callback)
  return beginAuthorization(start.href)
}

function loginPage(start) {
  return new URL('/oauth2.0/show?which=Login&display=pc&' + new URL(start).search.slice(1), start)
}
function rejectedPage(start) {
  const login = loginPage(start)
  return new URL('/oauth2.0/show?which=error&display=pc&error=100010&' + login.search.slice(1), start)
}
const redirectTo = url => new Response(null, { status: 302, headers: { Location: url.href } })

test('the QQ setup check recognizes the bound 100010 response on /show without handling a music grant', async () => {
  const attempt = authorizationAttempt()
  const login = loginPage(attempt.url)
  const rejected = rejectedPage(attempt.url)
  const requests = []
  assert.equal(await rejectedBeforeScan(attempt, async (url, options) => {
    requests.push([url, options.credentials, options.redirect, options.headers, options.signal instanceof AbortSignal])
    return redirectTo(requests.length === 1 ? login : rejected)
  }), true)
  assert.deepEqual(requests, [attempt.url, login.href].map(url => [url, 'omit', 'manual', undefined, true]))
  assert.throws(() => validateHop(attempt, rejected, true), err =>
    err.ametoFailure === 'callbackRejected' && !err.ametoCheck && !err.message.includes(attempt.state))
  assert.equal(attempt.returned, false)
  for (const [name, value] of [
    ['state', 'unrelated'], ['client_id', 'other'], ['error', 'other'], ['response_type', 'token'],
    ['redirect_uri', 'https://example.invalid'], ['code', 'internal-only'], ['which', 'Confirm'],
  ]) {
    const other = new URL(rejected)
    other.searchParams.set(name, value)
    assert.equal(await rejectedBeforeScan(attempt, async () => redirectTo(other)), false)
    assert.throws(() => validateHop(attempt, other, true), err => err.ametoFailure !== 'callbackRejected')
  }
})

test('anonymous checks never fetch callbacks, unexpected pages or another origin and do not decide login', async () => {
  const attempt = authorizationAttempt()
  const login = loginPage(attempt.url)
  for (const next of [new URL(callback + '?code=internal-only&state=' + attempt.state),
    new URL(login.href.replace('graph.qq.com', 'graph.qq.com.invalid')),
    new URL(login.href.replace('/show?', '/other?')), new URL(login.href + '&state=other'),
    new URL(login.href + '&access_token=internal-only'), new URL(login.href + '#fragment')]) {
    const requests = []
    assert.equal(await rejectedBeforeScan(attempt, async url => {
      requests.push(url)
      return redirectTo(next)
    }), false)
    assert.deepEqual(requests, [attempt.url])
  }
  assert.equal(await rejectedBeforeScan(attempt, async () => { throw new Error('timeout') }), false)
  assert.equal(await rejectedBeforeScan(attempt, async () => new Response(null, { status: 503 })), false)
  assert.equal(attempt.returned, false)
})

// Simulate the previous private service contract for its isolated regression
// tests. Current Pages always sends a device and must never use this flow.
function legacyClient(local) {
  const env = local.settings()
  const service = env.AMETO_MUSICFORURL
  return { ...env, AMETO_MUSICFORURL: { fetch(url, init) {
    const headers = new Headers(init.headers)
    headers.delete('x-ameto-device')
    return service.fetch(url, { ...init, headers })
  } } }
}

test('packaged QQ setup rejects the invalid callback before requesting a QR and can recover on the next check', {
  skip: !existsSync('node_modules/.ameto-musicforurl/worker.mjs'),
}, async t => {
  let rejected = true
  const paths = []
  const states = new Set()
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input)
    paths.push(url.pathname)
    if (url.pathname === '/oauth2.0/authorize') {
      states.add(url.searchParams.get('state'))
      return redirectTo(loginPage(input))
    }
    if (url.pathname === '/oauth2.0/show') {
      const start = new URL('https://graph.qq.com/oauth2.0/authorize')
      for (const name of ['client_id', 'redirect_uri', 'response_type', 'state']) {
        start.searchParams.set(name, url.searchParams.get(name))
      }
      return rejected ? redirectTo(rejectedPage(start)) : new Response(null)
    }
    if (url.pathname === '/ptqrshow' && !rejected) {
      return new Response(Buffer.from(png.split(',')[1], 'base64'), {
        headers: { 'set-cookie': 'qrsig=scan-secret; Path=/; Secure' },
      })
    }
    throw new Error('Unexpected request ' + init.method)
  })
  const local = localMusicForUrl(process.cwd(), null)
  t.after(() => local.close())
  const env = legacyClient(local)
  const request = () => musicSession(new Request(site + '/api/ameto/music-session', { method: 'POST',
    headers: { origin: site, 'X-Ameto-Session': JSON.stringify({ provider: 'qq', action: 'start' }) },
  }), env)
  const refused = await request()
  assert.equal(refused.headers.has('set-cookie'), false)
  assert.deepEqual(await refused.json(), { state: 'denied', reason: 'callbackRejected' })
  assert.deepEqual(paths, ['/oauth2.0/authorize', '/oauth2.0/show'])
  rejected = false
  const retry = await request()
  assert.equal((await retry.json()).state, 'waiting')
  assert.ok(retry.headers.has('set-cookie'))
  assert.equal(states.size, 2)
  assert.deepEqual(paths.slice(2), ['/oauth2.0/authorize', '/oauth2.0/show', '/ptqrshow'])
})

test('web authorization accepts its own single callback and rejects unrelated or reused returns', () => {
  const a = authorizationAttempt()
  const b = authorizationAttempt()
  const target = new URL(callback + '?state=' + a.state + '&code=internal-only')
  const denied = err => ['callbackState', 'callbackTarget', 'callbackCode'].includes(err.ametoFailure) &&
    !err.message.includes('internal-only')
  assert.notEqual(a.state, b.state)
  assert.throws(() => checkReturn(b, target), denied)
  for (const href of [
    'http://y.qq.com/cgi-bin/musicu.fcg' + target.search,
    'https://y.qq.com.invalid/cgi-bin/musicu.fcg' + target.search,
    'https://example.invalid@y.qq.com/cgi-bin/musicu.fcg' + target.search,
    callback + '/other' + target.search,
    callback + '?state=' + a.state,
    callback + '?code=internal-only',
    target.href + '&code=duplicate',
    target.href + '&state=' + a.state,
    target.href + '#unexpected',
  ]) assert.throws(() => checkReturn(a, new URL(href)), denied)
  target.searchParams.set('next', 'https://example.invalid')
  target.searchParams.set('extension', 'synthetic')
  checkReturn(a, target)
  assert.deepEqual([...target.searchParams.keys()], ['state', 'code'])
  assert.throws(() => checkReturn(a, target), denied)
})

test('only an immediate provider return in passive metadata can continue a web confirmation', async () => {
  const html = html => new Response(html, { headers: { 'content-type': 'text/html; charset=UTF-8' } })
  const address = callback + '?state=test&code=internal-only'
  const meta = '<meta content="0;URL=' + address.replace('&', '&amp;') + '" http-equiv="refresh">'
  const head = '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">' + meta + '</head>'
  const pieces = [head.slice(0, 42), head.slice(42, 71), head.slice(71)]
  const stream = new ReadableStream({
    pull(controller) {
      if (pieces.length) controller.enqueue(new TextEncoder().encode(pieces.shift()))
      else controller.close()
    },
  })
  assert.equal(await webReturn(html(stream)), address)
  assert.equal(await webReturn(new Response(null, { headers: { Refresh: '0; URL="' + address + '"' } })), address)
  for (const body of [
    '<head><script>' + meta + '</script></head>',
    '<head><!--' + meta + '--></head>',
    '<head><template>' + meta + '</template></head>',
    '<head><title>' + meta + '</title></head>',
    '<head>' + meta + meta + '</head>',
    '<head>' + meta.replace('0;', '5;') + '</head>',
    '<head><base href="https://example.invalid">' + meta + '</head>',
    '<head></head><body><form>' + meta + '</form></body>',
    ' '.repeat(8192) + head,
  ]) assert.equal(await webReturn(html(body)), null)
  assert.equal(await webReturn(new Response(head)), null)
})

test('an intermediate authorization page cannot consume, change or replace the callback', () => {
  const attempt = authorizationAttempt()
  const intermediate = new URL('/oauth2.0/continue', attempt.url)
  intermediate.searchParams.set('state', attempt.state)
  validateHop(attempt, intermediate, false)
  assert.equal(attempt.returned, false)
  for (const href of [
    'https://graph.qq.com/unrelated',
    'https://graph.qq.com.invalid/oauth2.0/continue',
    'https://y.qq.com/oauth2.0/continue',
    '/oauth2.0/continue?client_id=unexpected',
    '/oauth2.0/continue?state=other',
    '/oauth2.0/continue?code=internal-only',
    '/oauth2.0/continue?redirect_uri=https://example.invalid',
    '/oauth2.0/continue?scope=extra',
  ]) assert.throws(() => validateHop(attempt, new URL(href, attempt.url), false), /did not complete/)
  assert.equal(attempt.returned, false)
  validateHop(attempt, new URL(callback + '?state=' + attempt.state + '&code=test'), false)
  assert.equal(attempt.returned, true)
  assert.throws(() => validateHop(attempt, intermediate, false), /did not complete/)
})

test('QQ mixed library excludes saved, system, foreign, ambiguous and duplicate entries before paging', () => {
  const mine = { tid: '701', dirName: '专注', dirId: 3, uin: 'o0009001', songNum: 12, picUrl: 'https://y.gtimg.cn/a.jpg' }
  const playlist = [
    null, 'not a list', { ...mine, uin: null }, { ...mine, tid: null },
    { ...mine, uin: '9002' }, { ...mine, creator: { uin: '9002' } },
    { ...mine, dirId: 201 }, { ...mine, dirType: 3 }, { ...mine, subscribed: true },
    { ...mine, orderTime: 123 }, { ...mine, owned: false }, { ...mine, dissid: '702' },
    { tid: '702', dirId: 3, name: '收藏', songnum: 23, orderTime: 123, uin: '9002' },
    mine, { ...mine, dirName: '重复' }, { ...mine, tid: '702', dirName: '学习' },
  ]
  for (const response of [
    { code: 200, playlist, more: true, total: 2000, nextFavoriteOffset: 1000 },
    { code: 0, data: { v_playlist: playlist, bFinish: false, total: 2000 } },
  ]) {
    const first = createdPage(response, '9001', 0, 1)
    assert.deepEqual(first, { playlists: [
      { id: '701', userId: '9001', name: '专注', trackCount: 12, cover: mine.picUrl },
    ], count: 2, hasMore: true })
    const last = createdPage(response, '9001', 1, 1)
    assert.deepEqual(last.playlists.map(x => x.name), ['学习'])
    assert.equal(last.hasMore, false)
    assert.deepEqual(createdPage(response, '9001', 2, 1).playlists, [])
  }
  assert.throws(() => createdPage({ code: 0, data: { uin: '9002', v_playlist: [mine] } }, '9001', 0, 100))
})

test('QQ detail requires a unique matching playlist and rejects provider denials or another owner', () => {
  const mine = { dissid: 701, uin: '9001', songlist: [] }
  const other = { dissid: 702, uin: '9002', songlist: [] }
  const detail = (cdlist, extra) => playlistDetail({ code: 0, cdlist, ...extra }, '9001', '701')
  assert.equal(detail([other, mine]), mine)
  assert.throws(() => detail([mine], { subcode: 4000 }))
  for (const list of [
    [], [other], [mine, mine], [{ ...mine, tid: '702' }], [{ ...mine, uin: 9002 }],
    [{ ...mine, songnum: 9 }], [{ ...mine, songlist: null }], [{ ...mine, dissid: null }],
  ]) assert.throws(() => detail(list))
})

// Exercise the actual packaged provider, SQLite session and self-only list
// endpoint offline. Every outbound request gets a synthetic response here.
test('packaged QQ flow handles padded decimal identities and still requires a matching music grant', {
  skip: !existsSync('node_modules/.ameto-musicforurl/worker.mjs'),
}, async t => {
  let account, confirmed, authorize, variant, listCalls = 0
  let checking, resume
  const pages = []
  const states = new Set()
  function mockHeader(body, cookie) {
    const response = new Response(body, { headers: { 'set-cookie': cookie } })
    if (variant === 'workerHeaders') {
      response.headers.getSetCookie = undefined
      response.headers.getAll = key => {
        assert.equal(key, 'Set-Cookie')
        return [cookie]
      }
    }
    return response
  }
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input)
    if (url.pathname === '/ptqrshow') {
      return mockHeader(Buffer.from(png.split(',')[1], 'base64'), 'qrsig=scan-secret-' + crypto.randomUUID() + '; Path=/; Secure')
    }
    if (url.pathname === '/ptqrlogin') {
      let callback = 'https://ssl.ptlogin2.graph.qq.com/check_sig?uin=' + encodeURIComponent(confirmed)
      if (variant === 'escaped') callback = callback.replace('?uin=', '?test=1\\x26uin\\u003d')
      if (variant === 'blocked') callback = 'https://example\\x2einvalid/check_sig'
      return mockHeader("ptuiCB('0','0','" + callback + "','0','OK','Test')",
        'uin=' + account + '; Domain=.qq.com; Path=/; Secure')
    }
    if (url.pathname === '/check_sig') {
      assert.equal(url.hostname, 'ssl.ptlogin2.graph.qq.com')
      assert.equal(url.searchParams.get('uin'), confirmed)
      return new Response('OK')
    }
    if (url.pathname === '/oauth2.0/authorize') {
      const state = url.searchParams.get('state')
      assert.match(state, /^[a-f0-9-]{36}$/)
      assert.equal(states.has(state), false)
      states.add(state)
      if (init.credentials === 'omit') return new Response(null)
      if (variant === 'rejected') return redirectTo(rejectedPage(input))
      const target = new URL(url.searchParams.get('redirect_uri'))
      target.searchParams.set('state', variant === 'stale' ? 'previous' : state)
      if (variant === 'cancelled') target.searchParams.set('error', 'access_denied')
      else if (variant === 'denied') target.searchParams.set('error', 'unauthorized_client')
      else if (variant !== 'noCode') target.searchParams.set('code', 'internal-only')
      if (variant === 'providerHttp') return new Response(null, { status: 503 })
      if (variant === 'webHandoff' || variant === 'noReturn') {
        return new Response(null, { headers: { Refresh: '0;url=/oauth2.0/continue?state=' + state } })
      }
      if (variant === 'handoff') {
        return new Response(null, { status: 302, headers: { location: 'https://ssl.ptlogin2.graph.qq.com/intermediate?state=' + state } })
      }
      if (variant === 'substitution') target.pathname = '/unexpected-path'
      if (variant === 'refresh') return new Response(null, { headers: { Refresh: '0; url=' + target.href } })
      if (variant === 'page' || variant === 'meta' || variant === 'stale' || variant === 'substitution') {
        const markup = variant === 'page' ? '<html><head></head><body><form>Confirm</form></body></html>'
          : '<html><head><meta http-equiv="refresh" content="0;url=' + target.href.replaceAll('&', '&amp;') + '"></head></html>'
        return new Response(markup, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
      }
      return new Response(null, { status: 302, headers: { location: target.href } })
    }
    if (url.pathname === '/oauth2.0/continue') {
      if (variant === 'noReturn') return new Response('<head></head><body>Confirm</body>', {
        headers: { 'Content-Type': 'text/html', 'Set-Cookie': 'qm_keyst=internal-only; Domain=.qq.com; Path=/; Secure' },
      })
      const redirect = callback + '?state=' + url.searchParams.get('state') + '&code=internal-only'
      return new Response(null, { status: 302, headers: { location: redirect } })
    }
    if (url.pathname === '/intermediate') {
      assert.equal(variant, 'handoff')
      const redirect = callback + '?code=internal-only&state=' + url.searchParams.get('state') + '&extra=discard'
      return new Response(null, { status: 302, headers: { location: redirect } })
    }
    if (url.hostname === 'y.qq.com' && url.pathname === '/cgi-bin/musicu.fcg') {
      assert.ok(states.has(url.searchParams.get('state')))
      assert.equal(url.searchParams.get('code'), 'internal-only')
      assert.equal(url.searchParams.size, 2)
      if (variant === 'callbackHttp') return new Response(null, { status: 403 })
      if (variant === 'handoff') return new Response(null, { status: 302, headers: { location: 'https://u.y.qq.com/complete' } })
      return authorize ? mockHeader('OK', 'qm_keyst=internal-only; Domain=.y.qq.com; Path=/; Secure') : new Response('OK')
    }
    if (url.pathname === '/complete') {
      assert.equal(variant, 'handoff')
      return mockHeader('OK', 'qm_keyst=internal-only; Domain=.y.qq.com; Path=/; Secure')
    }
    if (url.hostname === 'u.y.qq.com') {
      if (variant === 'profileDenied') return Response.json({ code: 4000 })
      if (variant === 'profileMismatch') return Response.json({ code: 0, req_0: { code: 0, data: {
        code: 0, map_userinfo: { '9001': { uin: 9002, nick: 'internal-only' } },
      } } })
      if (checking) {
        checking.resolve('checking')
        checking = undefined
        await resume.promise
      }
      return Response.json({ code: 0, req_0: { code: 0, data: {
        code: 0, map_userinfo: { '9001': { uin: variant === 'library' ? 'o0009001' : 9001, nick: 'Test' } },
      } } })
    }
    if (url.pathname.endsWith('/fcg_ucc_getcdinfo_byids_cp.fcg')) {
      assert.equal(init.redirect, 'manual')
      assert.equal(url.searchParams.get('disstid'), '701')
      const data = { dissid: '701', uin: '9001', songnum: 2, songlist: [
        { songid: 901, songmid: 'M101', songname: '雨天', singer: [{ name: '甲' }] },
        { id: '902', mid: 'M102', name: '晴天', singer: [{ name: '乙' }] },
      ] }
      if (variant === 'wrongDetail') return Response.json({ code: 0, cdlist: [{ ...data, dissid: '703' }] })
      if (variant === 'deniedDetail') return Response.json({ code: 0, subcode: 4000, cdlist: [data] })
      return Response.json({ code: 0, cdlist: [{ dissid: 702, uin: 9002, songlist: [] }, data] })
    }
    if (url.pathname.endsWith('/fcg_user_created_diss')) {
      assert.equal(url.searchParams.get('hostuin'), '9001')
      assert.equal(init.redirect, 'manual')
      assert.equal(url.searchParams.get('size'), '100')
      if (variant === 'paged') {
        const start = Number(url.searchParams.get('sin'))
        pages.push(start)
        const disslist = Array.from({ length: Math.min(100, 201 - start) }, (_, index) => ({
          tid: String(start + index + 700), diss_name: '清单' + (start + index), song_cnt: 4,
        }))
        if (start === 0) {
          disslist[0] = { tid: 0, dirid: '205', diss_name: 'internal-only' }
          disslist[1] = { tid: 144, uin: 9002, diss_name: 'internal-only' }
          disslist[2] = { tid: 145, creator: { uin: 9002 }, diss_name: 'internal-only' }
          disslist[3] = { tid: Number.MAX_SAFE_INTEGER + 1, diss_name: 'internal-only' }
        }
        return Response.json({ code: 0, data: { hostuin: 'o00009001', totoal: 201, disslist } })
      }
      if (variant === 'deniedLists') return Response.json({ code: 4000, data: { disslist: [] } })
      if (variant === 'refusedLists') return Response.json({ code: 0, subcode: 4000, data: { disslist: [] } })
      if (variant === 'library') return Response.json({ code: 200, more: true, total: 300, playlist: [
        { tid: '701', dirName: '本人歌单', dirId: 4, songNum: 2, uin: '9001' },
        { tid: '702', name: 'internal-only', dirId: 4, songnum: 16, orderTime: 123, uin: '9002' },
        { tid: '703', dirName: 'internal-only', dirId: 2, songNum: 10, uin: '9002' },
      ] })
      if (variant === 'filteredPage') {
        const first = url.searchParams.get('sin') === '0'
        return Response.json({ code: 0, data: { total: 101, disslist: first
          ? Array(100).fill({ tid: 702, uin: 9002, diss_name: 'internal-only' })
          : [{ tid: 701, uin: 9001, diss_name: '第二页' }] } })
      }
      if (variant === 'foreignLists') return Response.json({ code: 0, data: { hostuin: '9002', disslist: [] } })
      if (variant === 'emptyLists') return Response.json({ code: 0, data: { disslist: [], total: 0 } })
      listCalls++
      return Response.json({ code: 0, data: { disslist: [
        { tid: '701', diss_name: '自建歌单', song_cnt: 4 },
      ] } })
    }
    return assert.fail('Unexpected request in offline login test')
  })
  for (const [actual, expected, provided, reason, format] of [
    ['o0000009001', '9001', true, null],
    ['9001', '0000009001', true, null, 'workerHeaders'],
    ['o0000009002', '9001', true, 'identity'],
    ['o0000009001', '9001', false, 'missingAuthorization'],
    ['o0000009001', '9001', true, null, 'escaped'],
    ['9002', '9001', true, 'identity', 'escaped'],
    ['9001', '9001', false, 'authorizationPage', 'page'],
    ['9001', '9001', true, null, 'meta'],
    ['9001', '9001', true, null, 'refresh'],
    ['9001', '9001', false, 'missingAuthorization', 'meta'],
    ['9001', '9001', true, 'callbackState', 'stale'],
    ['9001', '9001', true, 'callbackTarget', 'substitution'],
    ['9001', '9001', true, null, 'handoff'],
    ['9001', '9001', true, null, 'webHandoff'],
    ['9001', '9001', true, 'authorizationPage', 'noReturn'],
    ['9001', '9001', true, 'callbackCode', 'noCode'],
    ['9001', '9001', true, 'providerDenied', 'denied'],
    ['9001', '9001', true, 'callbackRejected', 'rejected'],
    ['9001', '9001', true, 'providerHttp', 'providerHttp'],
    ['9001', '9001', true, 'callbackHttp', 'callbackHttp'],
    ['9001', '9001', true, 'cancelled', 'cancelled'],
    ['9001', '9001', true, 'redirect', 'blocked'],
    ['9001', '9001', true, null, 'paged'],
    ['9001', '9001', true, 'unverified', 'profileDenied'],
    ['9001', '9001', true, 'unverified', 'profileMismatch'],
    ['9001', '9001', true, null, 'library'],
    ['9001', '9001', true, null, 'cancelDuringCheck'],
    ['9001', '9001', true, null, 'concurrentPolls'],
    ['o0000000000', '9001', true, 'account'],
    ['o9x001', '9001', true, 'account'],
    ['9001', '9x001', true, 'identity'],
    ['9007199254740993', '9007199254740992', true, 'identity'],
  ]) {
    account = actual
    confirmed = expected
    authorize = provided
    variant = format
    const local = localMusicForUrl(process.cwd(), null)
    t.after(() => local.close())
    const { call, fork } = visitor(legacyClient(local), 'qq', 'http://127.0.0.1:5173')
    assert.equal((await call('start')).state, 'waiting')
    if (format === 'cancelDuringCheck' || format === 'concurrentPolls') {
      checking = Promise.withResolvers()
      resume = Promise.withResolvers()
      const first = fork().call('poll')
      const replay = fork()
      try {
        assert.equal(await Promise.race([checking.promise, first.then(result => result.state)]), 'checking')
        if (format === 'cancelDuringCheck') assert.equal((await call('cancel')).state, 'signedOut')
        else assert.equal((await call('poll')).state, 'authorized')
      } finally {
        resume.resolve()
      }
      assert.equal((await first).state, 'expired')
      assert.equal((await replay.call('poll')).state, 'expired')
      if (format === 'concurrentPolls') {
        variant = 'library'
        assert.equal((await call('lists')).items.length, 1)
        await call('logout')
      }
      continue
    }
    const polled = await call('poll')
    if (reason) {
      assert.equal(polled.state, 'denied')
      assert.equal(polled.reason, reason)
      if (format === 'substitution') assert.equal(polled.check, 'Q2211')
      if (format === 'stale') assert.equal(polled.check, 'Q2112')
      assert.equal((await call('lists')).state, 'expired')
    } else if (format === 'paged') {
      assert.equal(polled.state, 'authorized')
      const first = await call('lists')
      assert.equal(first.items.length, 96)
      assert.equal(first.items[0].title, '清单4')
      assert.equal(first.next, 100)
      const second = await call('lists', { offset: first.next })
      assert.equal(second.items.length, 100)
      assert.equal(second.items[0].title, '清单100')
      assert.equal(second.next, 200)
      const last = await call('lists', { offset: second.next })
      assert.deepEqual(last.items.map(item => item.title), ['清单200'])
      assert.equal(last.next, null)
      assert.deepEqual(pages, [0, 100, 200])
      for (variant of ['deniedLists', 'foreignLists', 'refusedLists']) {
        const failed = await call('lists')
        assert.equal(failed.status, 502)
        assert.equal(failed.items, undefined)
      }
      variant = 'emptyLists'
      const empty = await call('lists')
      assert.deepEqual(empty.items, [])
      assert.equal(empty.next, null)
      variant = 'filteredPage'
      const filtered = await call('lists')
      assert.deepEqual(filtered.items, [])
      assert.equal(filtered.next, 100)
      const remaining = await call('lists', { offset: filtered.next })
      assert.deepEqual(remaining.items.map(item => item.title), ['第二页'])
      assert.equal(remaining.next, null)
      assert.equal((await call('logout')).state, 'signedOut')
    } else if (format === 'library') {
      assert.equal(polled.state, 'authorized')
      const library = await call('lists')
      assert.deepEqual(library.items.map(item => item.title), ['本人歌单'])
      assert.equal(library.next, null)
      const list = library.items[0].list
      for (variant of ['wrongDetail', 'deniedDetail']) {
        const failed = await call('tracks', { list })
        assert.equal(failed.status, 502)
        assert.equal(failed.items, undefined)
      }
      variant = 'library'
      const tracks = await call('tracks', { list })
      assert.deepEqual(tracks.items, [
        { title: '雨天', artist: '甲', id: '901' },
        { title: '晴天', artist: '乙', id: '902' },
      ])
      assert.equal((await call('logout')).state, 'signedOut')
    } else {
      assert.equal(polled.state, 'authorized')
      const lists = await call('lists')
      assert.deepEqual(lists.items.map(item => item.title), ['自建歌单'])
      assert.equal((await call('logout')).state, 'signedOut')
    }
  }
  assert.equal(listCalls, 7)
})

const packaged = { skip: !existsSync('node_modules/.ameto-musicforurl/worker.mjs') }
const demoApp = JSON.stringify({ appId: '2000000001', packageName: 'test.ameto', appKey: 'privateFixture' })

// All calls originate in the packaged MusicForUrl Worker. Mock only Tencent's
// public OpenAPI boundary, including the two logical users and their QR grants.
function qplayFixture(t, settings = demoApp) {
  const local = localMusicForUrl(process.cwd(), settings)
  t.after(() => local.close())
  const options = { poll: 0 }
  const devices = new Map(), states = new Map(), approvals = new Map(), requests = [], failures = []
  const handle = async (input, init) => {
    const url = new URL(input)
    const p = url.searchParams
    const name = p.get('opi_cmd')
    const device = p.get('device_id')
    requests.push(name)
    assert.equal(url.origin + url.pathname, 'https://qplaycloud.y.qq.com/rpc_proxy/fcgi-bin/music_open_api.fcg')
    assert.equal(init.redirect, 'manual')
    assert.equal(init.credentials, 'omit')
    assert.equal(init.cache, 'no-store')
    assert.equal(new Headers(init.headers).has('cookie'), false)
    assert.equal(p.get('app_id'), '2000000001')
    assert.equal(p.get('client_ip'), '127.0.0.1')
    assert.match(device, /^[a-f0-9]{32}$/)
    assert.equal(p.has('app_key'), name === 'fcg_music_oauth_get_accesstoken.fcg')
    const signed = createHmac('sha256', 'privateFixture').update(url.search.slice(1) + '&cookie=').digest('hex')
    assert.equal(new Headers(init.headers).get('X-QYOPI-Sign'), signed)
    const reply = data => Response.json({ ret: 0, vcheck: 0, ...data })
    if (name === 'fcg_music_custom_sdk_get_qr_code.fcg') {
      const auth = JSON.parse(p.get('qqmusic_encrypt_auth'))
      assert.equal(p.get('qqmusic_open_appid'), p.get('app_id'))
      assert.equal(p.get('qqmusic_package_name'), 'test.ameto')
      assert.deepEqual(Object.keys(auth).sort(), ['response_type', 'state'])
      assert.equal(auth.response_type, 'code')
      assert.match(auth.state, /^\d{10}$/)
      if (!devices.has(device)) devices.set(device, devices.size + 1)
      const code = 'scan-secret-' + crypto.randomUUID()
      states.set(code, { device, state: auth.state, account: options.account ?? devices.get(device) })
      if (options.http === 302) return Response.redirect('https://untrusted.invalid', 302)
      if (options.http) return Response.json({ msg: 'internal-only' }, { status: options.http })
      return reply({
        auth_code: code, qrcode_expire_second: options.qrLifetime ?? 600, support_type: 7,
        sdk_qr_code: 'https://developer.y.qq.com/openid/1/?q=example', ...options.start,
      })
    }
    assert.ok(devices.has(device))
    if (name === 'fcg_music_custom_qrcode_auth_poll.fcg') {
      assert.equal(p.get('qqmusic_openid_appId'), p.get('app_id'))
      const scan = states.get(p.get('qqmusic_openid_authCode'))
      assert.equal(scan.device, device)
      assert.equal(scan.state, p.get('state'))
      const code = 'privateFixture-code-' + crypto.randomUUID()
      if (!options.poll) approvals.set(code, scan)
      return reply({ ret: options.poll, encryptString: code, ...options.pollExtra })
    }
    if (name === 'fcg_music_oauth_get_accesstoken.fcg') {
      assert.equal(p.get('cmd'), 'getToken')
      assert.equal(p.get('app_key'), 'privateFixture')
      const approval = approvals.get(p.get('code'))
      assert.equal(approval.device, device)
      approvals.delete(p.get('code'))
      const user = approval.account
      return reply({ encryptString: JSON.stringify({
        qqmusic_access_token: 'privateFixture-access-' + user, qqmusic_open_id: 'privateFixture-id-' + user,
        qqmusic_refresh_token: 'privateFixture-refresh', expireTime: Math.floor(Date.now() / 1000) + 86400,
        ...options.token,
      }) })
    }
    const user = Number(/^privateFixture-id-(\d+)$/.exec(p.get('qqmusic_open_id'))?.[1])
    assert.ok(user)
    assert.equal(p.get('login_type'), '6')
    assert.equal(p.get('qqmusic_open_id'), 'privateFixture-id-' + user)
    assert.equal(p.get('qqmusic_access_token'), 'privateFixture-access-' + user)
    if (options.paused) {
      options.paused.resolve('verifying')
      await options.resume.promise
    }
    if (name === 'fcg_music_custom_get_songlist_self.fcg') {
      return reply({ data: [
        { diss_id: 41, diss_name: '我喜欢' }, { diss_id: 42, diss_name: '默认列表' },
        { diss_id: 43, diss_name: 'internal-only', owner_flag: 0 },
        { diss_id: 500 + user, diss_name: '自建' + user, song_num: '51' },
        { diss_id: 500 + user, diss_name: '重复记录' },
      ], ...options.library })
    }
    assert.equal(name, 'fcg_music_custom_get_songlist_detail.fcg')
    assert.equal(p.get('dissid'), String(500 + user))
    assert.equal(p.get('page_size'), '25')
    const page = Number(p.get('page'))
    return reply({ diss_id: 500 + user, owner_flag: 1, total_num: 51, has_more: Number(page < 2),
      song_list: Array.from({ length: page < 2 ? 25 : 1 }, (_, i) => ({
        song_name: '曲目' + (page * 25 + i + 1), singer_name: '歌手' + user, song_id: 800 + i,
      })), ...options.detail })
  }
  t.mock.method(globalThis, 'fetch', async (...args) => {
    try { return await handle(...args) } catch (error) { failures.push(error); throw error }
  })
  t.after(() => { if (failures.length) throw failures[0] })
  return { options, devices, requests, client: () => visitor(local.settings(), 'qq') }
}

test('QPlay QR login verifies self access, separates visitors and reads only their paged track metadata', packaged, async t => {
  const { options, client, devices } = qplayFixture(t)
  const a = client(), b = client()
  const qr = await a.call('start')
  assert.equal(qr.state, 'waiting')
  assert.equal(qr.expiresIn, 120)
  assert.match(qr.image, /^data:image\/gif;base64,/)
  assert.equal(qr.qr, undefined)
  options.poll = -11
  assert.equal((await a.call('poll')).state, 'waiting')
  options.poll = -19
  assert.equal((await a.call('poll')).state, 'confirm')
  options.poll = 0
  const login = await a.call('poll')
  assert.equal(login.state, 'authorized')
  assert.ok(login.expiresIn > 14390 && login.expiresIn <= 14400)
  await b.login()
  const [first, second] = await Promise.all([a.call('lists'), b.call('lists')])
  assert.deepEqual(first.items.map(x => x.title), ['自建1'])
  assert.deepEqual(second.items.map(x => x.title), ['自建2'])
  assert.equal(first.items[0].count, 51)
  const list = first.items[0].list
  assert.equal((await b.call('tracks', { list })).status, 400)
  const songs = await a.call('tracks', { list })
  assert.equal(songs.items.length, 50)
  assert.equal(songs.next, 50)
  assert.deepEqual(songs.items[0], { title: '曲目1', artist: '歌手1', id: '' })
  const last = await a.call('tracks', { list, offset: 50 })
  assert.equal(last.next, null)
  assert.deepEqual(last.items.map(x => x.title), ['曲目51'])
  for (options.detail of [{ diss_id: 502 }, { owner_flag: 0 }, { owner_flag: true },
    { ret: 100403 }, { song_list: [], has_more: 0, total_num: 1 }]) {
    assert.equal((await a.call('tracks', { list })).status, 502)
  }
  assert.equal((await a.call('logout')).state, 'signedOut')
  assert.equal((await b.call('lists')).items[0].title, '自建2')
  await a.login()
  assert.equal(devices.size, 2)
  assert.equal((await a.call('tracks', { list })).status, 400)
})

test('QPlay keeps independent authorizations for one account on two devices', packaged, async t => {
  const { options, client, devices } = qplayFixture(t)
  options.account = 7
  const a = client(), b = client()
  await Promise.all([a.login(), b.login()])
  assert.equal(devices.size, 2)
  const pages = await Promise.all([a.call('lists'), b.call('lists')])
  assert.deepEqual(pages.map(p => p.state), ['authorized', 'authorized'])
  assert.deepEqual(pages.map(p => p.items.map(x => x.title)), [['自建7'], ['自建7']])
  const [first, second] = pages.map(p => p.items[0])
  assert.notEqual(first.key, second.key)
  assert.equal((await a.call('tracks', { list: second.list })).status, 400)
  assert.equal((await b.call('tracks', { list: first.list })).status, 400)
  const previous = a.fork()
  assert.equal((await a.call('logout')).state, 'signedOut')
  assert.equal((await previous.call('lists')).state, 'expired')
  assert.equal((await b.call('tracks', { list: second.list })).items[0].artist, '歌手7')
})

test('QPlay binds an account to the confirmed scan, not to a shared browser or IP', packaged, async t => {
  const { options, client, devices } = qplayFixture(t)
  const a = client()
  options.account = 23
  await a.login()
  const first = (await a.call('lists')).items[0]
  const b = a.fork()
  options.account = 42
  await b.login()
  assert.equal(devices.size, 1)
  assert.equal((await a.call('lists')).items[0].title, '自建23')
  const second = (await b.call('lists')).items[0]
  assert.equal(second.title, '自建42')
  assert.equal((await b.call('tracks', { list: first.list })).status, 400)
  assert.equal((await a.call('tracks', { list: second.list })).status, 400)
  await b.call('logout')
  assert.equal((await a.call('tracks', { list: first.list })).items[0].artist, '歌手23')
})

test('QPlay ties out-of-order confirmations to the right browser and authorizes no visitor-supplied UID', packaged, async t => {
  const { options, client, requests } = qplayFixture(t)
  const a = client(), b = client()
  options.account = 33
  const first = await a.call('start')
  options.account = 74
  const second = await b.call('start')
  assert.notEqual(first.session, second.session)
  const before = requests.length
  assert.equal((await b.fork().call('poll', { session: first.session })).state, 'expired')
  assert.equal(requests.length, before)
  assert.equal((await b.call('poll')).state, 'authorized')
  assert.equal((await a.call('poll')).state, 'authorized')
  const restored = await a.fork().call('status')
  assert.equal(restored.state, 'authorized')
  assert.equal(restored.service, 'musicforurl')
  assert.equal((await a.call('lists', { userId: '74' })).status, 400)
  assert.equal((await b.call('lists', { ownerId: '33' })).status, 400)
  const [left, right] = await Promise.all([a.call('lists'), b.call('lists')])
  assert.deepEqual(left.items.map(item => item.title), ['自建33'])
  assert.deepEqual(right.items.map(item => item.title), ['自建74'])
  assert.equal((await b.call('tracks', { list: left.items[0].list })).status, 400)
  const [one, two] = await Promise.all([a.call('tracks', { list: left.items[0].list }),
    b.call('tracks', { list: right.items[0].list })])
  assert.deepEqual([...new Set(one.items.map(item => item.artist))], ['歌手33'])
  assert.deepEqual([...new Set(two.items.map(item => item.artist))], ['歌手74'])
})

for (const action of ['lists', 'tracks']) {
  test('QPlay logout invalidates restored tabs and pending ' + action, packaged, async t => {
    const { options, client, requests } = qplayFixture(t)
    const a = client()
    await a.login()
    const entry = (await a.call('lists')).items[0]
    const restored = a.fork()
    options.paused = Promise.withResolvers()
    options.resume = Promise.withResolvers()
    const pending = a.fork().call(action, action === 'tracks' ? { list: entry.list } : {})
    try {
      assert.equal(await Promise.race([options.paused.promise, pending.then(x => x.state)]), 'verifying')
      assert.equal((await a.call('logout')).state, 'signedOut')
    } finally {
      options.resume.resolve()
    }
    const page = await pending
    const before = requests.length
    const status = await restored.call('status')
    assert.deepEqual([page.state, status.state], ['expired', 'expired'])
    assert.equal(page.items, undefined)
    assert.equal(requests.length, before)
  })
}

test('QPlay logout during a reload leaves another listener active', packaged, async t => {
  const { options, client, requests } = qplayFixture(t)
  const a = client(), b = client()
  await Promise.all([a.login(), b.login()])
  const otherList = (await b.call('lists')).items[0]
  options.paused = Promise.withResolvers()
  options.resume = Promise.withResolvers()
  const pending = a.fork().call('lists')
  const other = b.call('lists')
  try {
    assert.equal(await Promise.race([options.paused.promise, pending.then(x => x.state)]), 'verifying')
    assert.equal((await a.call('logout')).state, 'signedOut')
  } finally {
    options.resume.resolve()
  }
  const [page, active] = await Promise.all([pending, other])
  const before = requests.length
  const status = await b.call('status')
  assert.deepEqual([page.state, status.state], ['expired', 'authorized'])
  assert.equal(page.items, undefined)
  assert.equal(active.items[0].key, otherList.key)
  assert.equal(requests.length, before)
})

test('QPlay distinguishes expired, cancelled and denied QR confirmations', packaged, async t => {
  const { options, client } = qplayFixture(t)
  for (const [code, state, reason] of [
    [-10, 'expired'], [-14, 'denied', 'cancelled'], [-18, 'denied', 'cancelled'], [27, 'denied', 'providerDenied'],
  ]) {
    options.poll = code
    const a = client()
    assert.equal((await a.call('start')).state, 'waiting')
    const result = await a.call('poll')
    assert.equal(result.state, state)
    assert.equal(result.reason, reason)
    assert.equal((await a.call('lists')).state, 'expired')
  }
})

test('QPlay confirmation requires a valid identity and self-library access', packaged, async t => {
  const { options, client } = qplayFixture(t)
  for (const [field, value, reason] of [
    ['pollExtra', { state: 'other' }, 'callbackState'], ['token', { expireTime: 1 }, 'unverified'],
    ['token', { qqmusic_open_id: '' }, 'unverified'], ['token', { qqmusic_open_appid: 'other' }, 'unverified'],
    ['library', { ret: 100403 }, 'libraryDenied'], ['library', { data: null }, 'libraryDenied'],
    ['library', { vcheck: 1 }, 'providerDenied'], ['library', { qqmusic_open_id: 'other' }, 'identity'],
    ['library', { data: [{ id: 'bad-field' }] }, 'libraryDenied'],
  ]) {
    options[field] = value
    const v = client()
    assert.equal((await v.call('start')).state, 'waiting')
    const retry = v.fork()
    const result = await v.call('poll')
    assert.equal(result.state, 'denied')
    assert.equal(result.reason, reason)
    assert.equal((await retry.call('poll')).state, 'expired')
    assert.equal((await v.call('lists')).state, 'expired')
    delete options[field]
  }
  options.library = { data: [] }
  const valid = client()
  await valid.login()
  assert.deepEqual((await valid.call('lists')).items, [])
  options.library = { vcheck: 1 }
  assert.equal((await valid.call('lists')).state, 'expired')
})

test('QPlay cancellation wins during account verification, with only one grant exchange', packaged, async t => {
  const { options, client, requests } = qplayFixture(t)
  const a = client()
  options.qrLifetime = 60
  assert.equal((await a.call('start')).expiresIn, 60)
  options.paused = Promise.withResolvers()
  options.resume = Promise.withResolvers()
  const pending = a.fork().call('poll')
  try {
    assert.equal(await Promise.race([options.paused.promise, pending.then(x => x.state)]), 'verifying')
    assert.equal((await a.fork().call('poll')).state, 'expired')
    assert.equal((await a.call('cancel')).state, 'signedOut')
  } finally {
    options.resume.resolve()
  }
  assert.equal((await pending).state, 'expired')
  assert.equal(requests.filter(x => x === 'fcg_music_oauth_get_accesstoken.fcg').length, 1)
})

test('QPlay refuses an incomplete application without contacting a provider or falling back', packaged, async t => {
  const { client, requests } = qplayFixture(t, '{}')
  const start = await client().call('start')
  assert.equal(start.state, 'denied')
  assert.equal(start.reason, 'applicationRequired')
  assert.equal(start.image, undefined)
  assert.equal(requests.length, 0)
})

test('an unconfigured site never offers an unrelated application QR or starts a provider request', packaged, async t => {
  const { client, requests } = qplayFixture(t, null)
  const start = await client().call('start')
  assert.deepEqual(start, { status: 200, state: 'denied', reason: 'applicationRequired' })
  assert.equal(requests.length, 0)
})

test('QPlay rejects unsafe QR data, shortens lifetime, and distinguishes application rejection', packaged, async t => {
  const { options, client } = qplayFixture(t)
  options.http = 302
  assert.equal((await client().call('start')).status, 502)
  options.http = 403
  assert.equal((await client().call('start')).reason, 'applicationRejected')
  delete options.http
  options.start = { ret: -8000001 }
  assert.equal((await client().call('start')).reason, 'applicationRejected')
  for (options.start of [{ sdk_qr_code: 'https://developer.y.qq.com.evil.invalid/openid/1/?id=1' },
    { sdk_qr_code: 'https://evil.invalid@developer.y.qq.com/openid/1/' },
    { sdk_qr_code: 'https://developer.y.qq.com/unrelated' }, { support_type: 1 }, { qrcode_expire_second: 0 }]) {
    const start = await client().call('start')
    assert.equal(start.status, 502)
    assert.equal(start.session, undefined)
  }
})

test('private Worker has no public login, search, export or media routes', {
  skip: !existsSync('node_modules/.ameto-musicforurl/worker.mjs'),
}, async t => {
  const local = localMusicForUrl(process.cwd())
  t.after(() => local.close())
  const worker = local.settings().AMETO_MUSICFORURL
  for (const path of ['/api/search', '/api/auth/login/cookie', '/api/playlist/generate',
    '/api/player/media/1', '/api/player/resolve/1', '/api/player/playlist?platform=qq&id=1&grant=x',
    '/api/auth/qrcode?extra=1', '/api/kugou/auth/qrcode', '/api/qq/playlist/user?uid=123',
    '/api/qq/auth/qrcode/cancel', '/api/auth/qrcode/cancel', '/api/qq/auth/status', '/api/auth/status',
    '/api/qq/auth/status?userId=123']) {
    assert.equal((await worker.fetch('https://ameto-music.internal' + path, {})).status, 404)
  }
  for (const path of ['/api/qq/auth/qrcode/cancel?key=x', '/api/auth/qrcode/cancel']) {
    assert.equal((await worker.fetch('https://ameto-music.internal' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    })).status, 404)
  }
  assert.equal((await worker.fetch('https://ameto-music.internal/api/playlist/user?offset=0&limit=100', {})).status, 401)
})
