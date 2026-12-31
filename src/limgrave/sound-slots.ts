// Store binary clips outside the small localStorage quota used by run saves.
import { callIds, isCall, type Call } from './voice-cues.ts'
import death from './reliquary/elden-ring-death.mp3'
import parry from './reliquary/elden-ring-parry.mp3'
import riposte from './reliquary/elden-ring-critical-hit.mp3'
import grace from './reliquary/lost-grace-discovered.mp3'
import keyItem from './reliquary/new-key-item.mp3'
import location from './reliquary/new-location.mp3'
import crimson from './reliquary/flask-of-crimson-tears.mp3'
import item from './reliquary/new-item.mp3'
import shatter from './reliquary/elden-ring-loss-of-balance.mp3'
import victory from './reliquary/elden-ring-victory-sounds.mp3'

// Keep the supplied MP3s intact. Match levels and timing at playback.
export const supplied = {
  grace: { url: grace, gain: 0.45, offset: 0.065, delay: 0 },
  location: { url: location, gain: 0.32, offset: 0.041, delay: 0.06 },
  keyItem: { url: keyItem, gain: 0.5, offset: 0.098, delay: 0 },
  item: { url: item, gain: 0.51, offset: 0.117, delay: 0 },
  crimson: { url: crimson, gain: 0.38, offset: 0.055, delay: 0 },
  shatter: { url: shatter, gain: 0.44, offset: 0.031, delay: 0 },
  death: { url: death, gain: 3.42, offset: 0, delay: 0.73 },
  parry: { url: parry, gain: 0.74, offset: 0.107, delay: 0 },
  // The hit starts just after the wind-up. Let the full impact ring out.
  riposte: { url: riposte, gain: 0.74, offset: 0.39, delay: 0 },
  victory: { url: victory, gain: 0.49, offset: 0, delay: 0.24 },
}
export const cueNames = {
  death: ['死亡', '法环 · 死亡'],
  parry: ['弹反', '法环 · 弹反'],
  riposte: ['处决', '致命一击 · 刺入'],
  release: ['拔刀', '致命一击 · 抽刃'],
  shatter: ['削韧', '法环 · 失去平衡'],
  victory: ['胜利', '法环 · 首领胜利'],
} as const
export type SoundId = keyof typeof supplied
export const isSound = (s: string): s is SoundId => Object.hasOwn(supplied, s)
export type Cue = keyof typeof cueNames
export const cueIds = Object.keys(cueNames) as Cue[]
export const isCue = (s: string): s is Cue => Object.hasOwn(cueNames, s)
export type AudioSlot = Cue | Call
const oldKey = 'maid.limgrave.v3.death-clip'

function identicalAudio(a: AudioBuffer, b: AudioBuffer) {
  if (a.length !== b.length || a.sampleRate !== b.sampleRate || a.numberOfChannels !== b.numberOfChannels)
    return false
  for (let channel = 0; channel < a.numberOfChannels; channel++) {
    const x = a.getChannelData(channel), y = b.getChannelData(channel)
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false
  }
  return true
}

function storage() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('maid.limgrave.audio', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('clips')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => resolve(req.result)
  })
}

