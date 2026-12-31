// Part of this site's MusicForUrl QQ adapter. No extra service or browser
// extension. Only follow a return that the provider has already issued.
const HEAD_LIMIT = 8192
const RESPONSE_LIMIT_MS = 2000
const MUSIC_CALLBACK = 'https://y.qq.com/cgi-bin/musicu.fcg'

function failed(reason) {
  return Object.assign(new Error('QQ authorization did not complete'), { ametoFailure: reason })
}

function beginAuthorization(upstreamUrl) {
  const url = new URL(upstreamUrl)
  const callback = url.searchParams.getAll('redirect_uri')
  if (url.origin !== 'https://graph.qq.com' || url.pathname !== '/oauth2.0/authorize' ||
      url.username || url.password || url.hash || url.searchParams.getAll('response_type').length !== 1 ||
      url.searchParams.get('response_type') !== 'code' || callback.length !== 1 ||
      callback[0] !== MUSIC_CALLBACK) throw failed('redirect')
  const state = crypto.randomUUID()
  url.searchParams.set('state', state)
  return { url: url.href, state, returned: false }
}

// An error on the provider's own /show route is not a callback. In particular
// QQ may prepend which=error to the parameters of the original which=Login
// page. This classification can only stop a request, never authorize it.
function sameAuthorizationPage(attempt, target) {
  if (attempt.returned || target.origin !== 'https://graph.qq.com' ||
      target.pathname !== '/oauth2.0/show' || target.username || target.password || target.hash) return false
  const params = target.searchParams
  if (['code', 'id_token', 'access_token'].some(name => params.has(name))) return false
  const start = new URL(attempt.url).searchParams
  return ['client_id', 'redirect_uri', 'response_type', 'state'].every(name =>
    start.getAll(name).length === 1 && params.getAll(name).length === 1 &&
    params.get(name) === start.get(name)) && params.get('state') === attempt.state
}

function callbackRejected(attempt, target) {
  const params = target.searchParams
  const pages = params.getAll('which')
  return params.getAll('error').length === 1 && params.get('error') === '100010' &&
    pages[0] === 'error' && (pages.length === 1 || (pages.length === 2 && pages[1] === 'Login')) &&
    sameAuthorizationPage(attempt, target)
}

// Ask only the anonymous provider pages, never send a visitor cookie, never
// follow a callback or read a body. Only a specific, bound rejection is
// conclusive. A timeout or a changed page leaves the normal QR checks intact.
async function rejectedBeforeScan(attempt, send = fetch) {
  try {
    const signal = AbortSignal.timeout(2500)
    let current = new URL(attempt.url)
    for (let hop = 0; hop < 2; hop++) {
      const response = await send(current.href, { credentials: 'omit', redirect: 'manual', signal })
      void response.body?.cancel().catch(() => {})
      if (![301, 302, 303, 307, 308].includes(response.status)) break
      const location = response.headers.get('location')
      if (!location) break
      const next = new URL(location, current)
      if (callbackRejected(attempt, next)) return true
      const params = next.searchParams
      if (!sameAuthorizationPage(attempt, next) || params.has('error') ||
          params.getAll('which').length !== 1 || params.get('which') !== 'Login') break
      current = next
    }
  } catch { /* the real authorization is still mandatory */ }
  return false
}

// Accept only an immediate return to the configured callback.
// Do not evaluate an expression, execute scripts, post forms or relay the page.
function immediateRefresh(value) {
  if (!value || value.length > HEAD_LIMIT) return null
  const match = /^\s*0(?:\.0+)?\s*;\s*url\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'<>]+))\s*$/i.exec(value)
  return match ? match[1] || match[2] || match[3] : null
}

