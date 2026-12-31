import type { Kind, Relic } from './arsenal.ts'
import type { Run } from './game.ts'
import { strokeOf } from './technique.ts'
import { currentAsh } from './ashes.ts'

// In a key: time on the motion clock, knee bend and weight transfer (sprite
// pixels), shoulder turn, vertical travel of the grip, wrist roll, counter-arm
// reach, then the pitch of the blade. The edge itself follows the hit trace.
// First and last keys are the unmodified moving stance, not a frozen pose.
type Key = [number, number, number, number, number, number, number, number]
type Track = Key[]
const start: Key = [0, 0, 0, 0, 0, 0, 0, 0],
  end: Key = [1, 0, 0, 0, 0, 0, 0, 0]
const book: Record<Kind | Relic, Track> = {
  spear: [
    [0.18, 3, -3, -0.16, 0.044, -0.08, 0.11, -0.025],
    [0.31, 4, -1, -0.03, 0.065, -0.07, 0.043, 0.014],
    [0.54, 1, 5, 0.21, 0.021, 0.05, -0.21, 0.013],
    [0.69, 3, 6, 0.23, -0.013, 0.12, -0.23, -0.012],
    [0.83, 2, -1, -0.06, -0.026, 0.02, -0.082, 0.032],
  ],
  blade: [
    [0.21, 1, -2, -0.13, -0.04, -0.24, 0.07, 0.08],
    [0.42, -1, 2, 0.07, 0.03, -0.06, -0.04, 0],
    [0.67, 2, 3, 0.24, -0.04, 0.18, -0.09, 0.04],
    [0.82, 1, 1, 0.06, 0.02, 0.13, -0.04, -0.07],
  ],
  claymore: [
    [0.16, 3, -3, -0.18, -0.09, -0.24, 0, 0.16],
    [0.27, -1, -4, -0.23, 0.08, -0.26, 0, -0.07],
    [0.55, 3, 3, 0.19, 0.03, -0.04, 0, 0],
    [0.72, 5, 5, 0.28, -0.09, 0.17, 0, 0.08],
    [0.87, 4, 2, 0.12, -0.08, 0.1, 0, 0.16],
  ],
  halberd: [
    [0.22, 3, -3, -0.32, 0.06, -0.19, 0, 0],
    [0.4, 2, 1, -0.03, 0.03, -0.12, 0, -0.04],
    [0.63, 0, 4, 0.34, 0.02, 0.15, 0, 0],
    [0.77, -1, 3, 0.25, 0.07, 0.3, 0, -0.15],
  ],
  rapier: [
    [0.24, 2, -3, -0.21, 0.082, -0.38, 0.16, -0.06],
    [0.39, 1, 3, 0.12, 0.049, -0.17, -0.108, 0],
    [0.58, 1, 5, 0.13, 0.044, 0.12, -0.19, 0.017],
    [0.73, 0, -1, -0.08, 0.066, -0.18, -0.042, -0.07],
  ],
  reduvia: [
    [0.22, 5, -2, 0.29, 0.127, 0.94, 0.08, -0.115],
    [0.41, 4, 3, 0.21, 0.048, 0.79, -0.103, 0],
    [0.63, 2, 4, -0.29, -0.074, 0.32, -0.14, 0.08],
    [0.78, 3, -3, -0.25, 0.01, -0.14, 0.09, 0.11],
  ],
  mercy: [
    [0.24, 4, -2, -0.26, -0.112, 0.45, 0.13, 0.18],
    [0.46, 4, 4, 0.16, 0.04, 0.07, -0.102, -0.04],
    [0.63, 1, 5, 0.17, 0.113, -0.22, -0.19, -0.1],
    [0.78, 1, -1, -0.1, 0.039, -0.38, 0.05, -0.09],
  ],
  claws: [
    [0.2, 6, -2, -0.28, -0.09, 0.32, 0.124, 0.15],
    [0.4, 1, 3, 0.06, 0.06, 0.24, -0.17, -0.11],
    [0.6, -1, 5, 0.31, 0.095, -0.08, -0.21, -0.06],
    [0.75, 4, 2, 0.17, -0.079, -0.34, 0.09, 0.21],
  ],
  fang: [
    [0.16, 2, -3, -0.09, -0.07, -0.28, 0.1, 0.14],
    [0.3, 5, -1, -0.22, -0.118, -0.32, 0.11, 0.19],
    [0.53, 1, 2, 0.19, 0.051, 0.17, -0.079, -0.06],
    [0.72, -2, 4, 0.33, 0.118, 0.31, -0.18, -0.21],
    [0.84, 1, -2, 0.12, 0.03, 0.172, -0.04, -0.12],
  ],
  axe: [
    [0.1, 4, -1, -0.15, -0.14, 0.23, 0, 0.48],
    [0.22, 0, -4, -0.22, 0.09, -0.21, 0, -0.21],
    [0.32, -3, -5, -0.21, 0.13, -0.24, 0, -0.13],
    [0.54, 3, 5, 0.16, 0.06, -0.13, 0, 0.02],
    [0.72, 6, 6, 0.25, -0.136, 0.08, 0, 0.14],
    [0.87, 5, 3, 0.21, -0.1, 0.06, 0, 0.14],
  ],
  pistol: [
    [0.21, 3, -2, -0.16, 0.055, 0.28, 0.143, -0.21],
    [0.32, -1, 3, 0.1, 0.063, 0.15, -0.069, -0.08],
    [0.67, 1, 4, 0.15, -0.02, -0.27, -0.113, 0.04],
    [0.79, 1, 2, 0.19, -0.037, -0.11, -0.088, 0.03],
  ],
  motor: [
    [0.23, 2, 2, -0.12, 0.025, -0.16, 0, 0.01],
    [0.68, 1, 1, -0.075, 0.02, -0.05, 0, 0],
  ],
  // Retain distinct handling for legacy save slots.
  bow: [
    [0.25, 4, -3, -0.21, 0.08, -0.175, 0, -0.07],
    [0.68, 1, -4, 0.12, 0.075, 0.09, 0, -0.04],
  ],
  scatter: [
    [0.2, 3, 2, -0.18, 0, 0.09, 0, 0.06],
    [0.68, 1, -4, 0.16, 0.052, -0.09, 0, -0.11],
  ],
  disc: [
    [0.2, 2, -4, -0.31, 0.064, -0.21, 0.14, 0],
    [0.55, -1, 4, 0.27, 0.056, 0.22, -0.17, 0],
    [0.74, 3, 3, 0.21, -0.061, 0.31, -0.13, 0.12],
  ],
}