export class SoundSlots {
  private db?: Promise<IDBDatabase>
  private revisions = new Map<AudioSlot, number>()
  private originals = new Map<SoundId, AudioBuffer>()
  private failed = new Set<SoundId | Cue>()
  private fullRiposte = false
  // Restore and preload may finish in either order. Keep the user's slot and
  // its saved bytes intact, but mark the exact full take for the built-in cut.
  private checkRiposte() {
    const take = this.originals.get('riposte'), local = this.clips.get('riposte')
    this.fullRiposte = !!take && !!local && identicalAudio(take, local)
  }
  original(id: SoundId) {
    return this.originals.get(id)
  }
  included(id: SoundId) {
    if (id === 'riposte' && this.fullRiposte) return this.clips.get(id)
    return isCue(id) && this.clips.has(id) ? undefined : this.originals.get(id)
  }
  async preload(ctx: AudioContext) {
    await Promise.all(
      (Object.keys(supplied) as (keyof typeof supplied)[]).map(async (id) => {
        try {
          const response = await fetch(supplied[id].url)
          if (!response.ok) throw Error('audio unavailable')
          const decoded = await ctx.decodeAudioData(await response.arrayBuffer())
          this.originals.set(id, decoded)
          if (id === 'riposte') this.checkRiposte()
        } catch {
          this.failed.add(id)
        }
      }),
    )
  }
  private clips = new Map<AudioSlot, AudioBuffer>()
  private session = new Set<AudioSlot>()
  private connection() {
    return (this.db ??= storage())
  }
  get(id: AudioSlot) {
    return this.clips.get(id)
  }
  label(id: AudioSlot) {
    const clip = this.get(id)
    if (!clip && isCall(id)) return '待导入 · ' + id + '.mp3'
    if (!clip && id === 'release') return '内置混音 · 抽刃'
    if (clip && id === 'release') return (this.session.has(id) ? '本次有效' : '已使用本地音效') + ' · 自定义录音 · ' + clip.duration.toFixed(1) + ' 秒'
    if (!clip && isCue(id)) return this.failed.has(id) ? '读取失败 · 备用音效' : '内置 · ' + cueNames[id][1]
    return (this.session.has(id) ? '本次有效' : '已使用本地音效') + ' · ' + clip!.duration.toFixed(1) + ' 秒'
  }
  private async read(id: AudioSlot) {
    try {
      const db = await this.connection()
      const bytes = await new Promise<ArrayBuffer | null | undefined>((resolve, reject) => {
        const r = db.transaction('clips').objectStore('clips').get(id)
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
      if (bytes !== undefined) return bytes
    } catch {
      /* Some browsers restrict database access for single files. */
    }
    if (id === 'death') {
      const s = localStorage.getItem(oldKey)
      if (s) return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer
    }
  }
  async restore(ctx: AudioContext) {
    await Promise.all(
      [...cueIds, ...callIds].map(async (id) => {
        try {
          const bytes = await this.read(id)
          if (!bytes || this.revisions.has(id)) return
          const decoded = await ctx.decodeAudioData(bytes)
          if (!this.revisions.has(id) && decoded.duration > 0 && decoded.duration <= 12) {
            this.clips.set(id, decoded)
            if (id === 'riposte') this.checkRiposte()
          }
        } catch {
          /* A broken file must not interfere with other sounds. */
        }
      }),
    )
  }
  async change(id: AudioSlot, ctx: AudioContext | undefined, file?: File) {
    const rev = (this.revisions.get(id) ?? 0) + 1
    this.revisions.set(id, rev)
    let bytes: ArrayBuffer | null = null
    if (file) {
      if (!ctx) throw Error('浏览器不支持音频解码')
      if (file.size > 2097152) throw Error('请选择不超过 2 MB 的音效')
      bytes = await file.arrayBuffer()
      const buf = await ctx.decodeAudioData(bytes.slice(0)).catch(() => undefined)
      if (!buf?.duration || buf.duration > 12) throw Error('请选择 12 秒以内的可播放音频')
      if (this.revisions.get(id) !== rev) return ''
      this.clips.set(id, buf)
    } else this.clips.delete(id)
    if (id === 'riposte') this.checkRiposte()
    try {
      const db = await this.connection()
      if (this.revisions.get(id) !== rev) return ''
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('clips', 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        tx.objectStore('clips').put(bytes, id)
      })
      if (this.revisions.get(id) !== rev) return ''
      this.session.delete(id)
      if (id === 'death')
        try {
          localStorage.removeItem(oldKey)
        } catch {}
    } catch {
      this.session.add(id)
      return file ? '本次有效 · 浏览器存储不可用' : '本次已恢复默认 · 未保存'
    }
    return file ? this.label(id) : isCall(id) ? '已清除 · ' + id : '已恢复内置 · ' + cueNames[id][1]
  }
}
