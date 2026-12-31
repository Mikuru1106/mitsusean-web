import { accents, pullLead, thrust, withdrawAt } from './finisher.ts'
import extraction from './reliquary/withdraw.wav'
import foley from './reliquary/steel.wav'
import echoFile from './reliquary/echoes.wav'
import { echoes, voiceMix, type Voice } from './timbre.ts'
import { Score } from './adaptive.ts'
import { captions, calls, isCall, priority, type Call } from './voice-cues.ts'
import type { Theme } from './music-slots.ts'
import type { Run } from './game.ts'
import { SoundSlots, isCue, isSound, supplied, type AudioSlot, type SoundId } from './sound-slots.ts'
const clips = {
  blade: [0.0, 0.365],
  hit: [0.365011, 0.43],
  skewer: [0.795011, 0.64],
  parry: [1.435011, 0.92],
  wall: [2.355011, 1.12],
  weight: [3.475011, 1.09],
  tear: [4.565011, 0.71],
  crush: [5.275011, 1.11],
} as const
type Clip = keyof typeof clips

export type Effect =
  | Voice
  | SoundId
  | 'bleed'
  | 'bloodblade'
  | 'commit'
  | (typeof accents)[number][1]
  | 'release'
  | 'oath'
  | 'summon'
  | 'glint'
  | 'rake'
  | 'thrust'
  | 'wave'
  | 'rustle'
  | 'lever'
  | 'tick'
  | 'clack'
  | 'door'
  | 'bell'
  | 'warn'
  | 'thunder'
  | 'equip'
  | 'chest'
  | 'drawBow'
  | 'bow'
  | 'ready'
  | 'motor'
  | 'throw'
  | 'draw'
  | 'slash'
  | 'clang'
  | 'scrape'
  | 'slice'
  | 'select'
  | 'confirm'
  | 'shot'
  | 'scatter'
  | 'roll'
  | 'reload'
  | 'hit'
  | 'hurt'
  | 'kill'
  | 'coin'
  | 'shock'
  | 'break'
  | 'enemy'
  | 'clear'
  | 'win'
  | 'buckler'
  | 'smith'
  | 'boss'
  | 'roar'
  | 'jaw'
  | 'cinder'
  | 'lob'
  | 'jet'
  | 'hammer'
  | 'stone'
  | 'bladeWind'
  | 'windup'
  | 'sheathe'
  | 'cutAir'
  | 'rush'
  | 'cutHeavy'
  | 'guard'
  | 'evade'
  | 'gilt'
  | 'hammerRaise'
  | 'scuff'
  | 'stepStone'
  | 'stepGrass'
  | 'snap'
  | 'steel'
  | 'uncork'
  | 'impact'
  | 'ballista'
  | 'hoofbeat'
  | 'bridle'
  | 'shieldLift'
  | 'shieldGlint'
  | 'shieldCrash'
  | 'raiseGuard'
  | 'discardShield'
  | 'cane'
  | 'holyEdge'
  | 'rootSink'
  | 'rootCrack'
  | 'rootBurst'
  | 'galeWind'

interface Mixer {
  context: AudioContext
  effects: GainNode
  incidental: GainNode
  voices: GainNode
  speechDucking: GainNode
  music: GainNode
  noise: AudioBuffer
  bank?: AudioBuffer
  echoes?: AudioBuffer
  withdrawal?: AudioBuffer
  duck: GainNode
  score?: Score
}

