import type { Arm } from './tempering'
import type { Weapon } from './arsenal'
export const echoes = {
  fall: [0, 4.155],
  drawn: [4.175, 0.48],
  wind: [4.675, 0.919],
  needle: [5.614, 0.42],
  notch: [6.054, 0.828],
  hook: [6.902, 0.481],
  links: [7.403, 0.753],
  latch: [8.176, 0.36],
  bolt: [8.556, 0.739],
  whoop: [9.315, 0.698],
  fire: [10.033, 1.07],
  crystal: [11.123, 1.134],
  hammer: [12.277, 0.992],
} as const
type Echo = keyof typeof echoes
export type SoundStep = 'swing' | 'charge' | 'contact' | 'skill'
export type Voice = `${SoundStep}:${Arm}`
export const voice = (w: Weapon, step: SoundStep): Voice => `${step}:${w.relic ?? w.kind}`
interface Layer {
  play: (id: Echo, volume: number, rate?: number, delay?: number) => void
  strike: (
    id: 'blade' | 'hit' | 'skewer' | 'parry' | 'wall' | 'weight' | 'tear' | 'crush',
    volume: number,
    rate?: number,
    delay?: number,
  ) => void
  sweep: (
    type: OscillatorType | 'noise',
    from: number,
    to: number,
    length: number,
    volume: number,
    delay?: number,
    rise?: number,
  ) => void
}
// Short transient, body and tail each have their own timing. The sample
// library is decoded once and the envelopes are scheduled on the audio clock.
type Profile = [Echo, number, number, number, number]
const release: Record<Arm, Profile> = {
  blade: ['drawn', 0.53, 1.09, 2450, 0.21],
  halberd: ['wind', 0.76, 0.87, 485, 0.41],
  claymore: ['wind', 0.66, 1.13, 760, 0.29],
  reduvia: ['links', 0.49, 1.42, 4250, 0.14],
  spear: ['wind', 0.59, 1.15, 1890, 0.21],
  rapier: ['needle', 0.44, 1.52, 3570, 0.17],
  fang: ['hook', 0.49, 0.79, 1880, 0.31],
  mercy: ['latch', 0.46, 1.24, 5140, 0.13],
  claws: ['notch', 0.55, 1.46, 3720, 0.18],
  axe: ['wind', 0.71, 0.72, 388, 0.49],
  pistol: ['crystal', 0.29, 1.57, 2940, 0.25],
  motor: ['latch', 0.47, 1.12, 4650, 0.11],
  bow: ['bolt', 0.68, 0.86, 1120, 0.36],
  scatter: ['fire', 0.71, 1.13, 765, 0.38],
  disc: ['whoop', 0.43, 1.29, 1530, 0.27],
}
const impact: Record<Arm, Parameters<Layer['strike']>> = {
  blade: ['hit', 0.63, 1.05],
  halberd: ['wall', 0.48, 0.81],
  claymore: ['weight', 0.59, 0.91],
  reduvia: ['tear', 0.57, 1.25],
  spear: ['skewer', 0.54, 1.07],
  rapier: ['skewer', 0.4, 1.43],
  fang: ['tear', 0.51, 0.98],
  mercy: ['skewer', 0.45, 1.23],
  claws: ['hit', 0.48, 1.56],
  axe: ['crush', 0.7, 0.74],
  pistol: ['blade', 0.24, 1.73],
  motor: ['hit', 0.27, 1.26],
  bow: ['skewer', 0.51, 0.88],
  scatter: ['crush', 0.43, 1.34],
  disc: ['wall', 0.34, 1.18],
}
export function voiceMix(cue: Voice, { play, strike, sweep }: Layer) {
  const [phase, arm] = cue.split(':') as [SoundStep, Arm]
  const [id, level, rate, air, tail] = release[arm]
  if (phase === 'contact') {
    strike(...impact[arm])
    sweep('noise', Math.min(7800, air * 1.75), 280, 0.092, 0.22)
    sweep('sine', 110 + air * 0.024, 49, 0.09 + tail * 0.33, arm === 'motor' ? 0.11 : 0.236)
    switch (arm) {
      case 'spear':
        play('links', 0.26, 1.23, 0.032)
        sweep('sine', 1910, 905, 0.16, 0.095)
        break
      case 'rapier':
        sweep('sine', 2840, 2280, 0.244, 0.074, 0.018)
        play('needle', 0.29, 1.76, 0.039)
        break
      case 'mercy':
        strike('tear', 0.42, 1.31, 0.07)
        sweep('triangle', 406, 92, 0.096, 0.18, 0.024)
        break
      case 'reduvia':
        play('links', 0.36, 1.85, 0.067)
        break
      case 'fang':
        play('hook', 0.38, 0.83, 0.041)
        strike('skewer', 0.23, 0.87, 0.105)
        break
      case 'claws':
        strike('tear', 0.38, 1.7, 0.044)
        strike('blade', 0.29, 1.93, 0.095)
        break
      case 'halberd':
        strike('parry', 0.36, 1.14, 0.034)
        for (const f of [547, 1472, 3117]) sweep('sine', f * 1.042, f, 0.73, 0.045, 0.043)
        break
      case 'claymore':
        strike('blade', 0.53, 0.74, 0.02)
        play('drawn', 0.4, 0.84, 0.068)
        sweep('noise', 1264, 74, 0.38, 0.36, 0.039)
        break
      case 'blade':
        strike('tear', 0.18, 1.16, 0.032)
        break
      case 'axe':
        strike('weight', 0.51, 0.87, 0.137)
        play('hammer', 0.35, 0.64, 0.118)
        sweep('sine', 96, 33, 0.45, 0.25, 0.14)
        break
      case 'pistol':
        play('crystal', 0.17, 1.35)
        break
      case 'disc':
        sweep('triangle', 1360, 570, 0.233, 0.082)
        play('links', 0.21, 2.02, 0.052)
        break
      case 'scatter':
        play('fire', 0.43, 0.81, 0.033)
        break
      case 'bow':
        play('bolt', 0.41, 0.72, 0.064)
        break
      case 'motor':
        play('notch', 0.31, 1.93, 0.019)
        break
    }
    return
  }
  const art = phase === 'skill',
    heavy = phase === 'charge'
  const v = heavy ? 0.82 : art ? 0.94 : 1
  play(id, level, rate * v)
  sweep('noise', air, 122, tail / v, arm === 'motor' ? 0.14 : 0.27, 0, 0.025 * v)
  switch (arm) {
    case 'blade':
      strike('blade', 0.41, 1.06 * v)
      if (art) {
        play('needle', 0.44, 1.61, 0.061)
        strike('parry', 0.21, 1.26, 0.081)
      }
      break
    case 'halberd':
      strike('wall', 0.18, 0.82 * v, 0.084)
      play('links', 0.33, 0.89 * v, 0.015)
      if (art) for (const f of [899, 1874, 2645]) sweep('sine', f * 1.031, f, 0.69, 0.062, 0.048)
      break
    case 'claymore':
      strike('blade', 0.49, 0.75 * v)
      play('drawn', 0.34, 0.68, 0.083)
      if (art) play('hammer', 0.42, 0.83, 0.107)
      break
    case 'reduvia':
      strike('blade', 0.25, 1.48 * v)
      sweep('noise', 1350, 3200, 0.085, 0.21)
      break
    case 'spear':
      sweep('noise', 820, 3950, art ? 0.31 : 0.147, 0.23)
      if (art) play('wind', 0.32, 1.11, 0.13)
      break
    case 'rapier':
      sweep('sine', 1493, 3361, 0.132, 0.07, 0, 0.026)
      sweep('noise', 844, 5647, 0.156, 0.22, 0.01, 0.033)
      break
    case 'fang':
      play('wind', 0.48, 1.42 * v, 0.051)
      if (art) play('hook', 0.23, 1.19, 0.223)
      break
    case 'mercy':
      play('drawn', 0.39, 1.48 * v, 0.031)
      if (art) play('wind', 0.36, 1.33, 0.033)
      break
    case 'claws':
      play('needle', 0.27, 1.76 * v, 0.029)
      play('drawn', 0.26, 1.48 * v, 0.075)
      break
    case 'axe':
      play('notch', 0.43, 0.603, 0.018)
      strike('blade', 0.28, 0.65, 0.094)
      sweep('triangle', 78, 41, 0.42, 0.22, 0.137)
      break
    case 'pistol':
      sweep('sine', 604, 1863, 0.194, 0.066, 0.024, 0.061)
      if (art) play('crystal', 0.42, 0.74, 0.11)
      break
    case 'motor':
      sweep('sine', 192, 41, 0.108, 0.208, 0.008)
      if (art) strike('weight', 0.22, 1.57)
      break
    case 'bow':
      play('latch', 0.46, 0.74)
      if (art) play('wind', 0.66, 0.86, 0.034)
      break
    case 'scatter':
      sweep('sine', 152, 30, 0.318, 0.25)
      if (art) play('fire', 0.5, 0.67, 0.089)
      break
    case 'disc':
      for (let i = 0; i < (art ? 6 : 3); i++) sweep('noise', 4100, 520, 0.14, 0.192, i * 0.084, 0.05)
      if (art) play('links', 0.28, 1.87, 0.123)
      break
  }
  if (heavy || art) sweep('sine', 196, 45, art ? 0.3 : 0.2, art ? 0.19 : 0.147, 0.012)
}