// Deliberately accept a small, inert HTML subset. Stop at the first unknown
// construct. Text in a comment, script, template or attribute is not a tag.
function headRedirect(head) {
  let source = head.trimStart().replace(/^<!doctype\s+html\s*>\s*/i, '')
  source = source.replace(/^<html(?:\s+lang\s*=\s*["'][a-z0-9-]+["'])?\s*>\s*/i, '')
  source = source.replace(/^<head\s*>\s*/i, '')
  let target = null
  while (source.length) {
    if (/^<\/head\s*>/i.test(source)) return target
    const title = /^<title\s*>[^<>]*<\/title\s*>\s*/i.exec(source)
    if (title) { source = source.slice(title[0].length); continue }
    const meta = /^<meta\s+([^<>]{1,4096}?)\/?>\s*/i.exec(source)
    if (!meta) return null
    source = source.slice(meta[0].length)
    let rest = meta[1].trim()
    const attributes = new Map()
    while (rest.length) {
      const attr = /^([a-z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+))(?:\s+|$)/i.exec(rest)
      if (!attr || attributes.has(attr[1].toLowerCase())) return null
      attributes.set(attr[1].toLowerCase(), attr[2] ?? attr[3] ?? attr[4])
      rest = rest.slice(attr[0].length)
    }
    if (attributes.get('http-equiv')?.toLowerCase() !== 'refresh') continue
    if (target || attributes.size !== 2) return null
    const content = attributes.get('content')?.replace(/&(?:amp|#38|#x26);/gi, '&')
    target = immediateRefresh(content)
    if (!target) return null
  }
  return null
}

async function readHead(response) {
  if (!response.body) return null
  const reader = response.body.getReader()
  let timer
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(failed('timeout')), RESPONSE_LIMIT_MS)
  })
  try {
    const bytes = new Uint8Array(HEAD_LIMIT)
    let size = 0
    while (size < HEAD_LIMIT) {
      const { done, value } = await Promise.race([reader.read(), deadline])
      if (done || !value?.length) return null
      const part = value.subarray(0, HEAD_LIMIT - size)
      bytes.set(part, size)
      size += part.length
      const head = new TextDecoder().decode(bytes.subarray(0, size))
      const close = /<\/head\s*>/i.exec(head)
      if (close) return headRedirect(head.slice(0, close.index + close[0].length))
      if (/<(?:script|form|body|iframe|template|style)\b/i.test(head)) return null
    }
    return null
  } finally {
    clearTimeout(timer)
    void reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

async function webReturn(response) {
  if (response.status !== 200) return null
  if (response.headers.has('refresh')) return immediateRefresh(response.headers.get('refresh'))
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  return type === 'text/html' ? readHead(response) : null
}

// Validate before the next request. Never use state or code as login proof.
// The provider must still establish the account-bound music session.
function checkReturn(attempt, target) {
  const params = target.searchParams
  if (target.href.split('?')[0] !== MUSIC_CALLBACK || target.hash ||
      target.username || target.password) throw failed('callbackTarget')
  if (attempt.returned || params.getAll('state').length !== 1 ||
      params.get('state') !== attempt.state) throw failed('callbackState')
  if (params.has('error')) throw failed(params.get('error') === 'access_denied' ? 'cancelled' : 'providerDenied')
  if (params.getAll('code').length !== 1 || !/^[\x21-\x7e]{1,1024}$/.test(params.get('code'))) {
    throw failed('callbackCode')
  }
  // RFC 6749 §4.1.2. Ignore unrecognized fields. Forward only the original
  // code and state to the exact callback, never a nested URL or extra fields.
  for (const name of [...params.keys()]) {
    if (name !== 'state' && name !== 'code') params.delete(name)
  }
  attempt.returned = true
}

// The upstream HTTPS/domain check is applied before this function. A move
// within the login service does not consume the one permitted OAuth return.
function validateDestination(attempt, target, httpRedirect) {
  const params = target.searchParams
  if (params.has('error') && callbackRejected(attempt, target)) throw failed('callbackRejected')
  if (params.has('code') || params.has('error') || target.href.split('?')[0] === MUSIC_CALLBACK) {
    return checkReturn(attempt, target)
  }
  if (target.protocol !== 'https:' || target.username || target.password || target.port || target.hash ||
      params.has('access_token') || params.has('id_token')) throw failed('callbackTarget')
  if (!httpRedirect) {
    // A page can refresh into another step inside the same authorization
    // service. This is never the return itself, and cannot authorize a user.
    const start = new URL(attempt.url)
    if (attempt.returned || target.origin !== start.origin || !target.pathname.startsWith('/oauth2.0/')) {
      throw failed('callbackTarget')
    }
    for (const field of ['client_id', 'redirect_uri', 'state', 'response_type', 'scope']) {
      if (params.has(field) && (params.getAll(field).length !== 1 || params.get(field) !== start.searchParams.get(field))) {
        throw failed(field === 'state' ? 'callbackState' : 'callbackTarget')
      }
    }
    return
  }
  const allowed = attempt.returned ? ['y.qq.com', 'u.y.qq.com']
    : ['graph.qq.com', 'ssl.ptlogin2.graph.qq.com', 'ssl.ptlogin2.qq.com']
  if (!allowed.includes(target.hostname)) throw failed('callbackTarget')
}

// A fixed, low-cardinality diagnostic helps distinguish a rejected interstitial
// from an invalid return. Never include strings from the destination, even its
// path, or send a URL, account, code, grant or browser data to the caller.
function validateHop(attempt, target, httpRedirect) {
  try {
    validateDestination(attempt, target, httpRedirect)
  } catch (error) {
    if (!['callbackTarget', 'callbackCode', 'callbackState'].includes(error.ametoFailure)) throw error
    const phase = attempt.returned ? 3 : httpRedirect ? 1 : 2
    const site = target.href.split('?')[0] === MUSIC_CALLBACK ? 1
      : target.hostname === 'y.qq.com' ? 2
      : target.hostname === 'u.y.qq.com' ? 3
      : target.hostname === 'graph.qq.com' ? (target.pathname.startsWith('/oauth2.0/') ? 4 : 5)
      : 6
    const params = target.searchParams
    const fields = params.has('error') ? 2 : params.has('code') ? 1 : 0
    const kind = target.hash ? fields + 3 : fields
    const binding = !params.has('state') ? 0
      : params.getAll('state').length === 1 && params.get('state') === attempt.state ? 1 : 2
    error.ametoCheck = 'Q' + phase + site + kind + binding
    throw error
  }
}

module.exports = { beginAuthorization, checkReturn, rejectedBeforeScan, validateHop, webReturn }