function createMixer(): Mixer {
  const context = new AudioContext({ latencyHint: 'interactive' })
  const effects = context.createGain()
  const incidental = context.createGain()
  incidental.connect(effects)
  const voices = context.createGain()
  const speechDucking = context.createGain()
  const music = context.createGain()
  music.gain.value = 0
  const duck = context.createGain()
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -7.2
  limiter.ratio.value = 8
  limiter.knee.value = 5
  limiter.attack.value = 0.002
  limiter.release.value = 0.126
  const output = context.createGain()
  output.gain.value = 0.87
  music.connect(duck).connect(speechDucking).connect(limiter)
  voices.connect(limiter)
  effects.connect(limiter)
  limiter.connect(output).connect(context.destination)

  // Short, filtered bursts use different offsets in the same mono noise buffer.
  const noise = context.createBuffer(1, 3 * context.sampleRate, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return { context, effects, incidental, voices, speechDucking, music, noise, duck }
}

const clamp = (value: number) => Math.max(0, Math.min(1, value || 0))
export const audioDefaults = { voice: 0.83, captions: true, pullStart: 0, pullGain: 100, pullTail: 1620 }

export class GameAudio {
  private trackURL?: string
  constructor(trackURL?: string) {
    this.trackURL = trackURL
  }
  private mixer?: Mixer
  private musicVolume = 0.5
  private effectsVolume = 0.75
  private voiceVolume = audioDefaults.voice
  private tuning = { ...audioDefaults }
  private caption?: HTMLElement
  private captionTimer?: number
  private captionRank = 3
  private demo?: AudioBufferSourceNode
  private demoGain = 1
  private playing = false
  private lastPlay = new Map<Effect, number>()

  readonly slots = new SoundSlots()
  private loaded = Promise.resolve()
  private preview?: GainNode
  private serial = 0
  private playingClip = new Map<SoundId | 'release', AudioBufferSourceNode>()
  // Keep a second, independent envelope for interruptions. Cancelling the
  // programmed tail itself could jump back to full volume mid-fade.
  private liveGates = new Map<SoundId | 'release', GainNode>()
  private fade(id: SoundId | 'release', now: number, target = 0, seconds = 0.045) {
    const gate = this.liveGates.get(id)
    if (!gate) return
    gate.gain.setTargetAtTime(target, now, seconds)
    if (!target) this.liveGates.delete(id)
  }
  private makeRoom(kind: Effect, now: number) {
    if (kind === 'death') {
      for (const id of this.liveGates.keys()) this.fade(id, now, 0, 0.105)
    } else if (kind === 'door' || kind === 'location' || kind === 'grace') {
      this.fade('death', now, 0, 0.115)
      this.fade('location', now, 0, 0.16)
      this.fade('grace', now, 0, 0.19)
      this.fade('victory', now, 0, 0.14)
    } else if (kind === 'commit' || kind === 'parry') {
      this.fade('shatter', now, 0, 0.085)
      if (kind === 'commit') this.fade('parry', now, 0.09, 0.128)
    } else if (kind === 'chest' || kind === 'item') {
      this.fade('victory', now, 0.24, 0.17)
      this.fade('keyItem', now, 0, 0.1)
    }
    if (kind === 'hurt' || kind === 'shatter' || kind === 'parry' || kind === 'commit') {
      this.fade('crimson', now, 0, 0.105)
      this.fade('keyItem', now, 0, 0.09)
      this.fade('item', now, 0, 0.09)
    }
  }
  whenReady() {
    return this.loaded
  }
  get scoreSlots() {
    return this.mixer?.score?.recordings
  }
  async changeMusic(id: Theme, file?: File) {
    this.unlock()
    this.stopPreview()
    if (!this.mixer?.score) throw Error('浏览器暂时无法播放配乐')
    return this.mixer.score.change(id, file)
  }
  async auditionMusic(id: Theme) {
    this.unlock()
    this.stopPreview()
    const step = this.serial
    if (!this.mixer?.score) return
    const { audio, level } = await this.mixer.score.sample(id)
    if (!audio || step !== this.serial) return
    const { context, duck } = this.mixer
    const player = context.createBufferSource()
    this.demo = player
    this.demoGain = level
    this.preview = context.createGain()
    this.preview.gain.value = level * this.musicVolume
    player.buffer = audio
    const fade = context.createGain()
    player.connect(fade).connect(this.preview).connect(duck)
    const length = Math.min(audio.duration, 14)
    fade.gain.setTargetAtTime(0, context.currentTime + length * 0.93, length * 0.012)
    player.start(0, 0, length)
    player.onended = () => {
      if (this.demo === player) this.stopPreview()
    }
  }
  attachCaptions(host: HTMLElement) {
    this.caption = document.createElement('div')
    this.caption.className = 'voice-caption'
    this.caption.hidden = true
    this.caption.setAttribute('role', 'status')
    host.append(this.caption)
  }
  private hideCaption() {
    this.captionRank = 3
    if (!this.caption) return
    clearTimeout(this.captionTimer)
    this.caption.hidden = true
  }
  stopPreview() {
    this.serial++
    if (this.speech?.preview) this.fadeSpeech()
    this.demo?.stop()
    this.demo = undefined
    this.preview?.disconnect()
    this.preview = undefined
  }
  private speech?: { src: AudioBufferSourceNode; amp: GainNode; until: number; rank: number; id: Call; preview: boolean }
  private lastCall = new Map<Call, number>()
  private fadeSpeech() {
    this.hideCaption()
    const s = this.speech
    if (!s || !this.mixer) return
    const now = this.mixer.context.currentTime
    s.amp.gain.setTargetAtTime(0, now, 0.024)
    s.src.stop(now + 0.14)
    this.mixer.speechDucking.gain.cancelScheduledValues(now)
    this.mixer.speechDucking.gain.setTargetAtTime(1, now, 0.09)
    this.speech = undefined
  }
  // One vocal at a time. Ambient attacks may never interrupt a boss line.
  line(id: Call, preview?: GainNode) {
    const mix = this.mixer,
      clip = this.slots.get(id)
    if (!mix) return
    const ctx = mix.context,
      now = ctx.currentTime,
      rank = priority(id)
    if (!preview) {
      if (now - (this.lastCall.get(id) ?? -50) < [1.7, 2.6, 5.4][rank]) return
      if (this.speech && this.speech.until > now && (rank === 2 || this.speech.rank < rank)) return
      if (this.captionRank < rank || (this.captionRank === 2 && rank === 2)) return
      this.lastCall.set(id, now)
    }
    this.fadeSpeech()
    if (this.caption && this.tuning.captions && !preview) {
      this.caption.textContent = calls[id][0] + '　·　' + captions[id]
      this.caption.hidden = false
      this.captionRank = rank
      this.captionTimer = window.setTimeout(() => this.hideCaption(),
        1000 * Math.min(4, Math.max(clip?.duration ?? 0, [2.18, 1.78, 1.14][rank])))
    }
    if (!clip || !this.voiceVolume) return
    const src = ctx.createBufferSource()
    src.buffer = clip
    const amp = ctx.createGain()
    const level = [0.72, 0.83, 0.42][rank]
    const until = now + clip.duration
    const pad = Math.min(clip.duration / 4, 0.04)
    amp.gain.setValueAtTime(0, now)
    amp.gain.linearRampToValueAtTime(level, now + Math.min(pad, 0.008))
    amp.gain.setValueAtTime(level, until - pad)
    amp.gain.linearRampToValueAtTime(0, until)
    src.connect(amp).connect(preview ?? mix.voices)
    if (!preview) {
      mix.speechDucking.gain.cancelScheduledValues(now)
      mix.speechDucking.gain.setTargetAtTime(rank === 2 ? 0.75 : 0.46, now, 0.024)
      mix.speechDucking.gain.setTargetAtTime(1, until, 0.16)
    }
    this.speech = { src, amp, until, rank, id, preview: !!preview }
    src.onended = () => {
      if (this.speech?.src === src) this.speech = undefined
      src.disconnect()
      amp.disconnect()
    }
    src.start()
  }
  async audition(id: AudioSlot) {
    this.unlock()
    this.stopPreview()
    const step = this.serial
    await this.loaded
    if (step !== this.serial || !this.mixer) return
    this.preview = this.mixer.context.createGain()
    this.preview.connect(isCall(id) ? this.mixer.voices : this.mixer.effects)
    if (isCall(id)) return this.line(id, this.preview)
    // Rehearse exactly the cues used by the live thrust, including hit stop.
    if (id === 'riposte') {
      this.fx('commit', this.preview)
      this.fx('riposte', this.preview, thrust.lead)
      for (const [at, cue] of accents) this.fx(cue, this.preview, at + thrust.stop)
      this.fx('release', this.preview, withdrawAt)
    } else if (id === 'release' && !this.slots.get(id)) {
      this.fx('pullWind', this.preview)
      this.fx('release', this.preview, pullLead)
    } else this.fx(id, this.preview)
  }
  async changeClip(id: AudioSlot, file?: File) {
    this.unlock()
    this.stopPreview()
    if (isCue(id)) this.playingClip.get(id)?.stop()
    else this.fadeSpeech()
    await this.loaded
    return this.slots.change(id, this.mixer?.context, file)
  }
  unlock() {
    if (typeof AudioContext === 'undefined') return
    if (!this.mixer) {
      try {
        this.mixer = createMixer()
      } catch {
        return
      }
      const mixer = this.mixer
      mixer.effects.gain.value = this.effectsVolume
      mixer.voices.gain.value = this.voiceVolume
      // Decode once for gapless loops. Effects are available during the load.
      const steel = fetch(foley)
        .then((res) => res.arrayBuffer())
        .then((buf) => mixer.context.decodeAudioData(buf))
        .then((bank) => {
          mixer.bank = bank
        })
        .catch(() => {
          /* The synthesized transient remains usable without the bank. */
        })
      const echoes = fetch(echoFile)
        .then((r) => r.arrayBuffer())
        .then((b) => mixer.context.decodeAudioData(b))
        .then((bank) => {
          mixer.echoes = bank
        })
        .catch(() => {})
      const withdrawal = fetch(extraction)
        .then((r) => r.arrayBuffer())
        .then((bytes) => mixer.context.decodeAudioData(bytes))
        .then((clip) => {
          mixer.withdrawal = clip
        })
        .catch(() => {}) // The foley bank still provides a fallback tear.
      this.loaded = Promise.all([
        withdrawal,
        steel,
        echoes,
        this.slots.preload(mixer.context),
        this.slots.restore(mixer.context),
      ]).then(() => {})
      if (this.trackURL) {
        mixer.score = new Score(mixer.context, mixer.music, mixer.effects, this.trackURL)
        this.playMusic(this.playing)
      }
    }
    const { context } = this.mixer
    if (context.state !== 'running') void context.resume().catch(() => {})
  }

  set(music: number, sfx: number, muted: boolean, options = this.tuning) {
    this.tuning = options
    if (!options.captions) this.hideCaption()
    this.musicVolume = muted ? 0 : clamp(music)
    this.effectsVolume = muted ? 0 : clamp(sfx)
    this.voiceVolume = muted ? 0 : clamp(options.voice)
    if (!this.mixer) return
    const { context, effects, voices, music: bus } = this.mixer
    voices.gain.setTargetAtTime(this.voiceVolume, context.currentTime, 0.016)
    if (this.demo) this.preview?.gain.setTargetAtTime(this.demoGain * this.musicVolume, context.currentTime, 0.012)
    effects.gain.setTargetAtTime(this.effectsVolume, context.currentTime, 0.008)
    bus.gain.setTargetAtTime(this.playing ? this.musicVolume : 0, context.currentTime, 0.018)
  }

  playMusic(playing: boolean) {
    this.playing = playing
    const mixer = this.mixer
    if (!mixer) return
    if (!playing) this.fadeSpeech()
    mixer.music.gain.setTargetAtTime(playing ? this.musicVolume : 0, mixer.context.currentTime, 0.024)
    mixer.score?.enable(playing)
  }
  get fiddleTime() {
    return this.mixer?.score?.fiddleTime
  }
  score(g: Run, rain: boolean) {
    if (g.rite?.kind === 'rise' && this.mixer && this.liveGates.has('death')) {
      const now = this.mixer.context.currentTime
      this.fade('death', now, 0, 0.071)
      this.mixer.duck.gain.cancelScheduledValues(now)
      this.mixer.duck.gain.setTargetAtTime(1, now, 0.24)
    }
    this.mixer?.score?.follow(g, rain)
  }

  fx(kind: Effect, output?: GainNode | 'materials', auditionDelay = 0, source?: { dx: number; dz: number }) {
    // A cleared side room gives common smithing stones. Reserve the full
    // key-item flourish for major finds, NPC gifts and rune restoration.
    if (!output && (kind === 'death' || kind === 'door')) this.fadeSpeech()
    const materials = output === 'materials' && kind === 'keyItem'
    const preview = output === 'materials' ? undefined : output
    if (!this.mixer || !this.effectsVolume) return
    const { context, noise } = this.mixer
    let effects = preview ?? this.mixer.effects
    const now = context.currentTime + auditionDelay
    // A single pellet spread or area attack can dispatch several hits per frame.
    if (!preview) {
      // A rapid perk confirmation can share a frame with the new weapon.
      if ((kind === 'clear' || kind === 'bell') && now - (this.lastPlay.get('item') ?? -1) < 0.18) return
      const minGap = kind === 'coin' ? 0.18 : kind === 'shatter' ? 0.28 : kind === 'item' ? 0.45
        : kind === 'raiseGuard' ? 0.33 : kind === 'hoofbeat' ? 0.079 : 0.035
      if (now - (this.lastPlay.get(kind) ?? -1) < minGap) return
      // A parry wins over ordinary impacts. A posture break can arrive
      // just after a sword hit, so also shorten any already sounding tail.
      if (kind === 'guard' || kind === 'shatter' || kind === 'parry' || kind === 'riposte' || kind === 'release') {
        const gain = this.mixer.incidental.gain
        gain.cancelScheduledValues(now)
        gain.setTargetAtTime(kind === 'guard' ? 0.54 : 0.22, now, 0.008)
        gain.setTargetAtTime(1, now + (kind === 'guard' ? 0.077 : 0.18), 0.055)
      } else if (kind.includes(':') || kind === 'cutHeavy' || kind === 'kill' || kind === 'hit' ||
        kind === 'cutAir' || kind === 'bladeWind' || kind === 'jet' || kind === 'scrape') effects = this.mixer.incidental
      this.makeRoom(kind, now)
      this.lastPlay.set(kind, now)
      // During the execution impact, keep the contact layer from masking the thrust.
      if (
        (kind.startsWith('contact:') || kind === 'hit' || kind === 'kill') &&
        now - (this.lastPlay.get('riposte') ?? -1) < 0.06
      )
        return
    }

    // Snapshot the attacker's position at the start of each cue. A second
    // attacker must never pull the tail of an earlier cue across the screen.
    if (source && !preview && context.createStereoPanner) {
      const { dx, dz } = source
      const pan = context.createStereoPanner()
      pan.pan.value = 0.74 * Math.tanh(dx / 5.5)
      const send = context.createGain()
      // Keep off-screen telegraphs audible, including on a mono speaker.
      send.gain.value = 1 - 0.29 * Math.min(1, Math.max(0, Math.hypot(dx, dz) - 2) / 10)
      send.connect(pan).connect(effects)
      effects = send
    }

    function sweep(
      type: OscillatorType | 'noise',
      from: number,
      to: number,
      length: number,
      volume: number,
      delay = 0,
      rise = 0.003,
    ) {
      const start = now + delay
      const end = start + length
      const envelope = context.createGain()
      envelope.connect(effects)
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(volume, start + rise)
      envelope.gain.exponentialRampToValueAtTime(0.0001, end)
      if (type === 'noise') {
        const source = context.createBufferSource()
        const filter = context.createBiquadFilter()
        source.buffer = noise
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(from, start)
        filter.frequency.exponentialRampToValueAtTime(to, end)
        source.connect(filter).connect(envelope)
        source.start(start, Math.random() * Math.max(0, noise.duration - length), length)
      } else {
        const source = context.createOscillator()
        source.type = type
        source.frequency.setValueAtTime(from, start)
        source.frequency.exponentialRampToValueAtTime(to, end)
        source.connect(envelope)
        source.start(start)
        source.stop(end)
      }
    }

    const pitch = 0.94 + Math.random() * 0.12
    const { bank, duck } = this.mixer
    function strike(id: Clip, volume: number, rate = 1, delay = 0) {
      if (!bank) return
      const [offset, length] = clips[id]
      const src = context.createBufferSource()
      src.buffer = bank
      src.playbackRate.value = rate * pitch
      const amp = context.createGain()
      amp.gain.value = volume
      src.connect(amp).connect(effects)
      src.start(now + delay, offset, length - 0.001)
    }
    // Use a dedicated bus. Never restore a user's muted music by accident.
    function duckTrack(level: number, hold: number) {
      if (preview) return
      duck.gain.cancelScheduledValues(now)
      duck.gain.setTargetAtTime(level, now, 0.011)
      duck.gain.setTargetAtTime(1, now + hold, 0.166)
    }
    const extra = this.mixer.echoes
    const play = (id: keyof typeof echoes, volume: number, rate = 1, delay = 0) => {
      if (!extra) return
      const [offset, length] = echoes[id]
      const src = context.createBufferSource(),
        amp = context.createGain()
      amp.gain.value = volume
      src.buffer = extra
      src.playbackRate.value = rate * (id === 'fall' ? 1 : pitch)
      src.connect(amp).connect(effects)
      src.start(now + delay, offset, length - 0.0001)
      if (id === 'fall') this.playingClip.set('death', src)
    }
    // The entry and extraction have their own lead-ins and contact markers.
    const take = supplied.riposte
    if (isSound(kind)) {
      if (!preview) this.fade(kind, now, 0, 0.018)
      const custom = isCue(kind) ? this.slots.get(kind) : undefined
      const included = this.slots.included(kind)
      const buffer = custom ?? included
      if (buffer) {
        const node = context.createBufferSource()
        node.buffer = buffer
        const [gain, hold] = {
          grace: [0.58, 1.65],
          location: [0.6, 1.1],
          keyItem: materials ? [0.86, 0.4] : [0.74, 0.73],
          item: [0.82, 0.38],
          crimson: [0.71, 0.74],
          death: [0.032, 3.84],
          parry: [0.19, 0.49],
          riposte: [0.105, 1.23],
          shatter: [0.32, 0.42],
          victory: [0.15, 2.4],
        }[kind]
        duckTrack(gain, hold)
        const mix = included ? supplied[kind] : undefined
        // A killing execution and the boss banner can otherwise sound together.
        const sinceHit = now - (this.lastPlay.get('riposte') ?? -10)
        let delay = preview ? 0 : (mix?.delay ?? 0)
        const sincePull = now - (this.lastPlay.get('release') ?? -10)
        if (!preview && kind === 'victory') {
          delay = Math.max(delay, 1.1 - sinceHit, 0.66 - sincePull)
          duckTrack(0.1, delay + Math.min(3.25, buffer.duration))
        }
        if (!preview && kind === 'keyItem') {
          const sinceKill = now - (this.lastPlay.get('kill') ?? -10)
          delay = Math.max(0, 0.37 - sinceKill, 1.02 - sinceHit, 0.62 - sincePull)
        }
        const level = context.createGain()
        const time = now + delay
        const volume = (mix?.gain ?? 1) * (materials ? 0.63 : 1)
        level.gain.setValueAtTime(volume, time)
        if (mix) {
          // Make space for a fast follow-up, the reward chest or retry.
          const envelope = {
            shatter: [0.34, 0.76, 0.16],
            grace: [1.42, 3.15, 0.24],
            location: [0.65, 1.84, 0.18],
            keyItem: materials ? [0.19, 0.64, 0.09] : [0.38, 1.15, 0.2],
            item: [0.32, 0.94, 0.2],
            crimson: [0.53, 1.06, 0.21],
            parry: [0.34, 1.38, 0.22],
            // Preserve the initial low resonance under the grip changes.
            riposte: [0.81, 1.94, 0.46],
            victory: [0.94, 3.25, 0.23],
            death: [2.68, 5.25, 0.22],
          }[kind]
          level.gain.setValueAtTime(volume, time + envelope[0])
          level.gain.exponentialRampToValueAtTime(volume * envelope[2], time + envelope[1])
        }
        node.connect(level)
        if (preview) level.connect(effects)
        else {
          const gate = context.createGain()
          const id = kind
          // Keep the banner on its downbeat. Attenuate only the overlapping
          // victory flourish, never delay movement or the reward confirmation.
          const voice = this.speech
          if (kind === 'victory' && voice && !voice.preview && voice.until > time &&
              (voice.id === 'lord_down' || voice.id === 'omen_down')) {
            const aside = context.createGain()
            aside.gain.value = 0.31
            aside.gain.setTargetAtTime(1, voice.until, 0.13)
            level.connect(aside).connect(gate)
          } else level.connect(gate)
          gate.connect(effects)
          this.liveGates.set(id, gate)
          node.onended = () => {
            if (this.liveGates.get(id) === gate) this.liveGates.delete(id)
            if (this.playingClip.get(id) === node) this.playingClip.delete(id)
          }
        }
        if (kind === 'riposte' && included) {
          level.gain.setValueAtTime(0.001, time)
          level.gain.linearRampToValueAtTime(volume, time + 0.004)
        }
        node.start(time, mix?.offset ?? 0)
        if (!preview) this.playingClip.set(kind, node)
        return
      }
    }
    if (kind.includes(':')) {
      voiceMix(kind as Voice, { play, strike, sweep })
      return
    }
    switch (kind) {
      case 'hoofbeat':
        play('notch', 0.18, 0.73)
        sweep('sine', 128, 54, 0.145, 0.19)
        sweep('noise', 1370, 157, 0.115, 0.19, 0.039)
        break
      case 'bridle':
        play('links', 0.32, 1.53)
        play('latch', 0.19, 0.91, 0.082)
        sweep('noise', 430, 1467, 0.33, 0.2, 0.017, 0.09)
        break
      case 'raiseGuard':
        play('notch', 0.19, 1.1)
        play('links', 0.12, 1.16, 0.035)
        break
      case 'shieldLift':
      case 'shieldGlint':
        play('links', 0.33, 0.8)
        strike('wall', 0.14, 0.77, 0.057)
        if (kind === 'shieldGlint') play('crystal', 0.31, 1.31, 0.034)
        else sweep('noise', 345, 2033, 0.55, 0.38, 0, 0.16)
        break
      case 'shieldCrash':
        strike('crush', 0.44, 0.87)
        strike('wall', 0.32, 0.65, 0.046)
        sweep('sine', 155, 32, 0.42, 0.41)
        break
      case 'discardShield':
        play('links', 0.43, 0.77)
        strike('wall', 0.37, 0.82, 0.27)
        play('notch', 0.18, 0.7, 0.4)
        break
      case 'cane':
        play('notch', 0.34, 0.69)
        sweep('triangle', 301, 143, 0.16, 0.14)
        play('wind', 0.2, 1.33, 0.063)
        break
      case 'holyEdge':
        play('drawn', 0.24, 1.51)
        play('crystal', 0.23, 1.66, 0.04)
        sweep('noise', 1690, 4270, 0.25, 0.223, 0.026, 0.074)
        break
      case 'rootSink':
        play('hook', 0.26, 0.55)
        sweep('noise', 860, 63, 0.81, 0.53, 0, 0.05)
        sweep('triangle', 159, 43, 0.72, 0.24, 0.039)
        break
      case 'rootCrack':
        play('notch', 0.35, 1.51)
        sweep('noise', 560, 3710, 0.19, 0.36, 0, 0.09)
        break
      case 'rootBurst':
        strike('crush', 0.53, 0.78)
        sweep('noise', 2720, 85, 0.62, 0.65)
        for (let i = 1; i <= 4; i++) sweep('noise', 1760, 451, 0.173, 0.19, i * 0.069)
        break
      case 'galeWind':
        play('wind', 0.43, 0.79)
        sweep('noise', 251, 2306, 0.49, 0.42, 0, 0.155)
        sweep('noise', 1255, 170, 0.46, 0.37, 0.23, 0.09)
        break
      case 'smith':
        strike('wall', 0.62, 0.94)
        play('hammer', 0.48, 1.08)
        strike('parry', 0.31, 1.1, 0.066)
        sweep('sine', 1170, 1164, 0.71, 0.073, 0.066)
        break
      case 'buckler':
        play('notch', 0.26, 1.55)
        sweep('noise', 680, 2404, 0.16, 0.24, 0, 0.059)
        break
      case 'commit': {
        duckTrack(0.085, 1.58)
        // The supplied take already has a rising steel sweep. Preserve it
        // up to the cut, without allowing the impact to run during a pause.
        const source = this.slots.included('riposte')
        if (source) {
          const wind = context.createBufferSource(),
            lead = context.createGain()
          wind.buffer = source
          wind.connect(lead).connect(effects)
          lead.gain.setValueAtTime(0.001, now)
          lead.gain.linearRampToValueAtTime(take.gain, now + 0.005)
          lead.gain.setValueAtTime(take.gain, now + take.offset - 0.004)
          lead.gain.linearRampToValueAtTime(0, now + take.offset)
          wind.start(now, 0, take.offset)
        } else if (!this.slots.get('riposte')) play('drawn', 0.19, 0.93)
        break
      }
      case 'brace':
        // The hand closes around the hilt while the initial blow decays.
        // Reserve the next sharp transient for the blade actually leaving.
        play('links', 0.021, 0.73)
        strike('weight', 0.048, 0.82)
        break
      case 'shift':
        play('hook', 0.019, 0.68)
        break
      case 'pullWind':
      case 'release': {
        const custom = this.slots.get('release')
        const wind = kind === 'pullWind'
        if (wind && custom) break
        const buffer = custom ?? this.mixer.withdrawal
        if (!buffer) {
          if (!wind) strike('tear', 0.55, 1.11)
          break
        }
        if (!preview) this.fade('release', now, 0, 0.012)
        duckTrack(0.11, wind ? pullLead : 0.83)
        // Never schedule the actual release in advance. A pause or a slow
        // frame during the grip should not fire a hit into an idle pose.
        const src = context.createBufferSource()
        const gate = context.createGain()
        src.buffer = buffer
        if (custom) src.connect(gate)
        else {
          const level = context.createGain()
          level.gain.setValueAtTime(0, now)
          if (wind) {
            level.gain.linearRampToValueAtTime(0.19, now + 0.043)
            level.gain.linearRampToValueAtTime(0.29, now + pullLead - 0.028)
            level.gain.linearRampToValueAtTime(0, now + pullLead)
          } else {
            level.gain.linearRampToValueAtTime(0.87, now + 0.003)
            level.gain.setValueAtTime(0.87, now + 0.18)
            level.gain.exponentialRampToValueAtTime(0.62, now + 0.71)
          }
          src.connect(level).connect(gate)
        }
        const adjust = this.tuning
        const offset = wind ? 0 : Math.max(0, Math.min(buffer.duration - 0.02,
          (custom ? 0 : pullLead) + adjust.pullStart / 1000))
        const length = wind ? pullLead : Math.min(buffer.duration - offset, Math.max(0.08, adjust.pullTail / 1000))
        const trim = context.createGain()
        const volume = clamp(adjust.pullGain / 180) * 1.8
        trim.gain.value = volume
        if (!wind) {
          trim.gain.setValueAtTime(volume, now + length * 0.77)
          trim.gain.linearRampToValueAtTime(0, now + length)
        }
        gate.connect(trim).connect(effects)
        if (!preview) {
          this.liveGates.set('release', gate)
          this.playingClip.set('release', src)
        }
        src.onended = () => {
          if (this.liveGates.get('release') === gate) this.liveGates.delete('release')
          if (this.playingClip.get('release') === src) this.playingClip.delete('release')
          src.disconnect()
          gate.disconnect()
        }
        if (!wind && length >= buffer.duration - offset) src.start(now, offset)
        else src.start(now, offset, length)
        break
      }
      case 'shatter':
        // A low buckling impact and a second, loose rattle. Leave the
        // high, sustained ring exclusively to a successful parry.
        strike('crush', 0.73, 1.16)
        play('links', 0.47, 0.88, 0.094)
        sweep('triangle', 225, 44, 0.19, 0.33, 0.008)
        sweep('noise', 6500, 720, 0.23, 0.22, 0.02)
        sweep('sine', 641, 381, 0.27, 0.094, 0.05)
        duckTrack(0.32, 0.42)
        break
      case 'bleed':
        strike('tear', 0.54, 1.14)
        sweep('sine', 154, 45, 0.246, 0.25)
        break
      case 'bloodblade':
        strike('blade', 0.51, 0.94)
        sweep('noise', 1231, 126, 0.41, 0.25, 0, 0.1)
        break
      case 'oath':
      case 'summon':
        strike('parry', 0.29, kind === 'oath' ? 0.85 : 1.24)
        sweep('noise', 410, 4900, 0.69, 0.21, 0.01, 0.27)
        for (const k of [652, 1309, 2623]) sweep('sine', k * 0.83, k, 1.12, 0.053, 0.04, 0.18)
        break
      case 'glint':
        strike('blade', 0.27, 1.7)
        sweep('triangle', 1492 * pitch, 467, 0.192, 0.112)
        break
      case 'wave':
        strike('weight', 0.69, 0.79)
        sweep('noise', 689, 64, 0.35, 0.4, 0, 0.021)
        sweep('sine', 107, 38, 0.374, 0.27)
        break
      case 'rake':
        strike('blade', 0.46, 1.28)
        strike('blade', 0.21, 1.56, 0.032)
        sweep('noise', 3602, 329, 0.163, 0.25)
        break
      case 'thrust':
        strike('blade', 0.47, 1.48)
        sweep('noise', 3951, 294, 0.138, 0.23)
        break
      case 'rustle':
        sweep('noise', 3600, 800, 0.157, 0.087)
        sweep('noise', 2200, 475, 0.135, 0.064, 0.095)
        sweep('sine', 836 * pitch, 1570, 0.23, 0.046, 0.097, 0.031)
        break
      case 'lever':
        play('links', 0.48, 0.9)
        play('latch', 0.49, 0.77, 0.164)
        sweep('noise', 2200, 312, 0.31, 0.25, 0, 0.067)
        sweep('sine', 117, 58, 0.22, 0.19, 0.143)
        break
      case 'tick':
        // A short, dry ratchet. Keep the resonant tail for the three stops.
        sweep('noise', 4720 * pitch, 950, 0.052, 0.14)
        sweep('noise', 1420 * pitch, 480, 0.076, 0.12, 0.01)
        sweep('sine', 1830 * pitch, 1745 * pitch, 0.081, 0.045, 0.004)
        break
      case 'clack':
        play('latch', 0.45, 1.25)
        sweep('noise', 1600, 400, 0.105, 0.19)
        sweep('sine', 118, 64, 0.119, 0.12, 0.014)
        break
      case 'bell':
        sweep('sine', 491, 476, 0.92, 0.21)
        sweep('sine', 977, 972, 0.73, 0.11, 0.015)
        sweep('sine', 1401, 1395, 0.47, 0.065, 0.04)
        break
      case 'warn':
        sweep('triangle', 127, 325, 0.39, 0.13, 0, 0.101)
        sweep('noise', 400, 1931, 0.56, 0.14, 0, 0.19)
        break
      case 'thunder':
        sweep('noise', 5510, 132, 0.46, 0.49)
        sweep('sawtooth', 130, 32, 0.34, 0.15, 0.03)
        sweep('triangle', 180, 34, 0.56, 0.27, 0.08)
        break
      case 'door':
        play('notch', 0.12, 0.66)
        sweep('noise', 410, 72, 0.51, 0.33)
        sweep('sine', 123, 57, 0.355, 0.164, 0.061)
        break
      case 'item':
      case 'equip':
        play('drawn', 0.39, 1.13)
        play('latch', 0.256, 1.27, 0.126)
        sweep('noise', 1237, 2941, 0.15, 0.16)
        break
      case 'chest':
        // Latch, hinge, then the lid's brass stop. The sparkle arrives with the item.
        play('latch', 0.68, 0.85)
        play('links', 0.36, 0.739, 0.085)
        play('crystal', 0.19, 1.45, 0.249)
        sweep('noise', 312, 1820, 0.257, 0.312, 0.053, 0.081)
        sweep('sine', 124, 51, 0.223, 0.22, 0.164)
        for (const h of [1414, 2983, 4184]) sweep('sine', h * 1.004, h, 0.783, 0.038, 0.256, 0.046)
        break
      case 'drawBow':
        sweep('triangle', 177, 640, 0.72, 0.13, 0, 0.32)
        sweep('noise', 871, 3829, 0.67, 0.21, 0, 0.38)
        break
      case 'crimson':
      case 'ready':
        play('crystal', 0.19, 1.224)
        sweep('sine', 1099, 1151, 0.32, 0.055, 0, 0.047)
        break
      case 'motor':
        sweep('noise', 4580, 570, 0.088, 0.29)
        sweep('sawtooth', 282 * pitch, 87, 0.068, 0.079)
        sweep('sine', 148, 41, 0.095, 0.28, 0.007)
        break
      case 'bow':
        sweep('triangle', 1360, 174, 0.32, 0.19)
        sweep('noise', 5500, 273, 0.38, 0.47)
        sweep('sine', 565, 123, 0.52, 0.132, 0.03)
        break
      case 'draw':
        sweep('noise', 1010, 4700, 0.13, 0.21, 0, 0.066)
        break
      case 'throw':
        for (let i = 0; i < 4; i++) sweep('noise', 4160, 817, 0.142, 0.28, i * 0.091, 0.054)
        sweep('sine', 831, 330, 0.24, 0.091)
        break
      case 'slash':
        strike('blade', 0.52, 1.08)
        sweep('noise', 1220, 6200, 0.13, 0.41, 0, 0.04)
        sweep('noise', 5370, 111, 0.24, 0.52, 0.044)
        sweep('triangle', 347, 59, 0.17, 0.15)
        break
      case 'slice':
        strike('hit', 0.59, 1.07)
        sweep('noise', 6400, 783, 0.075, 0.37)
        sweep('triangle', 193, 54, 0.138, 0.31)
        sweep('noise', 841, 104, 0.139, 0.27, 0.022)
        sweep('sine', 1791 * pitch, 1510 * pitch, 0.196, 0.047, 0.021)
        break
      case 'scrape':
        strike('wall', 0.19, 1.45)
        sweep('noise', 4226, 715, 0.093, 0.16)
        sweep('sine', 1347, 1100, 0.202, 0.04, 0.012)
        break
      case 'clang':
        sweep('sine', 1850, 1722, 0.34, 0.11)
        sweep('triangle', 676, 287, 0.09, 0.12)
        sweep('noise', 7211, 1243, 0.11, 0.28)
        break
      case 'select':
        play('notch', 0.118, 1.691)
        sweep('noise', 1270, 406, 0.084, 0.133)
        sweep('sine', 780, 744, 0.163, 0.042)
        break
      case 'confirm':
        play('latch', 0.214, 1.156)
        sweep('noise', 2377, 399, 0.103, 0.117)
        sweep('sine', 316, 251, 0.16, 0.05)
        break
      case 'shot':
      case 'scatter': {
        const wide = kind === 'scatter'
        sweep('noise', 3900, 630, wide ? 0.22 : 0.112, wide ? 0.52 : 0.28)
        sweep('triangle', 350 * pitch, 53, wide ? 0.24 : 0.122, wide ? 0.35 : 0.25)
        sweep('square', 950 * pitch, 215, 0.052, 0.046, 0.004)
        if (wide) sweep('noise', 1500, 170, 0.25, 0.44, 0.03)
        break
      }
      case 'roll':
        play('links', 0.15, 1.21, 0.04)
        sweep('noise', 2400, 230, 0.28, 0.32, 0, 0.045)
        sweep('noise', 530, 117, 0.174, 0.212, 0.175, 0.017)
        break
      case 'reload':
        play('notch', 0.372, 1.04)
        play('latch', 0.423, 1.154, 0.136)
        sweep('noise', 2900, 670, 0.112, 0.183)
        break
      case 'hit':
        strike('hit', 0.267, 1.37)
        sweep('noise', 5200 * pitch, 1300, 0.064, 0.142)
        break
      case 'hurt':
        strike('weight', 0.242, 1.027)
        strike('tear', 0.196, 0.87, 0.057)
        sweep('sine', 140, 49, 0.311, 0.31)
        sweep('noise', 720, 180, 0.25, 0.276)
        break
      case 'kill':
        play('links', 0.178, 0.74, 0.053)
        sweep('sine', 156 * pitch, 43, 0.218, 0.207)
        sweep('noise', 1370, 190, 0.25, 0.272, 0.027)
        break
      case 'coin':
        sweep('noise', 2430, 5280, 0.39, 0.052, 0.01, 0.062)
        for (const f of [915, 1369, 1834, 2780]) sweep('sine', f * 0.876, f, 0.42, 0.029, 0.012, 0.031)
        break
      case 'shock':
        sweep('noise', 600, 5600, 0.26, 0.35, 0, 0.05)
        sweep('triangle', 176, 32, 0.52, 0.39)
        sweep('sawtooth', 1310, 71, 0.29, 0.09, 0.032)
        break
      case 'break':
        sweep('noise', 1800, 180, 0.24, 0.43)
        sweep('noise', 4500, 890, 0.18, 0.21, 0.048)
        break
      case 'enemy':
        play('wind', 0.147, 1.59)
        sweep('noise', 670, 152, 0.25, 0.189)
        break
      case 'keyItem':
      case 'clear':
      case 'victory':
      case 'win': {
        const won = kind !== 'clear'
        play('crystal', won ? 0.366 : 0.186, won ? 0.762 : 1.194, 0.028)
        if (won) {
          play('hammer', 0.225, 0.57)
          sweep('sine', 95, 42, 1.333, 0.252)
          sweep('noise', 340, 1236, 1.505, 0.206, 0.012, 0.188)
        }
        for (const f of won ? [281, 662, 1339, 2203] : [947, 1701, 2764]) {
          sweep('sine', f * 0.999, f, won ? 1.92 : 0.852, won ? 0.049 : 0.039, 0.045, won ? 0.123 : 0.057)
        }
        break
      }
      case 'death': {
        duckTrack(0.032, 3.84)
        // The body falls first. The cavernous tail enters with YOU DIED.
        strike('weight', 0.29, 0.626)
        sweep('noise', 1245, 83, 0.61, 0.22)
        sweep('sine', 128, 35, 0.48, 0.21)
        play('fall', 1.055, 0.956, 0.63)
        sweep('noise', 598, 111, 1.26, 0.21, 0.493, 0.21)
        sweep('sine', 72, 36, 1.51, extra ? 0.14 : 0.28, 0.76)
        break
      }
      case 'roar':
        for (let i = 0; i < 5; i++) sweep('noise', 196 + i * 72, 67 + i * 34, 0.81, 0.45, i * 0.134, 0.19)
        sweep('sawtooth', 84, 42, 1.33, 0.092, 0.06, 0.18)
        sweep('triangle', 154, 39, 1.11, 0.19, 0.05, 0.23)
        break
      case 'jaw':
        strike('crush', 0.64, 0.76)
        sweep('noise', 1860, 221, 0.24, 0.37)
        sweep('triangle', 119, 47, 0.38, 0.32, 0.018)
        sweep('noise', 239, 84, 0.54, 0.24, 0.08, 0.04)
        break
      case 'lob':
        sweep('noise', 230, 2300, 0.52, 0.43, 0, 0.07)
        sweep('noise', 2840, 414, 0.71, 0.28, 0.11, 0.08)
        sweep('sine', 66, 39, 0.41, 0.26)
        break
      case 'cinder':
        sweep('noise', 3780 * pitch, 710, 0.165, 0.22)
        sweep('triangle', 156 * pitch, 54, 0.19, 0.18)
        sweep('noise', 800 * pitch, 216, 0.33, 0.22, 0.02)
        break
      case 'jet':
        sweep('noise', 330 * pitch, 130, 0.66, 0.57, 0, 0.072)
        sweep('noise', 1740 * pitch, 411, 0.56, 0.29, 0.016, 0.066)
        sweep('noise', 3862 * pitch, 2290, 0.18, 0.12, 0.11, 0.02)
        break
      case 'hammer':
        sweep('noise', 4210, 217, 0.45, 0.55)
        sweep('triangle', 136, 28, 0.71, 0.44)
        for (const f of [341, 639, 1683, 2813]) sweep('sine', f, f * 0.97, 0.65, 0.053)
        break
      case 'stone':
        sweep('noise', 969, 84, 0.85, 0.54)
        sweep('sine', 122, 31, 0.68, 0.39, 0.02)
        for (let i = 0; i < 7; i++) sweep('noise', 1140 * pitch, 275 * pitch, 0.105, 0.16, i * 0.054)
        break
      case 'location':
      case 'grace':
        sweep('noise', 347, 2289, 0.81, 0.11, 0, 0.24)
        for (const f of [577, 1159, 1750, 3078]) sweep('sine', f * 0.998, f, 1.42, 0.045, 0.032, 0.094)
        break
      case 'bladeWind':
        strike('blade', 0.67, 0.795)
        sweep('noise', 276, 1490, 0.37, 0.32, 0, 0.16)
        sweep('noise', 520, 65, 0.54, 0.53, 0.144, 0.039)
        sweep('triangle', 126, 47, 0.38, 0.2, 0.18, 0.032)
        break
      case 'windup':
        sweep('noise', 146, 427, 0.55, 0.225, 0, 0.175)
        sweep('noise', 2254, 1161, 0.25, 0.093, 0.05, 0.047)
        sweep('triangle', 61, 93, 0.38, 0.062, 0.04, 0.115)
        break
      case 'sheathe':
        sweep('noise', 1082, 6015, 0.18, 0.21, 0, 0.066)
        sweep('sine', 1241, 1863, 0.25, 0.033, 0.046)
        sweep('triangle', 252, 90, 0.092, 0.142, 0.17)
        break
      case 'cutAir':
      case 'rush':
        sweep('noise', 196, 1827 * pitch, 0.152, 0.3, 0, 0.081)
        sweep('noise', 1902, 158, kind === 'rush' ? 0.425 : 0.193, 0.294, 0.089, 0.024)
        break
      case 'cutHeavy':
      case 'riposte':
        if (kind === 'riposte') {
          duckTrack(0.065, 1.14)
          strike('skewer', 0.87, 0.955)
          strike('crush', 0.65, 0.87, 0.025)
          play('links', 0.18, 0.69, 0.116)
          strike('skewer', 0.113, 0.81, 0.181)
          sweep('sine', 137, 41, 0.214, 0.209, 0.012)
        } else {
          strike('hit', 0.47, 0.82)
          strike('weight', 0.62, 1.12, 0.015)
        }
        sweep('noise', 3608, 309, 0.23, 0.345)
        sweep('triangle', 246, 36, 0.316, 0.31, 0, 0.005)
        sweep('noise', 1471, 148, 0.36, 0.26, 0.095)
        if (kind === 'riposte') {
          sweep('noise', 953, 3796, 0.24, 0.28, 0.16, 0.123)
          sweep('sine', 81, 32, 0.67, 0.34, 0.151)
          for (const f of [659, 1450, 3340]) sweep('sine', f * 1.036, f, 0.83, 0.061, 0.19)
        }
        break
      case 'guard':
      case 'parry': {
        const strong = kind === 'parry'
        if (strong) {
          duckTrack(0.19, 0.49)
          strike('wall', 0.31, 1.19, 0.007)
          play('latch', 0.21, 1.32, 0.064)
          sweep('sine', 159, 46, 0.232, 0.218, 0.01)
        }
        strike(strong ? 'parry' : 'wall', strong ? 0.799 : 0.392, strong ? 1.058 : 0.915)
        sweep('noise', 7731, 1123, 0.15, 0.25)
        sweep('triangle', 192, 65, 0.18, 0.25)
        for (const f of strong ? [774, 1643, 2568, 3871] : [393, 697, 1231])
          sweep('sine', f * 1.024, f, strong ? 0.82 : 0.235, strong ? 0.079 : 0.049)
        if (strong) sweep('noise', 4602, 1326, 0.44, 0.13, 0.044, 0.024)
        break
      }
      case 'evade':
        sweep('noise', 1356, 302, 0.21, 0.213, 0, 0.079)
        sweep('noise', 2752, 122, 0.206, 0.158, 0.081, 0.019)
        break
      case 'gilt':
      case 'hammerRaise':
        sweep('noise', 550, 2080, 0.48, 0.143, 0, 0.041)
        for (const f of kind === 'hammerRaise' ? [317, 588, 1253] : [1498, 3170, 4075])
          sweep('sine', f * 0.69, f, 0.47, 0.044, 0, 0.053)
        break
      case 'scuff':
      case 'stepStone':
      case 'stepGrass':
        sweep(
          'noise',
          kind === 'stepGrass' ? 3888 : 1250,
          381 * pitch,
          0.139,
          kind === 'scuff' ? 0.114 : 0.067,
        )
        sweep('noise', 337, 72, 0.14, 0.113, 0.017)
        if (kind === 'stepStone') sweep('triangle', 133, 64, 0.083, 0.037)
        break
      case 'snap':
      case 'steel':
        sweep('noise', kind === 'snap' ? 1543 : 3705, 1214, 0.069, 0.135)
        if (kind === 'steel') sweep('sine', 1051, 1372, 0.132, 0.036, 0.013)
        else sweep('triangle', 139, 58, 0.16, 0.145)
        break
      case 'uncork':
        sweep('sine', 392, 1201, 0.089, 0.104)
        sweep('noise', 1309, 534, 0.122, 0.096)
        sweep('noise', 481, 124, 0.214, 0.13, 0.28, 0.06)
        break
      case 'impact':
      case 'ballista':
        sweep('noise', 3363, 184, 0.33, 0.319)
        sweep('sine', 182, 44, 0.29, 0.27)
        if (kind === 'ballista') sweep('noise', 469, 2015, 0.43, 0.301, 0.082, 0.056)
        break
      case 'boss':
        sweep('sawtooth', 61, 127, 0.62, 0.15, 0, 0.21)
        sweep('triangle', 137, 38, 0.8, 0.32, 0.213)
        sweep('noise', 1100, 160, 0.69, 0.35, 0.11, 0.15)
        break
    }
  }
}
