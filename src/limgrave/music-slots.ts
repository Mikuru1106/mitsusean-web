import type { Run } from './game.ts'
import { place } from './routes.ts'

// Recordings stay in this browser, outside journey saves. The regular score
// remains playable while the selected region's replacement is being decoded.
export const areas = {
  hall: '圆桌厅堂',
  limgrave: '宁姆格福',
  castle: '史东薇尔城',
  depths: '地下与洞窟',
  battle: '普通遭遇',
  gaol: '封印监牢',
  sentinel: '1-1 大树守卫',
  captain: '1-2 葛瑞克骑士',
  omen: '1-3 玛尔基特',
  spirit: '1-4 地下树灵',
  lord: '1-5 葛瑞克',
} as const
type Boss = 'sentinel' | 'captain' | 'omen' | 'spirit' | 'lord'
export type Theme = keyof typeof areas | `${Boss}_rage`
export const themes: [Theme, string][] = []
for (const [key, name] of Object.entries(areas)) {
  if (name.startsWith('1-')) {
    themes.push([key as Boss, name + ' · 一阶段'], [`${key as Boss}_rage`, name + ' · 二阶段'])
  } else themes.push([key as Theme, name])
}

export function areaTheme(g: Run, song: string | undefined): Theme | undefined {
  if (!song || song === 'embers') return
  if (g.gaolActive) return 'gaol'
  if (song === 'watch' || song === 'fire') {
    const boss: Boss = g.floor === place.moor ? 'sentinel' : g.floor === place.bridge ? 'omen'
      : g.floor === place.depths ? 'spirit' : g.floor === place.lens ? 'lord' : 'captain'
    return song === 'fire' ? `${boss}_rage` : boss
  }
  if (song === 'rush') return 'battle'
  if (g.floor === place.home) return 'hall'
  if (g.room.terrain === 'grotto') return 'depths'
  return g.layer >= 3 && g.room.terrain !== 'meadow' ? 'castle' : 'limgrave'
}

export class MusicSlots {
  private readonly db: Promise<IDBDatabase | undefined>
  private readonly files = new Map<Theme, Blob>()
  private readonly saved = new Set<string>()
  // Don't decode an entire soundtrack when the loading screen opens.
  private cached?: { id: Theme; clip: AudioBuffer }
  private pending = new Map<Theme, Promise<AudioBuffer | undefined>>()
  readonly ready: Promise<void>
  constructor() {
    this.db = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('maid.limgrave.music', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('music')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    }).catch(() => undefined)
    this.ready = this.db.then(async db => {
      if (!db) return
      const ids = await new Promise<IDBValidKey[]>((resolve, reject) => {
        const req = db.transaction('music').objectStore('music').getAllKeys()
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      ids.forEach(id => this.saved.add(String(id)))
    }).catch(() => {})
  }
  has(id: Theme) {
    return this.saved.has(id) || this.files.has(id)
  }
  label(id: Theme) {
    return this.files.has(id) ? '本次有效' : this.saved.has(id) ? '本地配乐' : '内置配乐'
  }
  private async read(id: Theme) {
    const db = await this.db
    if (!db || this.files.has(id)) return this.files.get(id)
    return new Promise<Blob | undefined>((resolve, reject) => {
      const req = db.transaction('music').objectStore('music').get(id)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  }
  async load(id: Theme, ctx: AudioContext) {
    if (!this.has(id)) return
    if (this.cached?.id === id) return this.cached.clip
    let loading = this.pending.get(id)
    if (!loading) {
      loading = this.read(id).then(async blob => {
        if (!blob) return
        const clip = await ctx.decodeAudioData(await blob.arrayBuffer())
        if (this.pending.get(id) === loading) this.cached = { id, clip }
        return clip
      }).catch(() => undefined).finally(() => {
        if (this.pending.get(id) === loading) this.pending.delete(id)
      })
      this.pending.set(id, loading)
    }
    return loading
  }
  async change(id: Theme, ctx: AudioContext, file?: File) {
    await this.ready
    let clip: AudioBuffer | undefined
    if (file) {
      if (file.size > 20 * 1024 * 1024) throw Error('请选择 20 MB 以内的配乐')
      clip = await ctx.decodeAudioData(await file.arrayBuffer()).catch(() => undefined)
      if (!clip?.duration || clip.duration > 600) throw Error('请选择 10 分钟以内的可播放音频')
    }
    const db = await this.db
    let stored = false
    if (db) {
      stored = await new Promise<boolean>((resolve, reject) => {
        const tx = db.transaction('music', 'readwrite')
        tx.oncomplete = () => resolve(true)
        tx.onabort = () => reject(tx.error)
        const store = tx.objectStore('music')
        if (file) store.put(file, id)
        else store.delete(id)
      }).catch(() => false)
    }
    this.pending.delete(id)
    this.files.delete(id)
    this.saved.delete(id)
    if (file && clip) {
      if (stored) this.saved.add(id)
      else this.files.set(id, file)
      this.cached = { id, clip }
    } else if (this.cached?.id === id) this.cached = undefined
    return stored ? this.label(id) : file ? '仅本次有效，浏览器未保存' : '本次已恢复，浏览器未保存'
  }
}
