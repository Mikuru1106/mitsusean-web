import rush from './reliquary/rush.mp3'
import watch from './reliquary/watch.mp3'
import fire from './reliquary/fire.mp3'
import rain from './reliquary/rain.mp3'
import embers from './reliquary/embers.mp3'
import { near } from './tale'
import type { Run } from './game'
import { MusicSlots, areaTheme, type Theme } from './music-slots'

type Song = 'night' | 'rush' | 'watch' | 'fire' | 'rain' | 'embers' | 'hearth'
type Layer = { src: AudioBufferSourceNode; gate: GainNode; start: number; offset: number; encounter?: object }

// Soft draught and short, irregular bursts of resin. Render just once on
// the first visit. The companion's music can stop without silencing the fire.
function campfire() {
  const rate = 24000
  const audio = new AudioBuffer({ numberOfChannels: 1, sampleRate: rate, length: rate * 14 })
  const samples = audio.getChannelData(0)
  let seed = 37
  const noise = () => ((seed = Math.imul(seed, 16807) >>> 0) / 2147483648) - 1
  let low = 0, wind = 0, grit = 0, pop = 0, decay = 0, next = 1100
  for (let i = 0; i < samples.length; i++) {
    const white = noise()
    low += 0.055 * (white - low)
    wind += 0.013 * (low - wind)
    if (i >= next) {
      const size = noise() ** 4
      pop = 0.005 + size * 0.047
      decay = 0.979 + size * 0.017
      next = i + 490 + Math.floor(12700 * noise() ** 2)
    }
    grit += 0.43 * (white - grit)
    const fade = Math.min(1, i / 1200, (samples.length - 1 - i) / 1200)
    samples[i] = fade * (grit * (0.0012 + pop) + (low - wind) * (0.023 + 0.005 * Math.cos(i / 6285)))
    pop *= decay
  }
  return audio
}

function scene(g: Run): Song | undefined {
  if (
    g.hp <= 0 ||
    g.collapse ||
    g.inVictory ||
    g.phase === 'passage' ||
    g.phase === 'won' ||
    g.phase === 'lost'
  )
    return
  if (g.room.special === 'merchant') return g.phase === 'shop' || near(g) ? undefined : 'embers'
  if (!g.hot) return 'night'
  if (g.shield && g.graft < 2.48) return
  const boss = g.enemies.find((e) => e.hp > 0 && (e.captain || e.kind === 'king' || e.kind === 'sentry'))
  return boss ? (boss.rage ? 'fire' : 'watch') : 'rush'
}

