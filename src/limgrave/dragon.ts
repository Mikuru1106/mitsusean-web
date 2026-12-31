import type { Enemy } from './enemies.ts'
import type { Run } from './game.ts'
import { add, clearPath, dist, dot, move, toward, turn, walkable, type Point } from './routes.ts'
import { hurtAlly, quarry } from './companion.ts'
import { invulnerableRoll } from './stance.ts'
import { moves } from './moves.ts'

export type Firefall = Point & { age: number; delay: number; r: number; from: Point; index: number }
export type Clutch = {
  victim: 'hero' | 'ally'
  age: number
  aim: Point
  fired: boolean
  escape?: number
  cooldown?: number
  holding?: boolean
}
export const grabDuration = 1.31
export const releaseAt = 0.86
export const ramp = (x: number) => Math.max(0, Math.min(1, x))
export function liftAt(age: number) {
  const t = ramp(age / 0.42)
  return t * t * (3 - 2 * t) * (1 - ramp((age - releaseAt) / (grabDuration - releaseAt)) ** 2)
}

export function castRain(g: Run, e: Enemy) {
  // Snapshot the marked fighter once. The player can always move out of a
  // falling ember; later waves never home in behind their warning circles.
  const target = quarry(g, e)
  const radial = toward(e, target)
  const sign = e.turn % 2 === 0 ? 1 : -1
  const from = add(e, radial, 1.24)
  const spots = [
    [0, 0, 0.98],
    [1.23 * sign, 3.04, 1.21],
    [-1.37 * sign, 3.2, 1.36],
    [0.14 * sign, 3.75, 1.54],
    [2.69 * sign, 3.39, 1.69],
    [-2.55 * sign, 3.63, 1.93],
  ]
  for (const [i, [angle, radius, delay]] of spots.entries()) {
    const p = add(target, turn(radial, angle), radius)
    if (!walkable(g.room, p, i ? 0.76 : 0.08) || dist(e, p) < 1.44) continue
    g.firefalls.push({ ...p, from, age: 0, index: i, r: i ? 1.16 : 1.32, delay })
  }
  e.read.rainAfter = g.time + 9.6
  g.sound.fx('lob')
  g.shake = Math.max(g.shake, 0.065)
}
export function rainTurn(g: Run, dt: number) {
  if (!g.firefalls.length) return
  for (const f of g.firefalls) {
    const t = f.age
    f.age += dt
    if (t < f.delay && f.age >= f.delay) {
      const inFire = (p: Point) => dist(p, f) <= f.r && clearPath(g.room, f, p, 0.025, false)
      if (inFire(g.player)) g.hurt(f, g.boss, true, moves.rain.hits, 0, false, moves.rain.label)
      if (g.ally && inFire(g.ally)) hurtAlly(g, moves.rain.hits)
      g.burst(f, 0xff9a38, 12, 0.098, f.r)
      g.burst(f, 0xffdd81, 5, 0.062)
      g.sound.fx(f.index === 0 ? 'impact' : 'cinder')
      g.shake = Math.max(g.shake, f.index === 0 ? 0.091 : 0.039)
      // Only two impacts leave visibly burning ground. The centre is a
      // clean dodge reward instead of a second invisible tick of damage.
      if (f.index === 1 || f.index === 3) g.ashPatches.push({ x: f.x, z: f.z, r: 0.82, life: 2.35 })
    }
  }
  g.firefalls = g.firefalls.filter((f) => f.age < f.delay + 0.36)
}

export function catchFighter(g: Run, e: Enemy, hero: boolean) {
  if (g.clutch || !e.rage || e.attack !== 'bite' || !g.hot || g.shield || g.duel.executing) return false
  const victim = hero ? g.player : g.ally
  if (!victim || (!hero && (!g.ally?.life || g.ally.safe > 0))) return false
  if (hero) {
    if (g.safe > 0 || g.hp <= 0) return false
    if (invulnerableRoll(g.roll)) {
      g.finesse.dodge(g)
      return false
    }
    g.duel.breakOff(g)
    g.duel.queuedDrink = g.duel.parryLeft = g.duel.parryQueue = 0
    g.duel.guarding = g.roll = g.blockAge = g.counter = g.walkWeight = 0
    g.blocking = g.walking = false
    g.finesse.clearKeys(true)
    g.facing = g.aim = toward(g.player, e)
  }
  g.clutch = { age: 0, aim: { ...e.aim }, victim: hero ? 'hero' : 'ally', fired: false }
  e.wind = e.dash = e.swing = e.land = 0
  e.follow = undefined
  e.read.grabbedAt = g.time
  e.turn++
  e.phaseTurn++
  e.contact = e.allyContact = true
  g.stop = 0.088
  g.shake = 0.149
  g.sound.fx('jaw')
  g.burst(victim, 0xeab166, 10, 0.092)
  if (!hero) g.warn('龙口擒住涅斐丽 · 打破架势可救援', 1.1)
  return true
}
// Count separated rising edges only. A held key or a buffered pre-bite roll
// cannot win the struggle. The residual landing still costs one hit.
export function struggle(g: Run) {
  const c = g.clutch
  if (!c || c.victim !== 'hero' || c.age > releaseAt + 0.09 || (c.escape ?? 0) >= 3 || (c.cooldown ?? 0) > 0)
    return
  c.cooldown = 0.105
  c.escape = (c.escape ?? 0) + 1
  const success = c.escape === 3
  g.sound.fx(success ? 'shatter' : 'guard')
  g.burst(g.player, success ? 0xffe5a1 : 0xff9d56, success ? 17 : 6, 0.073, 1.36)
  g.shake = Math.max(g.shake, success ? 0.15 : 0.065)
  if (success) c.age = Math.max(c.age, releaseAt)
}
export function clutchTurn(g: Run, e: Enemy, dt: number) {
  const c = g.clutch
  if (!c) return
  const hero = c.victim === 'hero'
  const victim = hero ? g.player : g.ally
  if (!victim || e.stun > 0 || e.hp <= 0 || (!hero && !g.ally?.life)) {
    g.clutch = undefined
    return
  }
  c.age += dt
  e.face = e.aim = c.aim
  if (c.age < releaseAt) {
    const seat = add(e, c.aim, e.r + victim.r + 0.54)
    move(g.room, victim, toward(victim, seat), Math.min(dist(victim, seat), dt * 7.5))
    if (c.age >= 0.48 && !c.fired) {
      c.fired = true
      g.sound.fx('jet')
      g.shake = 0.112
    }
  } else {
    const t = ramp((c.age - releaseAt) / (grabDuration - releaseAt))
    move(g.room, victim, c.aim, dt * 7.8 * (1 - t * 0.8))
  }
  if (c.age < grabDuration) return
  g.clutch = undefined
  const escaped = hero && c.escape === 3
  e.rest = escaped ? 2.36 : 1.74
  e.land = 0.59
  g.sound.fx('stone')
  g.burst(victim, 0xffa24d, 26, 0.112, 1.54)
  if (hero) {
    g.hurt(e, e, true, escaped ? 1 : moves.bite.hits, 0, false, moves.bite.label)
    if (escaped && g.hp > 0) g.warn('挣脱龙口 · 伤害减轻', 1.05)
  } else hurtAlly(g, moves.bite.hits)
  g.shake = Math.max(g.shake, 0.21)
  g.stop = Math.max(g.stop, 0.09)
}

export function behindBreath(g: Run, e: Enemy) {
  return (
    !!g.beam &&
    g.beam.age >= g.beam.charge &&
    dot(e.face, toward(e, g.player)) < -0.34 &&
    dist(e, g.player) < 4.28
  )
}
