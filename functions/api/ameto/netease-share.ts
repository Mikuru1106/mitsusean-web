// A 163cn.tv share is a redirect. Resolve only the public resource type and ID.
// Do not forward cookies, follow a redirect, request audio or return tracking data.
const allowedHosts = new Set(['music.163.com', 'y.music.163.com', 'm.music.163.com'])

function reply(status: number, url?: string) {
  return Response.json(url ? { url } : {}, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

export async function neteaseShare(method: string | undefined, tag: unknown, send = fetch) {
  if (method !== 'POST') return reply(405)
  if (typeof tag !== 'string' || !/^[a-zA-Z0-9_-]{2,100}$/.test(tag)) return reply(400)
  try {
    const upstream = await send('https://163cn.tv/' + tag, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(4500),
    })
    const location = upstream.headers.get('location')
    if (!location || ![301, 302, 303, 307, 308].includes(upstream.status)) return reply(422)
    const target = new URL(location, 'https://163cn.tv/')
    if (!allowedHosts.has(target.hostname) || !/^https?:$/.test(target.protocol) ||
        target.port || target.username || target.password) return reply(422)
    const route = target.hash.startsWith('#/') ? new URL(target.origin + target.hash.slice(1)) : target
    const match = route.pathname.match(/^\/(?:m\/)?(song|playlist|album|program)(?:\/(\d+))?\/?$/)
    const id = route.searchParams.get('id') || match?.[2]
    if (!match || !id || !/^[1-9]\d{0,19}$/.test(id)) return reply(422)
    return reply(200, 'https://music.163.com/#/' + match[1] + '?id=' + id)
  } catch {
    return reply(502)
  }
}

export function onRequest({ request }: { request: Request }) {
  return neteaseShare(request.method, request.headers.get('X-Ameto-Share'))
}
