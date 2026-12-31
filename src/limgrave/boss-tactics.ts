import type { Enemy } from './enemies.ts'
import type { Run } from './game.ts'
import { quarry } from './companion.ts'
import { clearPath, dist, dot, place, random, toward } from './routes.ts'
import type { Move } from './moves.ts'

// Read visible actions, with a delay. Never poll input or sample the loot RNG.
export type Read = {
  rollUntil?: number
  exit?: 'inside' | 'side' | 'away'
  sawRoll?: boolean
  trained?: number
  readUntil?: number
  flaskUntil?: number
  lastFlask?: number
  delay?: number
  rainAfter?: number
  grabbedAt?: number
  recent?: Move[]
  hoofAfter?: number
  exposed?: number
  start?: number
  trade?: number
  thrustAfter?: number
  windAfter?: number
  rootGap?: number
}

export function canKick(g: Run, e: Enemy) {
  return (
    e.kind === 'sentry' &&
    g.floor === place.moor &&
    (e.read.hoofAfter ?? 0) <= g.time &&
    dist(e, g.player) < 3.18 &&
    dot(e.face, toward(e, g.player)) < -0.59 &&
    clearPath(g.room, e, g.player, 0.065, false)
  )
}
export function freeCounter(g: Run, e: Enemy) {
  return (
    !e.stun &&
    !e.follow &&
    !e.wind &&
    !e.swing &&
    !e.guard &&
    !g.shield &&
    e.hp > 0 &&
    e.rest > 0 &&
    (e.read.exposed ?? 0) > g.time
  )
}
// A clean evasion grants one attack against the unbraced stance.
// The whole chain must finish. A stagger cannot create a second bonus.
export function recover(g: Run, e: Enemy) {
  if (e.follow || e.read.start === undefined || g.lastHurt >= e.read.start || g.shield || g.hp <= 0) return
  if (e.kind !== 'king' && e.kind !== 'sentry' && !e.captain) return
  const gap = dist(e, g.player)
  const window =
    e.attack === 'rearKick' || e.attack === 'shieldRush'
      ? 0.87
      : e.attack === 'greatshield' || e.attack === 'fall' || e.attack === 'vault'
        ? 1.05
        : e.attack === 'split' || e.attack === 'advance' || e.attack === 'goldenThrust'
          ? 0.8
          : e.attack === 'last' || e.attack === 'rising' || e.attack === 'hammer' || e.attack === 'burrow'
            ? 0.93
            : e.attack === 'rootWhip' || (e.attack === 'reverse' && e.captain)
              ? 0.762
              : 0
  if (!window || gap > 5.04 || !clearPath(g.room, e, g.player, 0.066, false)) return
  e.read.exposed = g.time + window
  e.rest = Math.max(e.rest, window + 0.09)
  e.land = window
  e.guard = false
  g.burst(e, 0xe3c184, 5, 0.052, 0.71)
}
function variation(e: Enemy, salt: number) {
  return random(((e.seed * 1e7) | 0) ^ (salt * 104729) ^ (e.routine * 3323) ^ (e.turn * 73))()
}
export function readMotion(g: Run, e: Enemy) {
  const r = e.read
  if (!g.roll) r.sawRoll = false
  else if (!r.sawRoll && g.roll < 0.42) {
    r.sawRoll = true
    const d = dot(toward(e, g.player), g.rollDir)
    const next = d > 0.46 ? 'away' : d < -0.41 ? 'inside' : 'side'
    r.trained = r.exit === next && (r.readUntil ?? 0) > g.time ? Math.min(3, (r.trained ?? 1) + 1) : 1
    r.readUntil = g.time + 5.8
    r.exit = next
    r.rollUntil = g.time + 0.74
  }
  const m = g.duel
  if (m.action !== 'drink' || m.age < 0.18 || m.age > 0.55 || (r.lastFlask ?? -5) + 3.8 > g.time) return
  if (
    dist(e, g.player) < 4.35 ||
    dist(e, g.player) > 12.5 ||
    dot(e.face, toward(e, g.player)) < -0.18 ||
    !clearPath(g.room, e, g.player, 0.12)
  )
    return
  r.lastFlask = g.time
  if (variation(e, 34) < 0.68) r.flaskUntil = g.time + 0.47
}