const draw: Track = [
  [0.09, 3, -2, -0.17, -0.11, 0.04, 0, 0.25],
  [0.22, 6, -4, -0.34, -0.143, 0.31, 0.1, 0.18],
  [0.28, 6, -3, -0.32, -0.105, 0.26, 0.12, 0.07],
  [0.5, -2, 4, 0.19, 0.036, -0.16, -0.12, 0],
  [0.7, 3, 5, 0.31, 0.021, -0.21, -0.14, 0.04],
  [0.84, 3, 2, 0.17, 0.073, 0.32, 0.07, -0.146],
]
const retreat: Track = [
  [0.21, 5, -3, -0.26, -0.118, -0.32, 0, 0.19],
  [0.42, 4, 1, -0.08, -0.05, 0.08, 0, 0],
  [0.64, -3, 3, 0.29, 0.09, 0.29, 0, -0.14],
  [0.77, 3, -2, 0.07, 0.016, 0.045, 0.1, 0.03],
  [0.91, 6, -2, -0.14, -0.09, -0.17, 0.15, 0.16],
]
const gust: Track = [
  [0.17, 6, -3, -0.21, -0.08, -0.22, 0.08, -0.16],
  [0.24, 2, -2, -0.11, 0.145, -0.23, 0.14, -0.24],
  [0.34, 7, 1, 0.15, -0.12, -0.09, -0.06, 0.14],
  [0.65, 3, 2, 0.2, -0.057, 0.08, -0.03, 0.19],
]
const plunge: Track = [
  [0.055, 5, -2, -0.13, -0.056, -0.18, 0.04, 0.12],
  [0.15, -4, 0, -0.18, 0.21, -0.27, 0.092, -0.31],
  [0.232, -1, 4, 0.11, 0.13, 0.07, 0.03, 0.36],
  [0.34, 7, 5, 0.22, -0.11, 0.13, -0.17, 0.32],
  [0.62, 4, 4, 0.24, -0.085, 0.14, -0.19, 0.14],
  [0.88, 3, 0, 0.05, -0.07, 0.06, -0.06, -0.08],
]
const shout: Track = [
  [0.12, 4, 2, -0.13, -0.12, -0.09, 0.09, 0.18],
  [0.25, 6, 2, -0.12, -0.13, -0.12, -0.03, 0.17],
  [0.36, -4, -3, 0.07, 0.095, 0.27, 0.17, -0.24],
  [0.66, -2, -2, 0.08, 0.094, 0.2, 0.13, -0.21],
]
const finish: Track = [
  [0.15, 2, -4, -0.23, 0.02, -0.18, 0, 0.16],
  [0.27, 3, 4, 0.15, 0.057, 0.046, 0, 0],
  [0.49, 4, 4, 0.17, 0.036, 0.08, 0, 0],
  [0.64, 5, 3, 0.21, 0.063, 0.37, 0, -0.04],
  [0.74, 0, -5, -0.32, 0.09, 0.41, 0, -0.19],
  [0.84, 1, -3, -0.23, -0.063, 0.013, 0, 0.14],
]
export function movement(g: Run) {
  const d = g.duel
  const active = g.swing > 0 || d.action === 'cast' || d.action === 'throw'
  const fin = d.action === 'thrust'
  const weapon = g.weapon
  const kind = fin && weapon.kind !== 'blade' ? 'mercy' : (weapon.relic ?? weapon.kind)
  const art = d.action === 'draw' ? currentAsh(weapon) : undefined
  const iaido = art === 'unsheathe'
  const flip = kind === 'fang' && d.action === 'draw'
  const source = fin ? finish : iaido ? draw : flip ? retreat
    : art === 'assault' ? plunge
    : art === 'roar' ? shout
    : art === 'stomp' || art === 'gravity' ? gust
    : art === 'quickstep' ? book.mercy
    : art === 'pierce' ? book.spear
    : art === 'stormCaller' ? book.halberd
    : d.roaring ? book.axe
    : book[kind]
  const phase = active || fin ? d.phase : 0
  const side = fin || !g.swing ? 1 : strokeOf(g).side
  const light = kind === 'mercy' || kind === 'reduvia' || kind === 'claws'
  const mass = kind === 'axe' || kind === 'claymore' || kind === 'halberd'
  const press = d.skill || d.action === 'heavy' ? 1.1 : d.chase ? 1.15 : 0.83
  const amp = fin ? (mass ? 1.17 : light ? 0.977 : 0.98) : press
  const sample = (t: number) => {
    let l = start,
      r = end
    for (const k of source) {
      if (k[0] > t) {
        r = k
        break
      }
      l = k
    }
    const a = Math.max(0, Math.min(1, (t - l[0]) / (r[0] - l[0])))
    const u = a * a * (3 - 2 * a)
    return (key: number) => (l[key] + (r[key] - l[key]) * u) * amp
  }
  const pose = sample(phase)
  const trail = sample(Math.min(1, phase - 0.066 * Math.sin(Math.PI * phase)))
  const inertia = pose(2) - trail(2)
  const pulse = Math.sin(Math.PI * phase)
  const turn = pose(3) * side
  const power = fin ? d.impale : 0
  const tuck = iaido
    ? Math.min(1, Math.max(0, (phase - 0.032) / 0.136), Math.max(0, (0.4 - phase) / 0.13))
    : 0
  return {
    sink: pose(1) + (light ? power * 2 : 0),
    lean: pose(2),
    torque: turn,
    lift: pose(4) + power * (mass ? -0.076 : light ? 0.082 : 0.01),
    roll: pose(5) * side + power * (mass ? -0.46 : light ? 0.58 : 0),
    elbow: pose(6),
    pitch: pose(7) + power * (mass ? 0.16 : light ? -0.235 : 0),
    reach: fin ? power * 0.054 : Math.min(0, pose(2)) * 0.013,
    stride: pulse * (light ? 1.39 : mass ? 0.83 : 1.08),
    lag: inertia * 0.033,
    spring: (trail(2) - pose(2)) * 0.049,
    tuck: tuck * tuck * (3 - 2 * tuck),
    vault: art === 'assault' ? Math.min(1, Math.max(0, (d.age / d.windup - 0.16) / 0.84))
      : flip ? Math.min(1, Math.max(0, (d.age - d.contact + 0.014) / 0.302)) : 0,
  }
}
