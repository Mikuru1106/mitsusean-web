// Kept for previously saved public QQ playlist shares. It has no account or
// profile lookup. Authenticated lists are always served by music-session.
function reply(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
const text = (value: unknown) => typeof value === 'string'
  ? value.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim().slice(0, 160) : ''
type Row = Record<string, unknown>
const rows = (v: unknown): Row[] => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []
const numeric = (x: unknown) => typeof x === 'string' && /^[1-9]\d{0,19}$/.test(x)
export async function musicLibrary(method: string | undefined, value: unknown, send = fetch) {
  if (method !== 'POST') return reply({}, 405)
  const invalid = () => reply({ message: '请使用有效的 QQ 音乐歌单。' }, 400)
  if (typeof value !== 'string' || value.length > 180) return invalid()
  let query
  try { query = JSON.parse(value) } catch { return invalid() }
  if (query?.provider !== 'qq' || query.kind !== 'tracks' || !numeric(query.id)) return invalid()
  const id = query.id
  try {
    const response = await send('https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg?type=1&json=1&utf8=1&onlysong=0&format=json&disstid=' + id, {
      headers: { Referer: 'https://y.qq.com/n/ryqq/playlist/' + id, Accept: 'application/json' },
      redirect: 'manual', signal: AbortSignal.timeout(7000),
    })
    if (!response.ok || /^(?:audio|video|image)\//i.test(response.headers.get('content-type') || '') ||
        Number(response.headers.get('content-length')) > 12 * 1024 * 1024) throw new Error('Unexpected metadata response')
    const payload = await response.json() as Row
    const list = rows(payload.cdlist)[0]
    if (payload.code !== 0 || !list || !(list.dir_show === 1 || list.dir_show === '1') ||
        String(list.disstid) !== id || !Array.isArray(list.songlist)) {
      return reply({ message: '平台未开放这份歌单的曲目。' }, 422)
    }
    const items = rows(list.songlist).filter(song => numeric(String(song.songid))).map(song => ({
      id: String(song.songid), title: text(song.songname) || '未命名单曲',
      artist: rows(song.singer).map(s => text(s.name)).filter(Boolean).join(' / ').slice(0, 160),
    }))
    return reply({ provider: 'qq', id, items, title: text(list.dissname), total: Number(list.total_song_num ?? list.songnum) || 0 })
  } catch {
    return reply({ message: '音乐平台暂时没有响应，请稍后重试。' }, 502)
  }
}

export function onRequest({ request }: { request: Request }) {
  return musicLibrary(request.method, request.headers.get('X-Ameto-Library'))
}