// Weight the move pool without repeating identical openers. Recovery and
// stagger are always honoured, even if the opponent starts healing.
function select(e: Enemy, pool: [Move, number][]): Move {
  const history = e.read.recent ?? []
  let total = 0
  for (const pair of pool) {
    const move = pair[0]
    if (move === e.attack || move === history[0]) pair[1] *= 0.045
    else if (move === history[1]) pair[1] *= 0.36
    total += pair[1]
  }
  let ticket = variation(e, 89) * total
  for (const [move, weight] of pool) {
    ticket -= weight
    if (ticket < 0) return move
  }
  return pool[0][0]
}

function margit(g: Run, e: Enemy, d: number): Move {
  const r = e.read
  if (e.rage && !e.phaseTurn) return 'fall'
  const leap = e.rage ? 'fall' : 'caneFall'
  if ((r.flaskUntil ?? 0) > g.time && d >= 4.1 && d < 12.6 && !g.shots.some((b) => b.foe)) {
    r.flaskUntil = 0
    return 'knife'
  }
  if (dot(e.face, toward(e, g.player)) < -0.38 && d < 3.18 && e.attack !== 'tail') return 'tail'
  const pressing = e.salvo > 0.48 && e.react <= 0
  if (
    e.rage &&
    d > 3.28 &&
    d < 6.27 &&
    (r.thrustAfter ?? 0) < g.time &&
    ((r.exit === 'away' && (r.readUntil ?? 0) > g.time) || pressing)
  )
    return 'goldenThrust'
  if (d > 4.42) {
    if (
      d < 12.35 &&
      r.exit === 'away' &&
      (r.trained ?? 0) > 1 &&
      (r.readUntil ?? 0) > g.time &&
      e.attack !== 'castBack'
    )
      return 'knife'
    if (d > 11.4) return leap
    return select(e, [
      [leap, d > 6.8 ? 4 : 1],
      ['knife', pressing ? 3 : 1.35],
      ['dash', d > 7.3 ? 0 : 3.3],
    ])
  }
  if (e.routine === 1 && !e.rage) return 'staff'
  if (e.rage)
    return select(e, [
      ['hammer', 3.8],
      ['cleave', 3.2],
      ['staff', 1.9],
      ['fall', d > 3.6 ? 2.2 : 0.36],
      ['dash', d > 3.14 ? 1.7 : 0.5],
    ])
  return select(e, [
    ['staff', 3.5],
    ['cross', d < 3.65 ? 2.1 : 0.5],
    ['dash', d > 3.1 ? 2.7 : 1.1],
    ['caneFall', d > 3.5 ? 1.3 : 0.41],
  ])
}
function godrick(g: Run, e: Enemy, d: number): Move {
  const target = quarry(g, e)
  const pressed = target === g.player && e.salvo > 0.5 && e.react <= 0
  if (e.rage) {
    if (!e.phaseTurn) return 'sweep'
    const canGrab = d < 4.35 && (e.read.grabbedAt ?? -10) + 6.4 <= g.time
    const rain = (e.read.rainAfter ?? 0) <= g.time
    if (canGrab && target === g.player && g.blocking && g.blockAge > 0.39) return 'bite'
    if (rain && (d > 5.6 || (e.phaseTurn === 1 && variation(e, 22) < 0.56))) return 'rain'
    if (d > 5.25)
      return select(e, [
        ['vault', 3.6],
        ['sear', d > 10.9 ? 0.22 : 3],
        ['rush', d > 7.9 ? 0.1 : 1.8],
        ['rain', rain ? 4 : 0],
      ])
    return select(e, [
      ['bite', canGrab ? 4.36 : 0],
      ['rain', rain ? 3.7 : 0],
      ['pulse', 3.1],
      ['reap', 1.2],
      ['sweep', 1.3],
      ['gale', 1.32],
      ['axe', 1],
      ['vault', 0.97],
    ])
  }
  if (pressed && d > 4.3 && d < 8.5 && e.attack !== 'gale' && variation(e, 42) < 0.63) return 'gale'
  if (d > 5.2)
    return select(e, [
      ['storm', d < 13.7 && (e.read.windAfter ?? 0) < g.time ? (pressed ? 5.2 : 1.75) : 0],
      ['vault', d > 7 ? 5 : 1.3],
      ['drag', d > 7.8 ? 0.04 : 2.37],
      ['rush', d > 8 ? 0.05 : pressed ? 4 : 2.11],
    ])
  if (e.routine === 1) return 'axe'
  return select(e, [
    ['reap', 3],
    ['gale', 2.21],
    ['pulse', d < 4.57 ? 3.2 : 0.42],
    ['axe', 2.35],
    ['drag', d > 3.74 ? 2.8 : 0.32],
    ['vault', 0.76],
  ])
}
export function bossMove(g: Run, e: Enemy, d: number) {
  const attack = g.miniboss ? margit(g, e, d) : godrick(g, e, d)
  const r = e.read
  r.recent = [attack, ...(r.recent ?? []).slice(0, 1)]
  return attack
}

