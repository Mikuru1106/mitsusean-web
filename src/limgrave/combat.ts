import { add, bladeSpace, clearPath, dir, dist, dot, gateWidth, move, normal, roomContains, toward, turn, walkable } from './routes.ts'
import type { BladeSurface, Point } from './routes.ts'
import { canStartParry, parryLength, parryCost, parryClose, rollLength } from './stance.ts'
import type { Run, Controls, Shot } from './game.ts'
import { detonate, impact, registerShot } from './ballistics.ts'
import { moveFor, schoolOf, strokeOf } from './technique.ts'
import { accents } from './finisher.ts'
import { voice } from './timbre.ts'
import { moves } from './moves.ts'
import { details, discSlash, memorySpell, ranged, recockTime } from './tempering.ts'
import { artOf, relics, type Relic } from './arsenal.ts'
import { currentAsh, ashCooldown, type Ash } from './ashes.ts'
import type { Motion } from './stance.ts'

// Wind-up, damaging interval, recovery, stamina, reach, half-arc, power,
// posture and forward travel. The renderer uses the same trace as the hit test.
type Attack = {
  pre: number
  active: number
  post: number
  cost: number
  range: number
  arc: number
  power: number
  poise: number
  step: number
}
const swing = (
  pre: number,
  active: number,
  post: number,
  cost: number,
  range: number,
  arc: number,
  power: number,
  poise: number,
  step: number,
): Attack => ({ pre, active, post, cost, range, arc, power, poise, step })
const strikes = {
  first: swing(0.118, 0.138, 0.282, 15, 2.27, 1.38, 8, 10, 0.64),
  second: swing(0.136, 0.143, 0.269, 16, 2.32, 1.46, 8.6, 12, 0.65),
  third: swing(0.196, 0.15, 0.36, 20, 2.76, 0.65, 13, 17, 0.86),
  heavy: swing(0.348, 0.168, 0.422, 27, 2.66, 0.91, 14, 20, 0.88),
  draw: swing(0.294, 0.13, 0.416, 27, 2.78, 1.19, 19.5, 28, 1.92),
  counter: swing(0.181, 0.145, 0.33, 21, 2.53, 1.34, 14.7, 24, 0.77),
  dodge: swing(0.132, 0.14, 0.294, 15, 2.32, 1.27, 11.9, 17, 0.64),
}
const arts: Record<Relic, Attack> = {
  spear: swing(0.233, 0.368, 0.426, 23, 3.35, 0.42, 20.3, 24, 2.64),
  halberd: swing(0.46, 0.173, 0.382, 22, 0, 0, 0, 0, 0),
  claymore: swing(0.124, 0.37, 0.25, 11, 0, 0, 0, 0, 0.86),
  reduvia: swing(0.189, 0.128, 0.264, 16, 1.93, 1.44, 7.3, 7, 0.39),
  rapier: swing(0.227, 0.127, 0.38, 17, 0, 0, 0, 0, 0),
  fang: swing(0.225, 0.169, 0.405, 22, 2.82, 1.62, 15.8, 17, 0.66),
  mercy: swing(0.044, 0.235, 0.15, 11, 0, 0, 0, 0, 0),
  claws: swing(0.044, 0.235, 0.15, 11, 0, 0, 0, 0, 0),
  axe: swing(0.459, 0.624, 0.356, 26, 0, 0, 0, 0, 0.42),
}
const followUps: Partial<Record<Relic, Attack>> = {
  claymore: swing(0.139, 0.168, 0.449, 14, 2.81, 0.84, 23.7, 38, 0.61),
  rapier: swing(0.105, 0.156, 0.35, 12, 2.82, 0.425, 10.9, 12, 1.58),
  axe: swing(0.231, 0.16, 0.624, 14, 0, 0, 0, 0, 0),
  reduvia: swing(0.105, 0.128, 0.26, 16, 1.93, 1.44, 7.3, 7, 0.12),
}
// Zero-length traces are entire non-blade actions. Area effects are resolved
// once by WarArts at the same frame as their ring, never as a second sword hit.
const ashStrikes: Record<Ash, Attack> = {
  unsheathe: strikes.draw,
  quickstep: arts.mercy,
  stomp: swing(0.169, 0.136, 0.264, 16, 0, 0, 0, 0, 0),
  stormBlade: swing(0.197, 0.133, 0.286, 16, 2.11, 1.33, 6.5, 8, 0.36),
  bloody: swing(0.341, 0.182, 0.432, 24, 3.91, 1.32, 30.5, 30, 0.52),
  sacred: swing(0.368, 0.169, 0.359, 20, 2.31, 1.1, 8.5, 10, 0.27),
  roar: swing(0.24, 0.154, 0.236, 12, 0, 0, 0, 0, 0),
  pierce: swing(0.284, 0.173, 0.379, 20, 3.19, 0.34, 17.5, 19, 1.35),
  gravity: swing(0.374, 0.172, 0.267, 19, 0, 0, 0, 0, 0),
  stormCaller: swing(0.231, 0.291, 0.337, 18, 2.51, Math.PI, 11.5, 12, 0),
  assault: swing(0.439, 0.187, 0.39, 28, 2.7, 0.54, 19.8, 26, 3.65),
  wild: swing(0.174, 0.212, 0.297, 13, 2.39, 1.59, 12, 13, 0.36),
}
const strongDraw = swing(0.294, 0.13, 0.416, 27, 3.02, 0.54, 21.7, 34, 1.92)
const wildFinish = swing(0.294, 0.167, 0.46, 21, 2.78, 0.86, 21.6, 28, 1.07)
const stormFinish = swing(0.125, 0.292, 0.442, 19, 2.84, Math.PI, 15.5, 20, 0.21)
const chase = swing(0.115, 0.191, 0.35, 13, 2.72, 1.24, 13.3, 18, 3.49)
function choose(g: Run, a: Motion, combo: number, empowered: boolean, pursuit: boolean,
  strongArt = false, link = 0, roaring = false) {
  if (g.weapon.kind === 'disc') {
    if (a === 'draw') return swing(0.055, 0.35, 0.346, 23, 2.48, 0.69, 15.7, 18, 0)
    const v = discSlash
    return swing(v.pre, v.active, v.post, v.cost, v.reach, 1.55, ranged.disc.base, ranged.disc.poise, 0.69)
  }
  if (g.weapon.kind !== 'blade') return swing(0.18, 0.16, 0.29, 17, 1.68, 1.12, 4.2, 9, 0.48)
  if (pursuit) return chase
  const key = g.weapon.relic
  if (a === 'draw') {
    const k = currentAsh(g.weapon)
    if (!k && key && link) return followUps[key] ?? arts[key]
    if (!k) return key ? arts[key] : strikes.draw
    if (k === 'unsheathe' && strongArt) return strongDraw
    if (k === 'wild' && strongArt) return wildFinish
    if (k === 'stormCaller' && link === 2) return stormFinish
    return ashStrikes[k]
  }
  const base =
    a === 'heavy'
      ? strikes.heavy
      : a === 'counter'
        ? empowered
          ? strikes.counter
          : strikes.dodge
        : combo === 3
          ? strikes.third
          : combo === 2
            ? strikes.second
            : strikes.first
  if (roaring) {
    const r = key && relics[key]
    return swing(0.384, 0.19, 0.461, 34, 2.74, 1.04, 14 * (r ? r.force : 1),
      21 * (r ? r.poise : 1), 1.57 + 1.32 * g.duel.loaded)
  }
  if (!key) return base
  const r = relics[key]
  const style = moveFor(key, a, combo)
  const paired = key === 'claws' || (key === 'rapier' && a === 'heavy')
  return swing(
    base.pre * r.scale,
    paired ? (key === 'claws' ? 0.196 : 0.254) : Math.max(0.114, base.active * Math.sqrt(r.scale)),
    base.post * r.scale - (paired ? 0.064 : 0),
    Math.round(base.cost * r.cost),
    base.range * r.reach,
    base.arc * r.arc * style.arc,
    base.power * r.force,
    base.poise * r.poise,
    base.step * r.step * style.step,
  )
}
export function bladeTrace(g: Run) {
  const m = g.duel
  return choose(g, m.action, g.combo, m.empowered, m.chase, m.strongArt, m.link, m.roaring)
}
// A turn of the body can contain two separate weapon contacts. Evaluate the
// blade and its trail on the local clock of the active hand, not the torso.
function bladePattern(g: Run) {
  const m = g.duel, k = g.weapon.relic
  if (m.skill && k === 'spear' && !currentAsh(g.weapon)) return 'rush'
  if (m.skill && g.weapon.kind === 'disc') return 'flank'
  if (!m.skill && !m.roaring && (k === 'claws' || (k === 'rapier' && m.action === 'heavy'))) return 'pair'
  return 'single'
}
export function strokeClock(g: Run) {
  const m = g.duel
  const full = (m.phase - 0.27) / 0.41
  switch (bladePattern(g)) {
    case 'pair':
    case 'rush': return 2 * full - m.beat
    case 'flank': return (full - 0.68) / 0.32
    default: return full
  }
}
export function trailReach(g: Run, base: number) {
  return bladePattern(g) === 'rush' && !g.duel.beat ? 2.26 : base + g.duel.loaded * 0.37
}
export const isThrust = (g: Run) => strokeOf(g).plane === 'jab'
function refill(g: Run) {
  const w = g.weapon
  const amount = w.uncocked && w.ammo ? 0 : Math.min(g.clip - w.ammo, w.stock)
  w.stock -= amount
  w.ammo += amount
  delete w.uncocked
  g.reload = 0
}
function reload(g: Run) {
  if (!g.clip || g.reload > 0 || !g.duel.ready) return
  const w = g.weapon
  const chamber = w.uncocked && w.ammo > 0
  if (!chamber && (w.ammo === g.clip || w.stock <= 0)) return
  g.reload = chamber ? recockTime(w) / (1 + (g.haste - 1) * 0.91) : g.reloadDuration
  g.duel.begin('load', g.reload * 0.72, 0.04, g.reload * 0.28 - 0.04, chamber ? '上弦' : '装填')
  if (!chamber) g.heat = 0
  g.charge = 0
  g.sound.fx('reload')
}
function augment(g: Run) {
  const w = g.weapon
  if (g.finesse.closeUp) return
  w.strikes++
  if (!w.traits.includes('spark') || w.strikes % 9 !== 0) return
  const first = g.target()
  if (!first || dist(first, g.player) > 11.8 || !clearPath(g.room, g.player, first, 0.1, false)) return
  const power = g.damage * 6.5
  g.finesse.boltCount++
  g.bolt(first, undefined, 0xf7d993)
  g.hit(first, power)
  const next = g.enemies
    .filter((e) => e !== first && e.hp > 0 && dist(e, first) < 4.9 && clearPath(g.room, e, first, 0.1, false))
    .sort((a, b) => dist(a, first) - dist(b, first))[0]
  if (next) {
    g.bolt(next, first, 0xf6cd84)
    g.hit(next, power * 0.72)
  }
  g.sound.fx('thunder')
  g.shake = Math.max(g.shake, 0.075)
}
function spend(g: Run, n: number) {
  if (g.finesse.closeUp) return true
  if (g.stamina + 0.001 < n) {
    if (g.messageTime <= 0) g.say('精力不足', 0.53)
    return false
  }
  g.drain(n)
  return true
}
function beginSlash(g: Run, heavy: boolean, skill: boolean, link = 0) {
  const d = g.duel
  const k = skill ? currentAsh(g.weapon) : undefined
  const chase = g.weapon.relic === 'fang' && g.arts.pursuit > 0 && heavy && !skill
  const punish = d.reaction === 'guard'
  const evade = !heavy && !skill && d.reaction === 'dodge' && g.dodgeCD > 0
  const counter = !chase && !skill && heavy && g.counter > 0 && punish
  const combo = !heavy && !skill && !counter && g.comboTime > 0 ? (g.combo % 3) + 1 : 1
  const action: Motion = skill ? 'draw' : counter || chase || evade ? 'counter' : heavy ? 'heavy' : 'light'
  const roaring = action === 'heavy' && g.arts.roar > 0
  const strongArt = heavy && (k === 'unsheathe' || (k === 'wild' && link > 0))
  const s = choose(g, action, combo, punish, chase, strongArt, link, roaring)
  if (!spend(g, s.cost)) return false
  const rate = 1 + (g.haste - 1) * 0.63
  d.begin(
    action,
    s.pre / rate,
    s.active / rate,
    s.post / rate,
    skill
      ? artOf(g.weapon)
      : chase
        ? '猎犬追斩'
        : counter
          ? '防御反击'
          : evade
            ? '翻滚追击'
            : g.weapon.kind === 'disc'
              ? '反手近斩'
              : g.weapon.kind !== 'blade'
                ? g.weapon.kind === 'pistol' ? '杖击' : '弩托打击'
                : roaring ? '冲撞重击' : moveFor(g.weapon.relic, action, combo).label,
  )
  d.held = action === 'heavy'
  d.empowered = counter && punish
  d.skill = skill
  d.chase = chase
  d.link = link
  if (link && !k) {
    if (g.weapon.relic === 'axe') {
      d.beat = 2
      d.actionName = '第三震'
    } else if (g.weapon.relic === 'claymore') d.actionName = '上砍'
    else if (g.weapon.relic === 'rapier') d.actionName = '辉剑追刺'
  }
  d.strongArt = strongArt
  d.roaring = roaring
  if (strongArt) d.actionName = k === 'unsheathe' ? '居合纵斩' : '盲击重劈'
  if (k === 'bloody' && !g.finesse.closeUp) {
    g.hp--
    g.burst(g.player, 0xd4263e, 8, 0.078)
  }
  if (chase) {
    g.arts.pursuit = 0
    g.safe = Math.max(g.safe, 0.155)
  }
  if (action === 'heavy') d.heavyCount++
  else d.lightCount++
  g.combo = combo
  g.comboTime = action === 'light' ? d.end + 0.53 : 0
  g.charge = 0
  g.swing = 0.001
  g.counter = 0
  d.reaction = 'none'
  g.shotCD = d.end
  g.lookTime = d.end + 0.17
  g.slashDir = g.facing = { ...g.aim }
  g.swingHit.clear()
  g.sound.fx(k === 'assault' || (skill && !k && g.weapon.relic === 'spear') ? 'rush' : k === 'wild' || k === 'stormCaller' ? 'bladeWind'
    : k === 'quickstep' ? 'rustle' : skill ? 'sheathe' : heavy ? 'windup' : 'draw')
  return true
}
// Use the same accelerating edge on the mesh, its trail and the swept collision.
export function cutPhase(f: number, g?: Run) {
  if (f <= 0 || f >= 1) return f
  if (g) f = f ** (schoolOf(g).tempo * (g.duel.skill ? 0.94 : 1))
  return f * (0.56 + 0.44 * f * (3 - 2 * f))
}
// Trace the edge between updates, including quick cuts on slow frames.
// The same permanent geometry clips the rendered ribbon and blocks damage.
function brushStone(g: Run, start: number, end: number, distance: number, heavy: boolean, thrust: boolean) {
  const surface: BladeSurface = {}
  const steps = thrust ? 1 : Math.max(1, Math.ceil(Math.abs(end - start) / 0.1))
  for (let i = 0; i < steps; i++) {
    const axis = thrust ? g.slashDir : turn(g.slashDir, start + (end - start) * ((i + 0.5) / steps))
    const length = bladeSpace(g.room, g.player, axis.x, axis.z, distance, 0.035, surface)
    const hit = surface.hit
    if (!hit || length > distance - 0.035) continue
    const at = add(g.player, axis, length)
    // Timber, furniture footprints and doorways still clip the stroke.
    // None should spit metal sparks or cause a masonry impact.
    if ('kind' in hit) {
      if (hit.kind !== 'pillar') continue
    } else if (g.room.doors.some((d) => d.side === hit.side && dist(d, at) < gateWidth / 2)) continue
    const n = 'side' in hit ? dir(-normal[hit.side].x, -normal[hit.side].z) : toward(hit, at)
    const side = Math.sign(end - start)
    const v = thrust ? axis : { x: -axis.z * side, z: axis.x * side }
    const closing = -dot(v, n)
    if (closing < -0.08) continue // Leaving an edge touched during wind-up.
    const mass = schoolOf(g).contact * (heavy ? 1.21 + 0.12 * g.duel.loaded : 1)
    const power = Math.min(1.15, (0.4 + 0.47 * Math.max(0, closing)) * mass)
    g.duel.stoneContact = { at, normal: n, tangent: n.x * v.z - n.z * v.x, power, age: 0 }
    g.stop = Math.max(g.stop, 0.009 + 0.026 * power)
    g.shake = Math.max(g.shake, 0.061 * power)
    g.sound.fx('scrape')
    return
  }
}
function slash(g: Run, dt: number) {
  const m = g.duel,
    s = bladeTrace(g),
    p = g.player,
    d = g.slashDir
  const ash = m.skill ? currentAsh(g.weapon) : undefined
  const heavy = m.action === 'heavy' || m.action === 'draw' || m.empowered || m.chase
  g.swing = Math.max(0.001, m.phase)
  g.facing = g.aim = d
  // A held charge freezes the wind-up, including forward motion. The step
  // starts on release. Moving with WASD still allows a slow adjustment.
  const airborne = ash === 'assault'
  const stepAt = m.windup * (airborne ? 0.23 : m.action === 'heavy' ? 0.83 : 0.76)
  const stepEnd = airborne ? m.windup : m.contact
  if (!m.held && m.age >= stepAt && m.age - dt < stepEnd) {
    const span = stepEnd - stepAt
    const lunge = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u / span))) ** 2
    const step = s.step * (lunge(m.age - stepAt) - lunge(m.age - dt - stepAt))
    const stop = g.enemies.some(
      (e) => e.hp > 0 && (!airborne || e.r > 0.9) && dist(e, p) < p.r + e.r + 0.13 && dot(toward(p, e), d) > 0.3,
    )
    if (!stop) move(g.room, p, d, step)
    if (airborne && m.age < m.windup * 0.78) g.safe = Math.max(g.safe, 0.054)
  }
  if (m.skill && m.acted) g.arts.move(g, dt)
  if (m.age < m.windup || m.age - dt > m.contact) return
  if (!m.acted) {
    m.acted = true
    if (s.range > 0) g.sound.fx(voice(g.weapon, m.skill ? 'skill' : heavy ? 'charge' : 'swing'))
    if (m.skill) {
      g.arts.cast(g)
      g.arts.move(g, dt)
    }
    if (s.range > 0) augment(g)
  }
  const rel = g.weapon.relic
  const second = (m.windup + m.contact) / 2
  if (m.skill && rel === 'axe' && m.beat === 0 && m.age >= second) {
    m.beat = 1
    g.arts.cast(g)
  }
  if (s.range <= 0) return
  const pattern = bladePattern(g)
  const rush = pattern === 'rush'
  // Treat a frame that crosses the middle as two swept intervals. Both halves
  // have their own contact set, but a single resource and on-attack budget.
  if (rush || pattern === 'pair') {
    const fraction = rush ? 0.36 : 0.48
    if (!m.beat) {
      const first = rush ? { ...s, range: trailReach(g, s.range) } : s
      sweep(g, first, dt, m.windup, second, fraction)
      if (m.age < second || m.stagger) return
      m.beat = 1
      g.swingHit.clear()
      g.sound.fx(rush ? 'thrust' : voice(g.weapon, 'swing'))
    }
    sweep(g, s, dt, second, m.contact, 1 - fraction)
    return
  }
  const start = pattern === 'flank' ? m.windup + 0.68 * (m.contact - m.windup) : m.windup
  if (m.age >= start) sweep(g, s, dt, start, m.contact, 1)
}
function sweep(g: Run, s: Attack, dt: number, start: number, end: number, fraction: number) {
  const m = g.duel, p = g.player, d = g.slashDir
  const variant = g.weapon.relic
  const ash = m.skill ? currentAsh(g.weapon) : undefined
  const heavy = m.action === 'heavy' || m.action === 'draw' || m.empowered || m.chase
  const thrust = isThrust(g)
  const progress = (at: number) => cutPhase(Math.max(0, Math.min(1, (at - start) / (end - start))), g)
  const f = progress(m.age), prev = progress(m.age - dt)
  const reverse = strokeOf(g).side
  // Sweep between the previous and current edges. A fast claw slash
  // must still touch targets between samples at a low frame rate.
  const edge = turn(d, reverse * (1 - prev - f) * s.arc)
  const range = s.range + m.loaded * 0.37
  const reach = thrust ? range * Math.min(1, 0.48 + 1.23 * f) : range
  const inArc = (o: Point, r: number) => {
    const length = dist(o, p)
    const v = toward(p, o)
    return (
      length < range + r &&
      (length < 0.67 ||
        (dot(v, d) > Math.cos(s.arc + 0.12) &&
          (thrust
            ? length <= r + reach
            : dot(v, edge) >
              Math.cos((f - prev) * s.arc + (heavy ? 0.31 : 0.44) + Math.min(0.59, r / (length + 0.1)))))) &&
      bladeSpace(g.room, p, v.x, v.z, length) >= length
    )
  }
  for (const e of g.enemies) {
    if (e.hp <= 0 || g.swingHit.has(e) || !inArc(e, e.r)) continue
    g.swingHit.add(e)
    const guard = ash !== 'pierce' &&
      (e.guard || (e.captain && e.attack === 'shieldRush' && (e.wind > 0 || e.swing > 0))) &&
      dot(e.face, toward(e, p)) > 0.12
    if (
      !g.hit(
        e,
        s.power *
          fraction *
          g.damage *
          (1 + 0.84 * m.loaded) *
          (m.action === 'heavy' && m.loaded >= 0.99 && g.path.charms.includes('hatchet') ? 1.15 : 1) *
          (m.action === 'light' && g.combo === 3 && g.path.charms.includes('twin') ? 1.35 : 1) *
          (m.empowered && g.path.charms.includes('curved') ? 1.25 : 1) *
          g.arts.meleeFactor(g),
        g.weapon,
        (s.poise + 17 * m.loaded) * fraction,
        undefined,
        ash === 'pierce',
        ash === 'bloody' ? 'blood' : g.arts.sacred > 0 ? 'gold' : 'plain',
      )
    )
      continue
    if (!guard) {
      if (!m.firstHit.has(e)) g.arts.connected(g)
      if (fraction !== 1) m.firstHit.add(e)
      g.arts.cut(g, e, g.weapon, fraction * (m.loaded > 0.55 ? 1.64 : 1))
    }
    const weight = schoolOf(g).contact
    const force = (guard ? 0.69 : heavy ? 1.18 + m.loaded * 0.42 : g.combo === 3 ? 1.1 : 0.82) *
      weight * (fraction !== 1 && !m.beat ? 0.63 : 1)
    g.stop = Math.max(g.stop, Math.min(0.153, (guard ? 0.055 : 0.078) * force))
    g.shake = Math.max(g.shake, Math.min(0.208, 0.122 * force))
    m.contactAt = add(e, toward(e, p), e.r * 0.66)
    m.contactDir = toward(p, e)
    m.contactPower = force
    m.contactFlash = 1
    m.deflected = !!guard
    if (guard && e.captain && !e.rage && e.braceHit && !e.stun && e.hp > 0 && !heavy && !m.skill) {
      // Rebound from the captain's shield. Stop advancing at contact.
      m.stagger = 0.31
      m.age = Math.max(m.age, m.contact)
      m.impact = 1
      m.heavyHit = false
      m.recoil = toward(e, p)
      g.comboTime = g.combo = 0
      g.stop = Math.max(g.stop, 0.092)
      g.shake = Math.max(g.shake, 0.113)
      g.warn('弹刀 · 蓄力破盾或绕背', 0.82)
      g.burst(m.contactAt, 0xffd17a, 11, 0.069, 0.93)
      return
    }
    if (!guard) {
      e.reel = force
      e.away = toward(p, e)
    }
    if (m.action === 'counter' && !m.chase) {
      if (m.empowered) g.finesse.ripostes++
      g.finesse.message(g, m.actionName)
    }
    if (e.kind !== 'king' && e.kind !== 'gun' && !guard && e.kind !== 'sentry') {
      move(g.room, e, toward(p, e), (heavy ? 0.28 : 0.116) * weight * fraction)
      if (
        !e.swing &&
        !e.dash &&
        !e.stun &&
        (heavy || (e.kind !== 'knight' && e.wind > 0.25)) &&
        (e.grit <= 0 || (variant === 'claymore' && m.skill && !ash))
      ) {
        e.wind = 0
        e.follow = undefined
        e.grit = 1.48
        e.rest = 0.43
        e.land = 0.42
      }
    }
    const ink = ash === 'bloody' ? 0xea2639 : g.arts.sacred > 0 ? 0xffe657 : 0xf8d19a
    g.burst(add(e, toward(e, p), e.r * 0.8), ink, heavy ? 14 : 8, 0.085)
    if (
      !guard &&
      (heavy || g.combo === 3) &&
      !['claws', 'rapier', 'mercy', 'reduvia'].includes(variant ?? '')
    )
      g.sound.fx('cutHeavy')
  }
  for (const b of g.blocks) if (b.hp > 0 && isFinite(b.hp) && inArc(b, b.r)) breakProp(g, b)
  // A closer enemy or a shield takes priority over a coincident wall.
  if (!m.stoneContact && g.hot && !g.swingHit.size && f > prev)
    brushStone(g, reverse * (1 - 2 * prev) * s.arc, reverse * (1 - 2 * f) * s.arc, reach, heavy, thrust)
}
const castTimes = {
  pistol: [0.398, 0.37],
  motor: [0.226, 0.466],
  bow: [0.592, 0.514],
  disc: [0.313, 0.366],
  scatter: [0.45, 0.593],
}
function beginRanged(g: Run, heavy: boolean, skill: boolean) {
  const k = g.weapon.kind,
    d = g.duel
  if (k === 'blade' || (g.clip && !g.weapon.ammo) || g.inFlight) return false
  const a = ranged[k],
    strong = heavy || skill
  const hold = heavy && !skill
  const fp = k === 'pistol' && !skill ? heavy ? memorySpell.heavyFocus : memorySpell.focus : 0
  if (!g.finesse.closeUp && fp > g.focus) {
    g.say('专注不足 · 饮用蓝露滴或休息', 0.82)
    g.finesse.consumed(heavy ? 'heavy' : 'fire')
    return false
  }
  if (!spend(g, skill ? 27 : heavy ? Math.max(23, a.cost) : a.cost)) return false
  if (!g.finesse.closeUp) g.focus -= fp
  const rate = 1 + (g.haste - 1) * 0.91
  const quick = k === 'motor' && !strong
  const pre = skill ? castTimes[k][0] : hold ? Math.max(0.286, a.pre) : a.pre
  const post = skill
    ? castTimes[k][1]
    : quick
      ? a.post / (1 + g.heat * 0.16)
      : hold
        ? Math.max(a.post, 0.42)
        : a.post
  d.begin(
    k === 'disc' ? 'throw' : 'cast',
    pre / rate,
    0.044,
    post / rate,
    skill
      ? artOf(g.weapon)
      : hold
        ? k === 'bow'
          ? '拉弦'
          : '蓄势'
        : k === 'disc'
          ? '投掷'
          : k === 'pistol'
            ? memorySpell.name
            : '举起',
  )
  d.held = hold
  d.empowered = hold
  d.skill = skill
  g.counter = 0
  g.shotCD = d.end
  g.castDir = g.facing = { ...g.aim }
  g.lookTime = d.end + 0.15
  g.charge = 0
  if (hold && k === 'bow') g.sound.fx('drawBow')
  else if (skill && k === 'bow') g.sound.fx('drawBow')
  else if (!quick) g.sound.fx('draw')
  return true
}
// Choose a throwing hand once, before release. Resolve every subsequent
// projectile step against the real room, including the return through cover.
function throwSide(g: Run, aim: Point) {
  const clearance = (side: number) => {
    let p: Point = g.player
    for (let i = 0; i < 20; i++) {
      const tangent = turn(aim, side * (i - 9.5) * 0.0293)
      p = add(p, tangent, 0.37)
      if (!walkable(g.room, p, 0.3)) return i
    }
    return 20
  }
  return clearance(1) >= clearance(-1) ? 1 : -1
}
function shoot(g: Run) {
  const p = g.player,
    k = g.weapon.kind,
    d = g.castDir,
    m = g.duel
  const boost = (m.skill ? 1.5 : 1) * (m.empowered ? 1.17 : 1) * (1 + m.loaded * 1.26)
  const dmg = g.damage * boost
  g.kick = 1
  g.sound.fx(voice(g.weapon, m.skill ? 'skill' : m.empowered || m.loaded > 0.51 ? 'charge' : 'swing'))
  if (k === 'blade') return
  const base = ranged[k].base
  // Delayed arrows are charged only when the bowstring actually releases.
  const shots = k === 'motor' && !m.empowered ? Math.min(3, g.weapon.ammo) : 1
  if (k === 'bow') {
    const pierced = m.skill
    const bolt = g.shoot(
      p,
      d,
      false,
      m.skill ? 34 : 25,
      base * dmg * (m.skill ? 2.04 : 1),
      1,
      m.skill ? 0.319 : 0.217,
      'round',
      pierced ? 4 : 0,
    )
    bolt.bodkin = pierced
    bolt.siege = m.skill
  } else if (k === 'disc') {
    const side = throwSide(g, d)
    g.shoot(p, turn(d, -0.293 * side), false, 14, dmg * base, 2, 0.36, 'wheel', 8).curve = 1.11 * side
  } else if (k === 'scatter') {
    const bolt = g.shoot(p, d, false, 20.6, dmg * base, 0.91, 0.246, 'round')
    bolt.bodkin = bolt.siege = m.skill
    move(g.room, p, d, m.skill ? -0.59 : -0.41)
    g.burst(add(p, d, 1.39), 0xe6a457, 15, 0.097, 1.09)
  } else if (k === 'motor') {
    g.heat = g.weapon.traits.includes('breeze') ? Math.min(1, g.heat + 0.275) : 0
    for (let n = 0; n < shots; n++) {
      const delay = n * (m.skill ? 0.087 : 0.091 - 0.019 * g.heat)
      const b = g.shoot(
        p,
        d,
        false,
        m.skill ? 27 : 23,
        (m.skill ? 2.34 : m.empowered ? 4.31 : base) * dmg,
        0.85,
        0.115,
        'round',
        m.skill ? 2 : 0,
      )
      b.bodkin = m.skill
      b.wait = delay
    }
  } else {
    const spell = memorySpell
    g.shoot(p, d, false, spell.speed, (m.skill ? 6.78 : base) * dmg, spell.life,
      spell.radius, 'comet', m.skill ? 2 : 0).bodkin = m.skill
    if (m.skill)
      for (const side of [-1, 1])
        g.shoot(p, turn(d, side * 1.19), false, 21, 1.77 * dmg, 0.79, 0.169, 'glint')
  }
  if (m.skill) g.burst(add(p, d, 0.73), 0xcbb067, 14, 0.079, 1.25)
  g.shake = Math.max(g.shake, k === 'scatter' ? 0.16 : k === 'bow' ? 0.093 : 0.02)
  g.burst(add(p, d, 0.9), g.spec.hue, 3, 0.065)
  release(g)
}
function release(g: Run) {
  if (g.clip) {
    g.weapon.uncocked = true
    if (!g.finesse.closeUp && --g.weapon.ammo === 0 && !g.weapon.stock)
      g.say('备弹耗尽 · 改用近身打击')
  }
  augment(g)
}
function look(g: Run, c: Controls, moveDir: Point) {
  const m = g.duel
  const target =
    m.lock ||
    (!c.direct &&
      (c.auto || c.heavy || c.blast || ((c.guard || m.parryLeft > 0) && !c.cursor) ? g.target() : undefined))
  const aim = target || c.cursor
  if (aim && dist(aim, g.player) > 0.075) {
    const v = toward(g.player, aim)
    const e = !target && g.target(g.player, v)
    if (e) {
      const assist = g.weapon.kind === 'blade' ? 0.93 : 0.62
      const assisted = add(v, toward(g.player, e), assist)
      g.aim = dir(assisted.x, assisted.z)
    } else g.aim = v
  } else if (g.walking) g.aim = moveDir
  else if (!c.cursor) g.aim = g.facing
  if (m.lock || g.blocking || c.fire || c.blast || c.heavy || m.held || g.lookTime > 0) g.facing = g.aim
  else if (g.walking) g.facing = moveDir
}
function advanceMotion(g: Run, c: Controls, dt: number, walking: Point) {
  const m = g.duel
  const kind = m.action
  m.started = false
  const swing = kind === 'light' || kind === 'heavy' || kind === 'draw' || kind === 'counter'
  const cast = kind === 'cast' || kind === 'throw'
  const ash = kind === 'draw' && m.skill ? currentAsh(g.weapon) : undefined
  const native = kind === 'draw' && m.skill && !ash ? g.weapon.relic : undefined
  if (ash === 'unsheathe' && !m.acted && !m.committed) {
    if (c.fire || c.heavy || m.strongArt) {
      m.committed = true
      m.holdSkill = false
      g.finesse.consumed(c.heavy ? 'heavy' : 'fire')
    } else if (m.holdSkill && !c.skillHeld) {
      m.breakOff(g)
      return
    } else if (c.skillHeld && m.age + dt >= m.windup * 0.58) {
      if (!m.holdSkill) g.finesse.message(g, '轻击横斩 · 重击纵斩')
      m.holdSkill = true
      m.age = m.windup * 0.58
      look(g, c, walking)
      g.facing = g.slashDir = { ...g.aim }
      g.swing = m.phase
      return
    }
    if ((m.committed || !c.skillHeld) && !g.finesse.closeUp) {
      g.focus -= g.focusCost
      g.blastCD = ashCooldown(g.weapon)
      m.committed = true
    }
  }
  if (native === 'spear' && !m.beat && !m.committed && m.age >= m.windup) {
    const mid = (m.windup + m.contact) / 2
    if (m.age + dt >= mid) {
      const p = g.player, dir = g.slashDir
      const distance = Math.min(0.41 - m.hold, dt) * 9.4
      const stop = !c.skillHeld || distance <= 0 || bladeSpace(g.room, p, dir.x, dir.z, 1) <= p.r + distance ||
        g.enemies.some((e) => e.hp > 0 && dist(e, p) < p.r + e.r + distance && dot(toward(p, e), dir) > 0.3)
      if (!stop) {
        move(g.room, p, dir, distance)
        m.hold += dt
        slash(g, 0)
        return
      }
      m.committed = true
    }
  }
  if (ash === 'unsheathe' && !m.acted && !m.strongArt && c.heavy) {
    m.strongArt = true
    m.actionName = '居合纵斩'
    g.finesse.consumed('heavy')
  }
  if (m.age >= m.windup && !m.strongArt) {
    if (ash === 'stormCaller' && m.link < 2 && c.blast) {
      m.linkRequest = 'light'
      g.finesse.consumed('skill')
    } else if (ash === 'wild' && (c.heavy || c.fire)) {
      m.linkRequest = c.heavy ? 'heavy' : 'light'
      g.finesse.consumed(c.heavy ? 'heavy' : 'fire')
    } else if (c.blast && (native === 'reduvia' || (native === 'axe' && !m.link && m.beat === 1))) {
      m.linkRequest = 'light'
      g.finesse.consumed('skill')
    } else if ((native === 'claymore' || native === 'rapier') && !m.link && c.heavy) {
      m.linkRequest = 'heavy'
      g.finesse.consumed('heavy')
    }
  }
  const aimable = (m.held && !m.acted) || m.age < Math.min(0.105, m.windup * 0.52)
  if ((swing || cast) && aimable) {
    look(g, c, walking)
    if (swing) g.slashDir = { ...g.aim }
    else g.castDir = { ...g.aim }
  }
  if (m.held && m.age >= m.windup * 0.79) {
    const holding = c.heldHeavy
    if (holding && m.hold < 1.05) {
      const old = m.hold
      m.hold += dt * g.haste
      if (old < 0.72 && m.hold >= 0.72) {
        g.sound.fx('ready')
        g.chargeReady = true
        m.chargeCount++
        g.burst(add(g.player, g.aim, 0.63), 0xfdd18a, 7, 0.076)
      }
      g.charge = m.loaded
      g.fatigue = 0.39
    } else m.held = false
  }
  const previousAge = m.age
  if (!m.held || m.age < m.windup * 0.79) m.age += dt
  g.shotCD = Math.max(0, m.end - m.age)
  if (swing) slash(g, dt)
  const linkAt = native === 'claymore' ? m.windup + 0.128 : m.contact + 0.055
  if (m.linkRequest !== 'none' && m.age >= linkAt) {
    const fp = native === 'reduvia' ? g.focusCost : native ? 0 : ash === 'stormCaller' ? 5 : 4
    const heavy = m.linkRequest === 'heavy'
    m.linkRequest = 'none'
    if (!g.finesse.closeUp && g.focus < fp) g.say('专注不足 · 无法追加', 0.65)
    else {
      look(g, c, walking)
      if (beginSlash(g, heavy, true, m.link + 1)) {
        if (!g.finesse.closeUp) {
          g.focus -= fp
          g.blastCD = Math.max(g.blastCD, native === 'reduvia' ? ashCooldown(g.weapon) : 1.27)
        }
        return
      }
    }
  }
  if (cast) {
    g.facing = g.castDir
    if (kind === 'throw') g.throwing = 0.49 * (1 - m.phase)
  }
  if (kind === 'thrust' && m.executing) {
    const e = m.executing
    g.facing = g.aim = g.slashDir = toward(g.player, e)
    if (m.shoulder && m.age < 0.33) {
      const v = toward(g.player, m.shoulder)
      const distance = dist(g.player, m.shoulder)
      const pace = e.kind === 'king' ? Math.min(12.5, distance / Math.max(dt, 0.315 - m.age)) : 8.6
      move(g.room, g.player, v, Math.min(dt * pace, distance))
      g.facing = g.aim = g.slashDir = toward(g.player, e)
    } else if (!m.shoulder && dist(g.player, e) > e.r + 0.99 && m.age < m.windup)
      move(g.room, g.player, g.facing, dt * 4.7)
    for (const [at, cue] of accents) {
      if (m.age >= at && previousAge < at) g.sound.fx(cue)
    }
    if (m.age >= m.contact && previousAge < m.contact) g.withdraw(e)
    if (m.age > m.contact && m.age < m.contact + 0.21) move(g.room, g.player, g.facing, -dt * 2.72)
  }
  if (kind === 'load') g.reload = Math.max(0.0001, m.end - m.age)
  if (m.age >= m.windup && !m.acted) {
    m.acted = true
    if (kind === 'drink') {
      g.manaSelected = m.blue
      g.sip()
    } else if (kind === 'thrust' && m.executing) g.finishThrust(m.executing)
    else if (kind === 'nail') g.useNail()
    else if (cast) shoot(g)
    g.charge = 0
    g.chargeReady = false
  }
  if (m.age >= m.end) {
    if (kind === 'load') refill(g)
    g.throwing = g.swing = g.shotCD = g.charge = 0
    m.clear()
    if (cast && g.weapon.uncocked) reload(g)
  }
}
function stepIdle(g: Run, c: Controls, dt: number) {
  const m = g.duel
  const w = g.weapon
  if (m.parryLeft > 0) return
  if (m.queuedDrink > 0) {
    g.beginDrink()
    if (m.active) return
  }
  if (g.blocking) {
    if (g.counter > 0 && c.heavy && m.guarding <= 0) g.blocking = false
    else return
  }
  if (g.clip && g.hot && g.path.reserve && !w.ammo && !w.stock) {
    w.stock = g.clip
    g.path.reserve = false
    g.say('最后一匣 · 弹药耗尽后改用近身打击')
  }
  if (c.reload || !w.ammo || w.uncocked) reload(g)
  if (m.active || g.inFlight) return
  const dryStaff = w.kind === 'pistol' && g.focus < memorySpell.focus && !g.finesse.closeUp
  const dry = (!!g.clip && !w.ammo && !w.stock) || dryStaff
  const skill = !dry && c.blast && (g.blastCD <= 0 || g.finesse.closeUp)
  if (skill && !g.finesse.closeUp && currentAsh(w) === 'bloody' && g.hp <= 1) {
    g.say('生命不足 · 鲜血斩击需要 1 心', 0.88)
    g.finesse.consumed('skill')
    return
  }
  if (skill && !g.finesse.closeUp && g.focus < g.focusCost) {
    g.say('专注不足 · 饮用蓝露滴或休息', 0.82)
    g.finesse.consumed('skill')
    return
  }
  if (!skill && !c.heavy && !c.fire) return
  const ok =
    w.kind === 'blade' || dry || (w.kind === 'disc' && (skill || !c.heavy))
      ? beginSlash(g, !dry && c.heavy, skill) : beginRanged(g, c.heavy, skill)
  if (!ok) return
  if (dryStaff && g.messageTime <= 0) g.say('专注不足 · 近身杖击', 0.88)
  g.finesse.orbit = false
  g.finesse.consumed('fire')
  g.finesse.consumed('heavy')
  g.finesse.consumed('skill')
  if (skill && !g.finesse.closeUp && currentAsh(w) !== 'unsheathe') {
    g.focus -= g.focusCost
    g.blastCD = ashCooldown(w)
  }
  if (dt > 0) advanceMotion(g, c, dt, { x: 0, z: 0 })
}
export function advancePlayer(g: Run, dt: number, c: Controls) {
  const p = g.player,
    m = g.duel,
    w = g.weapon
  const v = dir(c.move.x, c.move.z)
  const walk = Math.hypot(c.move.x, c.move.z) > 0.14
  g.safe = Math.max(0, g.safe - dt)
  g.broken = Math.max(0, g.broken - dt)
  g.counter = Math.max(0, g.counter - dt)
  g.fatigue -= dt
  if (m.parryQueue > 0 && !c.dodge && canStartParry(g)) {
    m.parryQueue = 0
    if (g.stamina >= parryCost) {
      if (!m.ready) m.breakOff(g)
      if (g.hot && !g.finesse.closeUp) g.drain(parryCost)
      m.parryLeft = parryLength
      m.parryDelay = 0.56
      g.blockAge = 0
      g.sound.fx('buckler')
    } else if (!c.guard) g.say('精力不足 · 无法弹反', 0.74)
  }
  g.blocking = (c.guard || m.parryLeft > 0) && g.roll <= 0 && m.ready && !g.broken
  m.tappedGuard = !c.guard && m.parryLeft > 0
  g.blockAge = !g.blocking
    ? 0
    : m.parryLeft
      ? parryLength - m.parryLeft
      : Math.max(parryClose + 0.01, g.blockAge + dt)
  if (
    g.fatigue <= 0 &&
    !g.roll &&
    !m.stagger &&
    (!m.active ||
      !['heavy', 'light', 'draw', 'counter', 'thrust', 'cast', 'load', 'throw'].includes(m.action))
  )
    g.stamina = Math.min(
      g.maxStamina,
      g.stamina +
        dt *
          (g.blocking ? 8.1 : g.hot ? 29 : 66) *
          (1 + g.path.endurance * 0.06 + (g.path.charms.includes('turtle') ? 0.18 : 0)),
    )
  g.blastCD -= dt
  g.dodgeCD -= dt
  g.shotCD = Math.max(0, g.shotCD - dt)
  g.comboTime -= dt
  g.lookTime -= dt
  g.shake = Math.max(0, g.shake - dt * 1.13)
  g.kick = Math.max(0, g.kick - dt * 6.65)
  if (w.traits.includes('fang') && g.hot && !g.shield) {
    w.drain += dt
    if (w.drain >= 4) {
      w.drain -= 4
      if (g.hp > 1) {
        g.hp--
        g.burst(p, 0xb54937, 7, 0.079)
        g.sound.fx('hurt')
        g.say('血契 −1 · 攻击夺回生命', 1.28)
      }
    }
  }
  g.walking = walk
  if (walk) m.lastMove = v
  if (!g.roll && m.ready) look(g, c, v)
  if (c.dodge && g.stamina < g.equip.cost && g.messageTime <= 0) g.say('精力不足', 0.67)
  if (
    c.dodge &&
    m.parryLeft < 0.065 &&
    g.dodgeCD <= 0 &&
    m.canEvade &&
    !g.roll &&
    g.stamina >= g.equip.cost
  ) {
    g.finesse.consumed('dodge')
    g.finesse.orbit = false
    if (!g.finesse.closeUp) g.drain(g.equip.cost)
    g.blocking = false
    m.parryLeft = m.parryQueue = 0
    g.counter = 0
    m.reaction = 'none'
    m.stepBack = !walk
    g.rollDir = walk ? v : dir(-g.facing.x, -g.facing.z)
    g.roll = rollLength
    g.dodgeCD = g.dodgeTime
    m.breakOff(g)
    g.sound.fx('roll')
  }
  if (g.roll > 0) {
    g.walking = false
    const t = (rollLength - g.roll) / rollLength
    const rate = 1.09 + 0.86 * Math.cos(Math.PI * t)
    const speed = (m.stepBack ? 3.85 : 6.06) * g.equip.distance
    g.roll = Math.max(0, g.roll - dt)
    if (!m.stepBack) g.facing = g.rollDir
    move(g.room, p, g.rollDir, Math.min(dt, rollLength * (1 - t)) * rate * speed)
    if (t < 0.45 && Math.floor((g.time - dt) * 24) !== Math.floor(g.time * 24)) g.burst(p, 0x99775d, 2, 0.055)
  } else if (m.stagger > 0) {
    g.walking = false
    move(g.room, p, m.recoil, dt * m.impact * (m.heavyHit ? 5.28 : 2.17))
  } else {
    const from = { x: p.x, z: p.z }
    const weight = !m.active
      ? 1
      : m.action === 'load'
        ? 0.445
        : m.action === 'drink'
          ? 0.23
          : m.held
            ? 0.39
            : m.action === 'thrust'
              ? 0
              : 0.18
    const speed =
      (g.hot ? (m.lock ? 4.71 : 5.3) : g.speed) *
      (g.blocking ? 0.55 : 1) *
      (g.hot ? Math.max(0.932, 1 - (details(w).mass - 5.5) * 0.0075) : 1) *
      (w.traits.includes('burden') ? 0.88 : 1) *
      weight
    if (walk) move(g.room, p, v, speed * dt)
    const length = dist(from, p)
    g.walking = length > dt * 0.33
    const prevGait = g.gait
    g.gait += length * 2.48
    if (Math.floor(prevGait / Math.PI) !== Math.floor(g.gait / Math.PI))
      g.sound.fx(g.room.terrain === 'meadow' ? 'stepGrass' : 'stepStone')
    // Chain into the return cut while the wrist is still extended. Only a
    // deliberate second press spends stamina. A held key never auto-chains.
    if (
      m.action === 'light' &&
      g.combo < 3 &&
      m.age >= m.contact + 0.106 &&
      c.fire &&
      !c.heavy &&
      !c.blast &&
      !m.queuedDrink &&
      g.stamina >= choose(g, 'light', g.combo + 1, false, false).cost
    ) {
      m.clear()
      look(g, c, v)
    }
    if (m.active) advanceMotion(g, c, dt, v)
    else stepIdle(g, c, dt)
    if (walk || m.active) g.finesse.orbit = false
    if (!c.fire) g.heat = Math.max(0, g.heat - dt * 0.75)
  }
  if (!g.roll && g.hot && !(m.skill && currentAsh(w) === 'assault' && m.age < m.windup)) {
    for (const e of g.enemies) {
      if (
        e.hp <= 0 ||
        e.dash > 0 ||
        e === m.executing ||
        (['fall', 'caneFall', 'vault', 'burrow'].includes(e.attack) && e.wind > 0)
      )
        continue
      const push = p.r + e.r * 0.79 - dist(e, p)
      if (push > 0) move(g.room, p, toward(e, p), Math.min(dt * 5.42, push))
    }
  }
  m.queuedDrink = Math.max(0, m.queuedDrink - dt)
  const parade = g.finesse.closeUp && g.finesse.running
  if (g.finesse.orbit && g.finesse.closeUp && !m.active && !g.blocking) {
    g.finesse.lookAngle += dt * 1.43
    const angle = g.finesse.lookAngle
    g.facing = g.aim = { x: Math.sin(angle), z: Math.cos(angle) }
  }
  if (parade && !g.walking && !g.roll) g.gait += dt * 12.7
  g.walkWeight += (Number((g.walking || parade) && !g.roll) - g.walkWeight) * (1 - Math.exp(-dt * 17))
  return g.checkDoor(v, dt)
}