// One loop per audible layer. Scheduling on the audio clock keeps a stutter
// in the renderer from causing a missed transition or a click at the seam.
export class Score {
  private pool = new Map<Song, AudioBuffer>()
  private active = new Map<Song, Layer>()
  readonly recordings = new MusicSlots()
  private area?: Theme
  private encounter?: object
  private override?: AudioBuffer
  private revision = 0
  private paused?: { clip: AudioBuffer; offset: number }
  private position = new Map<Theme, number>()
  private song: Song | undefined = 'night'
  private wet = false
  private camp = false
  private enabled = false
  // Keep the small ensemble's place through brief encounters and menus.
  // Restart boss music deliberately when a new encounter begins.
  private explorationPosition = 0
  private fiddlePosition = 0
  // Playback, rather than frame rate, determines direction changes of the bow.
  get fiddleTime() {
    const live = this.active.get('embers')
    return live?.src.buffer
      ? (live.offset + Math.max(0, this.ctx.currentTime - live.start)) % live.src.buffer.duration
      : this.pool.has('embers') ? this.fiddlePosition : undefined
  }
  private levels = { night: 0.86, rush: 0.72, watch: 0.84, fire: 0.85, rain: 0.58, embers: 1.36, hearth: 0.77 }
  readonly loaded: Promise<void>
  private ctx: AudioContext
  private music: GainNode
  private effects: GainNode
  constructor(ctx: AudioContext, music: GainNode, effects: GainNode, night: string) {
    this.ctx = ctx
    this.music = music
    this.effects = effects
    const assets = { night, rush, watch, fire, rain, embers }
    this.loaded = Promise.all([
      this.recordings.ready.then(() => this.replace()),
      ...(Object.keys(assets) as (keyof typeof assets)[]).map(async (key) => {
        try {
          const response = await fetch(assets[key])
          if (!response.ok) return
          this.pool.set(key, await ctx.decodeAudioData(await response.arrayBuffer()))
          this.update()
        } catch {
          /* Losing a loop should never block a fight. */
        }
      }),
    ]).then(() => {})
  }
  private async replace() {
    const id = this.area
    const revision = ++this.revision
    this.override = undefined
    if (id && this.recordings.has(id)) {
      const buffer = await this.recordings.load(id, this.ctx)
      if (revision !== this.revision) return
      this.override = buffer
    }
    this.update()
  }
  async change(id: Theme, file?: File) {
    const label = await this.recordings.change(id, this.ctx, file)
    this.position.delete(id)
    if (id === this.area) {
      this.paused = undefined
      await this.replace()
    }
    return label
  }
  async sample(id: Theme) {
    await this.loaded
    const local = await this.recordings.load(id, this.ctx)
    const key: Song = id.endsWith('_rage') ? 'fire'
      : id === 'battle' || id === 'gaol' ? 'rush'
      : ['limgrave', 'depths', 'castle', 'hall'].includes(id) ? 'night' : 'watch'
    return { audio: local ?? this.pool.get(key), level: this.levels[key] }
  }
  follow(g: Run, wet: boolean) {
    const song = scene(g)
    const area = areaTheme(g, song)
    const encounter = song === 'watch' || song === 'fire'
      ? g.enemies.find(e => e.hp > 0 && (e.captain || e.kind === 'king' || e.kind === 'sentry'))
      : song === 'rush' ? g.room : undefined
    wet = wet && g.hp > 0 && g.phase !== 'passage' && g.phase !== 'won'
    const camp = g.room.special === 'merchant' && g.hp > 0 && (g.phase === 'play' || g.phase === 'shop')
    const changed = song !== this.song || this.area !== area || this.encounter !== encounter
    if (!changed && this.wet === wet && camp === this.camp) return
    if (changed) {
      this.paused = undefined
      if (this.override && this.area && this.song === 'night') {
        const loop = this.active.get('night')
        if (loop) this.position.set(this.area, this.progress(loop))
      }
      this.area = area
      this.encounter = encounter
    }
    this.song = song
    this.wet = wet
    this.camp = camp
    if (changed) void this.replace()
    else this.update()
  }
  private progress(loop: Layer) {
    return (loop.offset + Math.max(0, this.ctx.currentTime - loop.start)) % (loop.src.buffer?.duration ?? 1)
  }
  enable(on: boolean) {
    if (this.enabled === on) return
    if (!on && this.song) {
      const loop = this.active.get(this.song)
      if (loop?.src.buffer) this.paused = { clip: loop.src.buffer, offset: this.progress(loop) }
    }
    this.enabled = on
    this.update()
  }
  private update() {
    const ctx = this.ctx,
      now = ctx.currentTime
    const desired = this.enabled ? this.song : undefined
    const drizzle = this.enabled && this.wet
    const hearth = this.enabled && this.camp
    if (hearth && !this.pool.has('hearth')) this.pool.set('hearth', campfire())
    for (const [key, { src, gate, start, offset, encounter }] of this.active) {
      if ((key === desired && encounter === this.encounter && src.buffer === (this.override ?? this.pool.get(key))) ||
          (key === 'rain' && drizzle) || (key === 'hearth' && hearth)) continue
      if (key === 'night' && src.buffer === this.pool.get('night') && src.buffer?.duration) {
        this.explorationPosition = (offset + Math.max(0, now - start)) % src.buffer.duration
      }
      if (key === 'embers') this.fiddlePosition = this.fiddleTime ?? this.fiddlePosition
      const fade = !this.enabled ? 0.026 : key === 'rain' ? 0.29 : !desired ? 0.079 : 0.24
      gate.gain.setTargetAtTime(0, now, fade)
      src.stop(now + fade * 6)
      this.active.delete(key)
    }
    const start = (key: Song) => {
      const custom = key === desired ? this.override : undefined
      const buf = custom ?? this.pool.get(key)
      if (!buf || this.active.has(key)) return
      const src = ctx.createBufferSource(),
        gate = ctx.createGain()
      src.buffer = buf
      src.loop = true
      gate.gain.value = 0
      src.connect(gate).connect(key === 'rain' || key === 'hearth' ? this.effects : this.music)
      src.onended = () => {
        src.disconnect()
        gate.disconnect()
      }
      const offset = this.paused?.clip === buf ? this.paused.offset :
        key === 'night' ? (custom && this.area ? this.position.get(this.area) ?? 0 : this.explorationPosition)
        : key === 'embers' ? this.fiddlePosition : 0
      if (key === desired) this.paused = undefined
      src.start(now, offset)
      gate.gain.setTargetAtTime(this.levels[key], now, key === 'night' || key === 'rain' ? 0.37 : 0.195)
      this.active.set(key, { src, gate, start: now, offset, encounter: this.encounter })
    }
    if (desired) start(desired)
    if (drizzle) start('rain')
    if (hearth) start('hearth')
  }
}
