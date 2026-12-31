import type { Run } from './game'

// Age runs on the action clock. A single hit stop separates the entry
// and extraction, which land 2.50 seconds apart during uninterrupted play.
export const thrust = { lead: 0.39, hold: 2.348, stop: 0.152, recovery: 0.495 } as const
export const braceAt = [0.85 - thrust.stop, 1.32 - thrust.stop] as const
export const pullLead = 0.3
export const withdrawAt = thrust.lead + thrust.stop + thrust.hold
export const accents = [
  [thrust.lead + braceAt[0], 'brace'],
  [thrust.lead + braceAt[1], 'shift'],
  [thrust.lead + thrust.hold - pullLead, 'pullWind'],
] as const

function ramp(t: number) {
  const x = Math.max(0, Math.min(1, t))
  return x * x * (3 - 2 * x)
}

// Use the same action clock for the planted foot, hilt, and pull-out.
// The point stays planted through the two grip accents. The wide recovery
// starts only after the release, so the weapon cannot sweep the victim twice.
export function criticalPose(g: Run) {
  const m = g.duel
  if (!m.executing) return
  const w = g.weapon.kind === 'blade' ? g.weapon.relic : 'mercy'
  const close = w === 'mercy' || w === 'reduvia' || w === 'claws'
  const heavy = w === 'axe' || w === 'claymore' || w === 'halberd' || w === 'fang'
  const long = w === 'spear' || w === 'halberd' || w === 'rapier'
  const high = m.executing.kind === 'king'
  const t = m.age - m.contact
  const retreat = ramp((t + 0.052) / (heavy ? 0.21 : close ? 0.116 : 0.154)) * (1 - ramp((t - 0.19) / 0.29))
  const turn = ramp(t / (heavy ? 0.19 : 0.126)) * (1 - ramp((t - 0.203) / 0.244))
  const wind = ramp(m.age / 0.238) * (1 - ramp((m.age - m.windup + 0.169) / 0.166))
  const drive = m.impale
  // Tie the wrist rebound to the action clock, including after a pause.
  const settle = Math.sin(Math.PI * ramp((t-.211)/.26))
  return {
    step: (close ? 0.252 : long ? 0.073 : 0.164) * drive -
      (heavy ? 0.263 : long ? 0.209 : 0.144) * retreat - (heavy ? 0.097 : 0.04) * wind,
    lift: (high ? 0.092 : close ? -0.037 : 0) * drive - 0.023 * m.strain -
      (heavy ? 0.09 : 0.043) * retreat + .031 * settle,
    pitch: (high ? -0.245 : close ? -0.12 : -0.07) * drive -
      (heavy ? 0.63 : close ? 0.25 : 0.127) * wind + (heavy ? 0.31 : close ? -0.35 : 0.142) * turn,
    yaw: (long ? 0.07 : heavy ? 0.61 : close ? 0.43 : 0.29) * turn,
    roll: (close ? 0.5 : long ? 0.08 : 0.24) * (turn - 0.63 * wind) - .135*settle,
    grip: (long ? -0.055 : 0) * drive - (long ? 0.122 : 0.064) * retreat,
    shift: (heavy ? 0.065 : 0.028) * wind - (heavy ? 0.12 : 0.064) * retreat,
  }
}