function breakProp(g: Run, b: Run['blocks'][number]) {
  if (!isFinite(b.hp)) return
  b.hp = 0
  g.sound.fx('break')
  g.burst(b, 0xdf8d51, 16, 0.14)
  g.drop(b, g.rng() < 0.15 && g.hp < g.max)
}
function recall(b: Shot) {
  b.back = true
  b.first = b.hit
  b.hit = new Set()
}
export function travel(g: Run, b: Shot, dt: number) {
  const wheel = b.kind === 'wheel'
  if (wheel && dt > 1 / 60) {
    const steps = Math.ceil(dt * 60)
    for (let i = 0; i < steps; i++) if (!travel(g, b, dt / steps)) return false
    return true
  }
  if (b.wait) {
    if (g.weapon !== b.owner || g.duel.stagger > 0 || g.roll || g.duel.action !== 'cast' ||
        !g.weapon.ammo || g.hp <= 0) return false
    b.wait = Math.max(0, b.wait - dt)
    if (b.wait > 0) return true
    b.x = g.player.x
    b.z = g.player.z
    // Delayed bolts count only when they leave the crossbow. Rolling out
    // or swapping mid-burst cannot proc an unearned ninth-shot lightning.
    if (b.owner?.kind === 'motor') release(g)
    g.kick = 1
    g.sound.fx(voice(g.weapon, 'swing'))
    g.burst(add(g.player, dir(b.v.x, b.v.z), 0.9), g.spec.hue, 4, 0.065)
  }
  b.age += dt
  if ((b.life -= dt) <= 0) return false
  if (wheel && b.age * Math.hypot(b.v.x, b.v.z) > 7.4 && !b.back) {
    recall(b)
  }
  if (b.back) {
    if (dist(b, g.player) < 0.66) return false
    const v = toward(b, g.player)
    b.v = { x: v.x * 21, z: v.z * 21 }
  } else if (wheel) b.v = turn(b.v, (b.curve ?? 1.11) * dt)
  if (b.kind === 'spark' || b.kind === 'hatchet' || b.kind === 'glint') {
    const e = b.kind === 'glint' ? g.arts.moonTarget(g, b) : g.target(b)
    if (e) {
      const target = toward(b, e)
      b.v.x += (target.x * 17 - b.v.x) * dt * 16
      b.v.z += (target.z * 17 - b.v.z) * dt * 16
    }
  }
  const vortex = !b.foe && !wheel && !b.scattered && !g.miniboss && g.boss
  if (
    vortex &&
    vortex.attack === 'gale' &&
    ((vortex.wind > 0 && vortex.wind < 0.67) || vortex.swing > 0) &&
    dist(vortex, b) < 5.36 &&
    dist(vortex, b) > vortex.r + 0.64 &&
    clearPath(g.room, b, vortex, 0.05, false)
  ) {
    b.scattered = true
    b.v = turn(b.v, b.bodkin ? 0.38 : 1.232)
    b.power *= 0.72
    if (b.kind === 'glint' || b.kind === 'spark' || b.kind === 'hatchet') b.kind = 'comet'
    g.burst(b, 0xdbedee, 7, 0.074, 0.96)
    g.sound.fx('scuff')
  }
  const impactPoint = b.siege && b.owner?.kind === 'scatter' ? { x: b.x, z: b.z } : undefined
  b.distance = (b.distance ?? 0) + Math.hypot(b.v.x, b.v.z) * dt
  b.x += b.v.x * dt
  b.z += b.v.z * dt
  // A wheel flying back through a wall still returns to the hand, but
  // can't score a hit on the far side of that obstacle.
  if (b.back) {
    if (!roomContains(g.room, b.x, b.z, 0.014) || g.blocks.some((o) => o.hp > 0 && dist(o, b) < o.r - 0.038))
      b.recalled = true
    if (b.recalled) return true
  }
  if (!b.back) {
    if (!roomContains(g.room, b.x, b.z, 0.07)) {
      if (impactPoint) detonate(g, b, impactPoint)
      if (wheel) {
        recall(b)
        return true
      }
      return false
    }
    for (const o of g.blocks)
      if (o.hp > 0 && dist(o, b) < o.r + b.r * 0.82) {
        if (impactPoint) detonate(g, b, impactPoint)
        g.burst(b, 0xffcc86, 3)
        if (isFinite(o.hp) && (o.hp -= b.foe ? 1 : b.power) <= 0) {
          breakProp(g, o)
          if (b.pierce > 0) continue
        }
        if (wheel) {
          recall(b)
          return true
        }
        return false
      }
  }
  if (b.foe) {
    const ally = g.ally
    if (ally && ally.life > 0 && ally.safe <= 0 && dist(b, ally) < b.r + ally.r) {
      ally.life -= g.arts.protect(g, 1, true)
      ally.safe = 0.8
      g.burst(ally, 0x85dcff, 8)
      return false
    }
    if (dist(b, g.player) < b.r + g.player.r) {
      const wind = b.kind === 'storm' ? (b.power > 1 ? moves.backwind : moves.storm) : undefined
      g.hurt(
        { x: b.x - b.v.x * 0.2, z: b.z - b.v.z * 0.2 },
        b.origin?.foe,
        false,
        b.power,
        b.origin?.cost ?? wind?.cost ?? (b.power > 1 ? 42 : 22),
        false,
        b.origin?.label ?? (b.reflected
          ? '黄金盾反'
          : wind
            ? wind.label
            : b.kind === 'knife'
              ? '撤步掷刃'
              : b.kind === 'bolt'
                ? '重弩'
                : '蓄力弩箭'),
      )
      return false
    }
  } else
    for (const e of g.enemies) {
      if (!b.hit.has(e) && e.hp > 0 && dist(e, b) < e.r + b.r) {
        if (
          e.mirror &&
          e.mirror < 0.986 &&
          !b.reflected &&
          (b.kind === 'glint' || b.kind === 'comet' || b.kind === 'spark') &&
          b.owner?.kind !== 'bow' &&
          dot(dir(-b.v.x, -b.v.z), e.face) > 0.16
        ) {
          const v = toward(e, g.player)
          b.foe = b.reflected = true
          b.origin = { foe: e, move: 'reflect', label: '黄金盾反', cost: 42 }
          b.kind = 'thorn'
          b.owner = undefined
          b.v = { x: v.x * 11.96, z: v.z * 11.96 }
          b.pierce = b.age = 0
          b.power = 2
          b.life = 1.55
          b.r = 0.196
          b.hit.clear()
          g.sound.fx('steel')
          g.burst(b, 0xffdf96, 13, 0.083, 1.27)
          return true
        }
        if ((b.kind === 'red' || b.kind === 'glint') && b.owner) {
          const from = dir(-b.v.x, -b.v.z)
          const guard = e.guard && dot(e.face, from) > 0.12
          if (b.wave) registerShot(g, e, 'blade', b.distance)
          if (g.hit(e, b.power, b.owner, b.wave ? 9 : b.kind === 'red' ? 5 : 4.9, from)) {
            if (!guard && b.kind === 'red' && !b.wave) g.arts.cut(g, e, b.owner, 1.15)
            const ink = b.wave === 'sacred' ? 0xffdd86 : b.wave || b.kind === 'glint' ? 0x89d8ff : 0xf65b52
            g.burst(e, ink, 6, 0.073)
          }
        } else {
          impact(g, b, e)
          if (impactPoint) detonate(g, b, b, e)
        }
        if (b.pierce-- <= 0) return false
        b.hit.add(e)
      }
    }
  return true
}
