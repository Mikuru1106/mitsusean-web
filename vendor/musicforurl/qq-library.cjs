// QQ metadata only. The caller gets the owner from an already verified session.
'use strict'

const ok = value => value === 0 || value === '0'
const present = value => value !== undefined && value !== null

function account(value) {
  if (value == null || value === '') return ''
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) return 'invalid'
  const digits = /^o?([0-9]{1,20})$/.exec(String(value))
  return digits && digits[1].replace(/^0+/, '') || 'invalid'
}

function decimalId(value) {
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) return ''
  return /^[1-9]\d{0,19}$/.test(String(value)) ? String(value) : ''
}

function matchesOwner(row, owner, scoped) {
  const values = [row.uin, row.userId, row.creator?.uin, row.creator?.userId, row.creator?.id].filter(present)
  return (scoped || values.length > 0) && values.every(value => account(value) === owner)
}

function createdRows(rows, owner, legacy, scoped) {
  const result = []
  const seen = new Set()
  for (const row of rows) {
    const id = decimalId(row?.tid)
    if (!id || seen.has(id) || !matchesOwner(row, owner, scoped)) continue
    if (present(row.dissid) && decimalId(row.dissid) !== id) continue
    // Folia's merged library also carries dirId on subscriptions. Only
    // created entries have dirName. A directory number is never a playlist ID.
    if (!legacy && (typeof row.dirName !== 'string' || !row.dirName.trim())) continue
    if (present(row.orderTime) || row.owned === false || row.subscribed || row.isFavorite) continue
    if (present(row.dirType) && !ok(row.dirType)) continue
    const dir = row.dirId ?? row.dirid
    if (present(dir) && (!decimalId(dir) || Number(dir) >= 200)) continue
    seen.add(id)
    result.push({
      id, userId: owner,
      name: row.diss_name || row.dirName || '',
      cover: row.diss_cover || row.bigpicUrl || row.picUrl || '',
      trackCount: row.song_cnt ?? row.songNum ?? 0,
    })
  }
  return result
}

function createdPage(response, owner, offset, limit) {
  const page = response?.data
  const legacy = Array.isArray(page?.disslist)
  const merged = Array.isArray(response?.playlist)
  const rows = legacy ? page.disslist : merged ? response.playlist : page?.v_playlist
  const hosts = [response?.hostuin, response?.hostUin, page?.hostuin, page?.hostUin, page?.uin].filter(present)
  if (!decimalId(owner) || !Array.isArray(rows) ||
      !(merged ? response.code === 200 : ok(response.code)) ||
      [response.subcode, page?.code, page?.subcode].some(code => present(code) && !ok(code)) ||
      hosts.some(host => account(host) !== owner)) {
    throw new Error('Invalid QQ library response')
  }
  if (!legacy) {
    // All created entries are in the first batch. The upstream continuation
    // and total can include only favorites, so page the verified subset here.
    const items = createdRows(rows, owner, false, hosts.length > 0)
    return { playlists: items.slice(offset, offset + limit), count: items.length, hasMore: offset + limit < items.length }
  }

  // This older endpoint is scoped to the scanned user's created lists.
  // Advance by source positions, including entries discarded by filtering.
  const raw = rows.slice(0, limit)
  const playlists = createdRows(raw, owner, true, true)
  const end = offset + raw.length
  const total = Number(page.totoal ?? page.total ?? NaN)
  const count = Number.isSafeInteger(total) && total >= end ? total : end + Number(raw.length === limit)
  return { playlists, hasMore: raw.length === limit && end < count, count }
}

function playlistDetail(response, owner, requested) {
  if (!decimalId(owner) || !decimalId(requested) || !ok(response?.code) ||
      (present(response.subcode) && !ok(response.subcode)) || !Array.isArray(response.cdlist)) {
    throw new Error('Invalid QQ playlist response')
  }
  const matches = response.cdlist.filter(item => {
    const ids = [item?.dissid, item?.disstid, item?.tid].filter(present)
    return ids.length > 0 && ids.every(id => decimalId(id) === requested)
  })
  const item = matches[0]
  if (matches.length !== 1 || !matchesOwner(item, owner, true) ||
      !Array.isArray(item.songlist) || (!item.songlist.length && Number(item.songnum ?? item.total_song_num) > 0)) {
    throw new Error('Unexpected QQ playlist detail')
  }
  return item
}

module.exports = { account, decimalId, createdPage, playlistDetail }