// The whole duration is determined on wind-up. Holding the staff at the
// apex cannot extend a warning that has already flashed.
export function holdTime(e: Enemy) {
  if (e.attack === 'staff')
    return 0.12 + variation(e, 4) * 0.61 + (e.read.exit === 'inside' && (e.read.trained ?? 0) > 1 ? 0.195 : 0)
  if (e.attack === 'split') return 0.07 + variation(e, 13) * 0.32
  if (e.attack === 'lance') return variation(e, 9) * 0.22
  if (e.attack === 'hammer') return 0.15 + variation(e, 3) * 0.31
  if (e.attack === 'last') return variation(e, 6) * 0.36
  if (e.attack === 'quake') return variation(e, 7) * 0.21
  if (e.attack === 'ruin') return 0.07 + variation(e, 8) * 0.42
  return 0
}

export function bossFollow(g: Run, e: Enemy): Move | undefined {
  const d = dist(e, quarry(g, e))
  const chance = variation(e, 17)
  if (g.miniboss) {
    const exit = (e.read.rollUntil ?? 0) > g.time ? e.read.exit : undefined
    const behind = dot(e.aim, toward(e, g.player)) < -0.23
    switch (e.attack) {
      case 'flurry':
        // The third cut only answers a player who trades during the chain.
        if (e.rage && !behind && (e.read.trade ?? -9) + 1.28 > g.time && d < 3.04) return 'hammer'
        return
      case 'cross':
      case 'staff':
      case 'dash':
        if (d < 3.22 && behind) return exit === 'inside' || chance < 0.42 ? 'tail' : undefined
        if (exit === 'away' && d > 3.6) return d < 10 && chance < 0.53 ? 'knife' : undefined
        if (d < 3.25 && (exit === 'side' || exit === 'inside')) return 'dagger'
        if (e.attack === 'dash') return e.rage ? 'holy' : 'cross'
        if (e.attack === 'cross' && !e.rage) return
        return d < 3.1 && chance < 0.73 ? 'dagger' : undefined
      case 'dagger':
        if (exit === 'away' || behind) return
        return e.rage || exit === 'side' || chance < 0.42 ? 'flurry' : undefined
      case 'knife':
        if (
          d > 3.2 &&
          d < 13.6 &&
          ((e.rage && chance < 0.53) ||
            (e.read.exit === 'away' && (e.read.trained ?? 0) > 1 && (e.read.readUntil ?? 0) > g.time))
        ) {
          e.read.trained = 0
          return 'castBack'
        }
        return d > 4.9 && d < 11.8 && chance < 0.57 ? (e.rage ? 'fall' : 'caneFall') : undefined
      case 'cleave':
        return behind ? undefined : 'holy'
      case 'holy':
        if (!behind && d >= 3.5 && d < 6.27 && (e.read.thrustAfter ?? 0) < g.time) return 'goldenThrust'
        return d < 3.7 && !behind && chance < 0.35 ? 'staff' : undefined
    }
    return
  }
  switch (e.attack) {
    case 'drag':
      return 'rising'
    case 'reap':
      return 'hook'
    case 'hook':
      return d < 5.24 && chance < 0.82 ? 'last' : undefined
    case 'pulse':
      return 'quake'
    case 'quake':
      return e.rage && (d < 7.1 || chance < 0.58) ? 'ruin' : undefined
    case 'storm':
      return d > 4.1 && d < 14.8 && clearPath(g.room, e, quarry(g, e), 0.15, false) ? 'backwind' : undefined
    case 'gale':
      if (d > 5.16 && d < 13.75 && (e.read.windAfter ?? 0) < g.time) return 'storm'
      return d > 4.6 ? 'rush' : chance < 0.52 ? 'vault' : 'reap'
    case 'rush':
      return 'vault'
  }
}
