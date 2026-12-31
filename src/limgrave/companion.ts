import type { Run } from './game.ts'
import type { Enemy } from './enemies.ts'
import {
  add,
  clearPath,
  dir,
  dist,
  dot,
  move,
  toward,
  turn,
  walkable,
  type Circle,
  type Point,
} from './routes.ts'
import { moves } from './moves.ts'

export type Ally = Circle & {
  life: number
  face: Point
  cd: number
  safe: number
  evading: number
  evadeCD: number
  sidestep: Point
  hurt: number
  marked: boolean
  attention: number
  pressure: number
  hold: number
  flank: number
}

export function summonAt(player: Point): Ally {
  return {
    x: player.x + 1.8,
    z: player.z - 0.65,
    r: 0.5,
    life: 8,
    face: dir(0, -1),
    cd: 1.3,
    safe: 0,
    evading: 0,
    evadeCD: 0.69,
    sidestep: dir(1, 0),
    hurt: 0,
    marked: false,
    attention: 0,
    pressure: 0,
    hold: 0,
    flank: 1,
  }
}

// The decision is made only between combos. A dead ally remains the aim
// point of a committed swing, never a reason to swivel the axe mid-swing.
export function quarry(g: Run, e: Enemy): Circle {
  return e.kind === 'king' && g.ally?.marked ? g.ally : g.player
}
export function pickQuarry(g: Run, boss: Enemy) {
  const a = g.ally
  if (!a || boss.kind !== 'king') return
  if (a.life <= 0) {
    a.marked = false
    return
  }
  if (a.hold > 0) return
  const hero = 1.5 + a.pressure + Math.max(0, 6.3 - dist(g.player, boss)) * 0.86
  const spirit = a.attention + Math.max(0, 5.8 - dist(a, boss)) * 0.91
  const next = a.attention > 0.55 && spirit > hero + (a.marked ? -0.42 : 0.32)
  if (next !== a.marked) {
    a.marked = next
    a.hold = 2.38
    boss.route.length = 0
    boss.plan = 0
  }
}
export function hurtAlly(g: Run, damage: number) {
  const a = g.ally
  if (!a || a.life <= 0 || a.safe > 0 || g.shield || g.clutch?.victim === 'ally') return
  const loss = g.arts.protect(g, damage >= 3 ? 2 : 1, true)
  a.safe = 0.85
  if (!loss) return
  a.life = Math.max(0, a.life - loss)
  a.hurt = 0.36
  a.cd = Math.max(a.cd, 0.66)
  a.attention *= 0.42
  g.burst(a, 0xffd07a, a.life ? 9 : 26, 0.09, a.life ? 0.73 : 1.57)
  if (!a.life) g.say('协助者涅斐丽已退场', 1.54)
}
function shouldEvade(g: Run, a: Ally, boss: Enemy, gap: number) {
  if (a.evadeCD > 0 || a.hurt > 0 || a.cd > 1.71 || a.safe > 0) return false
  const s = moves[boss.attack]
  if (g.beam && g.beam.age > g.beam.charge - 0.16) {
    const b = g.beam
    const t = b.a + b.dir * Math.max(0, b.age - b.charge + 0.15) * b.rate
    return dot(toward(b, a), { x: Math.cos(t), z: Math.sin(t) }) > 0.883
  }
  if (g.tides.some((w) => !w.hitAlly && dist(w, a) <= w.r + 0.15 * w.speed && dist(w, a) < w.max)) return true
  if (g.firefalls.some((f) => f.delay > f.age && f.delay - f.age < 0.2 && dist(f, a) < f.r)) return true
  if (!boss.wind || boss.wind > 0.19 || s.form === 'rain') return false
  if (s.form === 'leap') return dist(boss.zone, a) < s.reach
  return (
    s.form !== 'quake' &&
    s.form !== 'flame' &&
    gap < s.reach + Math.max(0, s.step) + a.r &&
    dot(toward(boss, a), boss.aim) > Math.cos(s.arc + 0.05)
  )
}

export function companionTurn(g: Run, a: Ally, boss: Enemy, dt: number) {
  a.pressure *= Math.exp(-dt * 0.68)
  a.attention *= Math.exp(-dt * 0.51)
  a.hold = Math.max(0, a.hold - dt)
  a.cd = Math.max(0, a.cd - dt)
  a.safe = Math.max(0, a.safe - dt)
  a.hurt = Math.max(0, a.hurt - dt)
  a.evadeCD = Math.max(0, a.evadeCD - dt)
  a.face = toward(a, boss)
  const gap = dist(a, boss)
  if (g.shield) {
    a.marked = false
    a.evading = a.hold = 0
    a.cd = Math.max(a.cd, 0.69)
  } else if (shouldEvade(g, a, boss, gap)) {
    a.evading = 0.33
    a.safe = 0.295
    a.evadeCD = 3.84
    const radial = g.tides.length || moves[boss.attack].form === 'leap'
    a.sidestep = turn(a.face, radial ? (g.tides.length ? 0 : Math.PI) : a.flank * 1.38)
    if (!walkable(g.room, add(a, a.sidestep, 1.8), a.r)) a.sidestep = turn(a.sidestep, Math.PI)
    g.burst(a, 0xeebb63, 5, 0.064, 0.46)
  }
  if (a.evading > 0) {
    move(g.room, a, a.sidestep, Math.min(dt, a.evading) * 7.6)
    a.evading = Math.max(0, a.evading - dt)
    return
  }
  if (a.hurt > 0) {
    move(g.room, a, a.face, -dt * 4.8 * a.hurt)
    return
  }

  // Hold a flank rather than orbiting in step with the player. Leave a
  // clear lane to the open shoulder during a riposte and the graft.
  const yielding = g.shield || !!g.duel.executing || boss.stun > 0
  const spacing = yielding ? 3.72 : 2.38
  const side = turn(toward(boss, g.player), a.flank * 1.83)
  let flank = add(boss, side, spacing)
  if (!walkable(g.room, flank, a.r)) {
    const other = add(boss, turn(toward(boss, g.player), -a.flank * 1.83), spacing)
    if (walkable(g.room, other, a.r)) {
      flank = other
      a.flank *= -1
    }
  }
  if (gap < boss.r + a.r + 0.15) move(g.room, a, a.face, -dt * 5.4)
  else if (yielding || gap > 2.88 || (!a.marked && dist(flank, a) > 1.2)) {
    let v = toward(a, flank)
    if (!yielding && gap > 4.56) v = a.face
    if (gap < 2.55 && dot(v, a.face) > 0.42)
      v = turn(a.face, Math.sign(a.face.x * v.z - a.face.z * v.x || 1) * 1.67)
    if (dist(flank, a) > 0.31) move(g.room, a, v, dt * (yielding ? 4.58 : 3.87))
  }
  if (dist(a, g.player) < 1.62) move(g.room, a, toward(g.player, a), dt * 4.56)
  if (!yielding && dist(a, boss) < 2.97 && a.cd <= 0 && clearPath(g.room, a, boss, 0.06, false)) {
    a.cd = 2.04
    g.hit(boss, 4.51 * (g.arts.oath > 0 ? 1.22 : 1), undefined, 3, undefined, false, 'plain', 'ally')
    g.burst(add(a, a.face, 1.19), 0xdaa853, 5, 0.094, 0.48)
    g.sound.fx('cutAir')
  }
}
