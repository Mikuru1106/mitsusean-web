import { scaling } from './scaling.ts'
import type { Effect } from './sound.ts'
import { gaolChain, gaolMove, prisoner } from './gaol.ts'
import {
  moves,
  inThrustLane,
  leapPhase,
  striking,
  movingWeapon,
  weaponEdge,
  projectileRadius,
  stormAttack,
  strideDistance,
  activePhase,
  type Move,
} from './moves.ts'
import { behindBreath, castRain, catchFighter, clutchTurn, rainTurn } from './dragon.ts'
import {
  bossFollow,
  bossMove,
  holdTime,
  readMotion,
  recover,
  canKick,
  freeCounter,
  type Read,
} from './boss-tactics.ts'
import { companionTurn, hurtAlly, pickQuarry, quarry } from './companion.ts'
export type { Ally } from './companion.ts'
import { roster, bounty } from './districts.ts'
import type { Run } from './game.ts'
import { add, place, clearPath, dir, dist, dot, move, pathTo, toward, turn, walkable } from './routes.ts'
import type { Point, Circle } from './routes.ts'

export type Tide = Point & {
  r: number
  speed: number
  max: number
  hit: boolean
  hitAlly?: boolean
  power: number
  serial: number
  label: string
  delay?: number
  span?: number
}
export type Beam = Point & {
  a: number
  dir: number
  age: number
  life: number
  charge: number
  r: number
  max: number
  rate: number
  trail: number
  burnt: boolean
  burntAlly?: boolean
}
export const graftTime = 3.86
export const dragonSite = { x: 4.86, z: -2.12 }
export type Species = 'knight' | 'bat' | 'slime' | 'mage' | 'king' | 'sentry' | 'gun'
export type Enemy = Circle & {
  read: Read
  pendingPhase?: boolean
  finisherLock: number
  reel: number
  away: Point
  hp: number
  max: number
  kind: Species
  seed: number
  speed: number
  aim: Point
  face: Point
  flash: number
  wind: number
  windTime: number
  rest: number
  dash: number
  turn: number
  attack: Move
  slow: number
  moving: boolean
  route: Point[]
  plan: number
  perch?: Point
  search?: number
  blocked?: number
  born: number
  zone: Point
  origin: Point
  land: number
  guard: boolean
  rage: boolean
  poise: number
  balance: number
  stun: number
  hitDelay: number
  grit: number
  phaseTurn: number
  routine: number
  follow?: Move
  swing: number
  contact: boolean
  allyContact?: boolean
  alert: boolean
  elite: boolean
  captain?: boolean
  // Physical details belong to an individual enemy, not to the entire room.
  mirror?: number
  reflectCD?: number
  ward?: number
  discard?: number
  braceHit?: boolean
  bloomAt?: number
  bleed?: number
  bleedAge?: number
  scorch?: { remaining: number; next: number; power: number }
  parried: number
  parries?: number
  label: string
  foot: number
  lastSeen: Point
  // Recent incoming fire and perception delay. These values describe
  // observed hits, never the player's currently equipped item or buttons.
  salvo: number
  react: number
  lead: Point
  guardAge: number
  lane: number
}
const stats: Record<Species, [number, number, number]> = {
  slime: [17, 0.54, 2.58],
  bat: [18, 0.47, 3.19],
  knight: [scaling.foot.hp, 0.61, 2.71],
  mage: [22, 0.53, 2.17],
  king: [scaling.grafted.hp, 1.27, 2.72],
  gun: [27, 0.8, 0],
  sentry: [scaling.sentinel.hp, 0.96, 3.33],
}
function spawn(g: Run, kind: Species, p: Point) {
  const [hp, r, speed] = kind === 'king' && g.miniboss ? [scaling.omen.hp, 1.04, 2.92] : stats[kind]
  const aim = toward(p, g.player)
  const e: Enemy = {
    x: p.x,
    z: p.z,
    kind,
    read: {},
    hp,
    max: hp,
    r,
    speed,
    seed: g.rng() * 10,
    aim,
    face: aim,
    finisherLock: 0,
    reel: 0,
    away: aim,
    flash: 0,
    wind: 0,
    windTime: 0.55,
    rest: kind === 'king' ? 1.17 : kind === 'gun' ? 0.62 : 0.52 + g.rng() * 0.65,
    dash: 0,
    turn: 0,
    attack: 'shot',
    slow: 0,
    moving: false,
    route: [],
    plan: 0,
    born: 0,
    zone: p,
    origin: { x: p.x, z: p.z },
    land: 0,
    guard: false,
    rage: false,
    poise: 0,
    balance:
      kind === 'king'
        ? g.miniboss
          ? scaling.omen.balance
          : scaling.grafted.balance
        : kind === 'sentry'
          ? scaling.sentinel.balance
          : kind === 'knight'
            ? scaling.foot.balance
            : 18,
    stun: 0,
    hitDelay: 0,
    grit: 0,
    phaseTurn: 0,
    routine: 0,
    swing: 0,
    contact: false,
    alert: kind === 'king' || kind === 'gun' || (kind === 'sentry' && g.floor === place.depths),
    elite: kind === 'knight' && [place.lane, place.cliff, place.archive].includes(g.floor as 19 | 16 | 9),
    parried: 0,
    label: '',
    foot: 0,
    lastSeen: { x: g.player.x, z: g.player.z },
    salvo: 0,
    react: 0,
    lead: { x: 0, z: 0 },
    guardAge: 0,
    lane: (g.enemies.length % 2 ? -1 : 1) * (1 + (g.enemies.length % 3) * 0.27),
  }
  if (e.elite) {
    e.hp = e.max = 49
    e.balance = 33
  }
  g.enemies.push(e)
  g.burst(p, kind === 'gun' ? 0xd69750 : 0xc2a36b, 7, 0.084, 1.18)
  return e
}
export function startWave(g: Run) {
  const r = g.room
  const encounter = r.encounter
  if (g.gaolActive) {
    const trial = prisoner(g)
    const p = add(r.focus, { x: 0, z: g.player.z >= r.focus.z ? -1 : 1 }, 2.6)
    const e = spawn(g, trial.kind, p)
    e.hp = e.max = trial.hp
    e.balance = trial.stance
    e.speed = trial.speed
    e.rest = 1.09
    e.alert = true
    e.elite = g.layer === 5
    e.rage = e.captain = e.elite
    g.duel.lock = e
    g.sound.fx('boss')
    g.burst(p, 0xc7c0ff, 24, 0.107, 1.48)
    g.warn(trial.tell, 1.8)
    return
  }
  if (encounter === 'heart' || encounter === 'warden') {
    spawn(g, 'king', { x: 0, z: g.player.z > 0 ? -2.24 : 2.24 })

    g.sound.fx('boss')
    g.duel.lock = g.boss
    g.warn(g.title, 1.2)
    return
  }
  if (g.floor === place.depths) {
    const tree = spawn(g, 'sentry', { x: 0, z: -1.6 })
    tree.hp = tree.max = scaling.roots.hp
    tree.balance = scaling.roots.balance
    tree.r = 1.02
    tree.speed = 3.21
    g.sound.fx('boss')
    g.warn('1-4  ·  地下树灵', 1.45)
    return
  }
  if (encounter === 'wander') {
    const knight = spawn(g, 'sentry', { x: -3.25, z: -2.46 })
    knight.alert = true
    g.warn('大树守卫 · 留意挥戟后的马蹄', 1.68)
    g.sound.fx('boss')
    return
  }
  if (encounter === 'barrage') {
    for (const s of [-1, 1]) {
      const gun = spawn(g, 'gun', { x: s * 3.6, z: -10.6 })
      if (s < 0) gun.rest += 0.83
    }
    spawn(g, 'knight', { x: 0, z: -1.87 })
    const wing = [-1, 1].flatMap((s) => [3.5, 5.35].map((d) => ({ x: d * s, z: -4.21 })))
    for (const p of wing)
      if (walkable(r, p, 0.74) && dist(p, g.player) > 4.6) {
        spawn(g, 'bat', p)
        break
      }

    g.warn('弩炮封路 · 躲掩体或冲过北门', 2.2)
    return
  }
  g.safe = Math.max(g.safe, 0.75)
  // Reinforcements arrive from a second heading, never right at the door.
  const patrols: Partial<Record<number, Species[]>> = {
    [place.fire]: ['knight', 'slime'],
    [place.woods]: ['knight', 'bat'],
    [place.tomb]: ['knight', 'bat'],
    [place.guard]: ['knight', 'knight'],
    [place.carriage]: ['knight', 'bat', 'slime'],
    [place.wall]: ['mage', 'knight'],
    [place.lake]: ['bat', 'slime', 'slime'],
    [place.cellar]: ['mage', 'slime'],
    [place.mill]: ['mage', 'knight'],
    [place.wolves]: ['bat', 'bat', 'knight'],
    [place.pen]: ['slime', 'mage', 'slime'],
    [place.ford]: ['bat', 'knight'],
    [place.pass]: ['mage', 'bat', 'knight'],
    [place.sewer]: ['slime', 'slime', 'knight', 'mage'],
    [place.rooftop]: ['bat', 'bat', 'mage'],
    [place.yard]: ['knight', 'knight', 'bat'],
    [place.dining]: ['knight', 'mage', 'knight'],
    [place.chapelRoad]: ['knight', 'mage', 'bat'],
    [place.granary]: ['mage', 'mage', 'knight'],
  }
  const wave: Species[] =
    (r.local ? roster(r.local) : patrols[r.id]) ??
    (r.id === place.cave
      ? ['slime', 'knight', 'slime']
      : r.id === place.cliff
        ? ['bat', 'knight']
        : r.id === place.lane
          ? ['knight', 'knight', 'mage']
          : encounter === 'ambush'
            ? g.wave
              ? ['knight', 'bat', 'knight']
              : ['bat', 'bat']
            : g.wave
              ? ['knight', 'mage']
              : ['knight', 'knight'])
  const library: Species[] = r.terrain === 'grotto' ? ['slime', 'bat', 'knight'] : ['bat', 'knight', 'slime']
  const variation = (r.seed >>> 5) % library.length
  wave.push(library[variation])
  if (g.layer >= 3 && r.w * r.h >= 93 && r.id !== place.camp) {
    wave.push(wave.includes('mage') ? library[(variation + 1) % library.length] : 'mage')
  }
  const reward = r.local?.target && !r.cleared && !g.wave
  if (reward) {
    // A single local champion replaces one sentry. Never create a second
    // reward on respawn, and don't spawn an extra volley at the entrance.
    const knight = wave.indexOf('knight')
    if (knight >= 0) wave.splice(knight, 1)
    else wave.pop()
    wave.unshift('knight')
    g.warn('精锐巡防　·　' + (g.specialLayout ? '装备三选一　·　' : '') + bounty(g.layer) + ' 卢恩', 2.5)
  }
  const candidates: Point[] = []
  for (let x = -r.w + 1.5; x < r.w - 1; x += 1.5)
    for (let z = -r.h + 1.5; z < r.h - 1; z += 1.5) {
      const p = { x, z },
        d = dist(p, g.player)
      if (d > 5.35 && d < 14.2 && walkable(r, p, 0.87)) candidates.push(p)
    }
  for (const k of wave) {
    // Prefer nearby but separated cells so no one spawns under the player.
    const valid = candidates.filter((p) => g.enemies.every((e) => dist(e, p) > 2.35))
    if (!valid.length) break
    const n = k === 'bat' ? 9 : 12
    const nearby = valid.filter((p) => dist(p, g.player) < n)
    // Second waves favour a visible approach over a square behind a pillar.
    const visible = g.wave ? nearby.filter((p) => dist(p, g.player) <= 8.4 &&
      Math.abs(p.z - g.player.z) < 5.4 && clearPath(r, p, g.player, 0.23)) : []
    const group = visible.length ? visible : nearby.length ? nearby : valid
    const soldier = spawn(g, k, group[Math.floor(g.rng() * group.length)])
    if (g.wave) soldier.rest = Math.max(0.74, soldier.rest)
    if (g.enemies.length > 2) soldier.rest += 0.45 + 0.255 * g.enemies.length
    if (g.layer > 1) {
      soldier.hp = soldier.max = Math.ceil(soldier.max * (1 + 0.09 * (g.layer - 1)))
      if (k === 'knight' && g.layer >= 4) {
        soldier.elite = true
        soldier.balance = Math.max(32, soldier.balance)
      }
    }
    if (reward && g.enemies.length === 1) {
      soldier.elite = true
      soldier.balance = Math.max(soldier.balance, 29)
      soldier.hp = soldier.max = Math.ceil(soldier.max * 1.2)
      soldier.label = '巡防队长'
    }
    if (r.id === place.camp && g.wave && k === 'knight' && !g.enemies.some((e) => e.captain)) {
      soldier.captain = soldier.elite = soldier.alert = true
      soldier.max = soldier.hp = scaling.captain.hp
      soldier.balance = scaling.captain.balance
      soldier.r = 0.708
      soldier.speed = 2.99
      soldier.ward = 2
      g.sound.fx('boss')
      g.warn('葛瑞克骑士 · 小心盾冲后的重斩', 1.68)
    }
  }
}

// Moves are chosen from the situation at the end of recovery. A chain is
// committed one beat at a time, so stepping outside its reach can end it.
function choose(g: Run, e: Enemy, d: number): Move {
  const n = e.routine++
  if (g.gaolActive) return gaolMove(g, d, n)
  if (e.kind === 'gun') return 'line'
  if (e.kind === 'mage') return d < 2.37 ? 'wand' : 'shot'
  if (e.kind === 'slime') return 'snap'
  if (e.kind === 'bat') return 'lunge'
  if (e.kind === 'knight') {
    if (e.captain) {
      if (e.rage) return d > 3.04 ? 'advance' : (['split', 'rip', 'advance', 'cut'] as const)[n % 4]
      if (e.braceHit) {
        e.braceHit = false
        return d > 2.32 ? 'shieldRush' : 'bash'
      }
      if (d > 3.32) return 'shieldRush'
    }
    if (d > 3.08) return e.elite && (g.blocking || n % 2 === 0 || e.salvo > 0.49) ? 'shieldRush' : 'pike'
    if (e.elite && n % 4 === 3) return 'rip'
    if (e.elite && g.blocking && n % 2 === 0) return 'bash'
    if (e.elite && n % 3 === 1) return 'great'
    return n % 3 === 2 ? 'pike' : 'cut'
  }
  if (e.kind === 'sentry') {
    if (g.floor === place.depths) {
      if (e.rage && (e.bloomAt ?? 0) <= g.time && d < 6.8) return 'bloom'
      if (d > 4.5) return d > 8.05 || e.attack === 'rootDive' ? 'burrow' : 'rootDive'
      return (['roots', 'burrow', 'rootWhip', 'rootDive'] as const)[n % 4]
    }
    if (canKick(g, e)) return 'rearKick'
    if (e.rage && d < 6.7 && e.attack !== 'greatshield' && n % 3 === 2) return 'greatshield'
    if (d > 4.1) return 'ride'
    if (d < 3.4 && e.attack !== 'flank' && (dot(toward(e, g.player), e.face) < 0.49 || n % 4 === 1))
      return 'flank'
    return n % 3 === 1 ? 'hoof' : 'lance'
  }
  return bossMove(g, e, d)
}
function followUp(g: Run, e: Enemy): Move | undefined {
  if (g.gaolActive) return gaolChain(g, e)
  if (e.kind === 'bat' && e.attack === 'lunge') return 'talons'
  if (e.kind === 'slime' && e.attack === 'snap' && e.turn % 2 === 1) return 'rend'
  if (e.kind === 'sentry') {
    const d = dist(e, g.player)
    if (canKick(g, e) && (e.attack === 'ride' || e.attack === 'lance' || e.attack === 'flank'))
      return 'rearKick'
    if (e.attack === 'ride' && dot(e.face, toward(e, g.player)) < -0.28) return
    if (e.attack === 'ride') return d < 2.36 && e.rage ? 'flank' : 'lance'
    if (e.attack === 'flank' && d < 4.2 && e.rage) return 'lance'
    if (e.rage && e.attack === 'rootDive' && d < 4.4) return 'rootWhip'
    if (e.rage && e.attack === 'burrow' && d < 3.7 && e.turn % 2 === 0) return 'roots'
    return
  }
  if (e.kind === 'knight') {
    if (e.captain && e.rage) {
      if (e.attack === 'advance') return 'split'
      if (e.attack === 'split' && dist(e, g.player) < 3.39) return 'reverse'
    }
    if (e.attack === 'shieldRush') {
      if (e.captain && (dot(e.face, toward(e, g.player)) < 0.17 || dist(e, g.player) > 4.38)) return
      return 'great'
    }
    if (e.attack === 'pike' && e.elite) return 'reverse'
    if (e.attack === 'cut' && (e.elite || e.turn % 2 === 1)) return 'reverse'
    if (e.attack === 'bash') return 'great'
    return
  }
  if (e.kind === 'king') return bossFollow(g, e)
}
export function leap(e: Enemy) {
  const t = leapPhase(e)
  return 4 * t * (1 - t)
}
function placeLanding(g: Run, e: Enemy) {
  const spec = moves[e.attack]
  const v = toward(e.origin, quarry(g, e))
  let length = Math.min(spec.step, dist(e.origin, quarry(g, e)))
  while (length > 0 && !walkable(g.room, add(e.origin, v, length), e.r + 0.045)) length -= 0.155
  e.zone = add(e.origin, v, Math.max(0, length))
}
function attackSound(g: Run, e: Enemy, cue: Effect) {
  g.sound.fx(cue, undefined, 0, { dx: e.x - g.player.x, dz: e.z - g.player.z })
}
export function prepare(g: Run, e: Enemy, attack: Move) {
  e.attack = attack
  e.read.start = g.time
  e.read.exposed = 0
  if (attack === 'rearKick') e.read.hoofAfter = g.time + 5.3
  if (attack === 'goldenThrust') e.read.thrustAfter = g.time + 5.1
  if (attack === 'storm') e.read.windAfter = g.time + 8
  if (attack === 'burrow') g.sound.line?.('roots_dive')
  else if (attack === 'bloom') g.sound.line?.('roots_bloom')
  else if (e.kind === 'bat' && attack === 'lunge') g.sound.line?.('hawk')
  else if (e.kind === 'slime' && attack === 'snap') g.sound.line?.('beast')
  else if (e.kind === 'mage' && attack === 'shot') g.sound.line?.('archer')
  else if (e.kind === 'knight' && attack === 'shieldRush') g.sound.line?.('knight')
  else if (e.kind === 'knight' && attack === 'pike') g.sound.line?.('soldier')
  e.mirror = 0
  if (attack === 'bloom') {
    e.bloomAt = g.time + 10.8
    g.warn('地面将接连喷发 · 离开金色裂隙', 1.43)
    attackSound(g, e, 'roar')
  }
  e.follow = undefined
  const spec = moves[attack]
  e.contact = e.allyContact = e.guard = false
  e.guardAge = 0
  e.aim = toward(e, quarry(g, e))
  if (attack === 'rearKick') {
    e.aim = { x: -e.face.x, z: -e.face.z }
  } else if (attack !== 'tail') e.face = e.aim
  e.label = spec.label
  e.origin = { x: e.x, z: e.z }
  e.zone = { x: quarry(g, e).x, z: quarry(g, e).z }
  if (spec.form === 'leap') placeLanding(g, e)
  e.wind = e.windTime =
    spec.wind *
    (spec.form === 'leap' || spec.form === 'flame' ? 1 : e.rage ? 0.91 : e.kind === 'king' ? 0.975 : 0.94)
  e.read.delay = holdTime(e)
  e.windTime += e.read.delay
  e.wind = e.windTime
  e.land = e.rest = e.swing = e.dash = 0
  if (e.kind === 'king' || e.kind === 'sentry' || e.captain || g.gaolActive) {
    g.strikeHistory.push(e.attack)
    if (g.strikeHistory.length > 128) g.strikeHistory.shift()
  }
  if (!['gun', 'mage'].includes(e.kind) || attack === 'wand') g.foeTempo = Math.max(g.foeTempo, 0.45)
  if (attack === 'sweep' || attack === 'sear' || attack === 'bite' || attack === 'rain') attackSound(g, e, 'roar')
  else if (attack === 'burrow') attackSound(g, e, 'rootSink')
  else if (attack === 'greatshield') attackSound(g, e, 'shieldLift')
  else if (attack === 'ride' || attack === 'hoof' || attack === 'rearKick' || attack === 'flank') attackSound(g, e, 'bridle')
  else if (attack === 'knife' || attack === 'castBack' || attack === 'flurry' || attack === 'dagger') attackSound(g, e, 'gilt')
  else if (attack === 'goldenThrust' || attack === 'holy' || attack === 'cleave') attackSound(g, e, 'holyEdge')
  else if (attack === 'staff' || attack === 'cross' || attack === 'dash' || attack === 'caneFall') attackSound(g, e, 'cane')
  else if (attack === 'fall' || attack === 'hammer') attackSound(g, e, 'hammerRaise')
  else if (stormAttack(attack)) attackSound(g, e, 'galeWind')
  else if (spec.form === 'bolt') attackSound(g, e, 'drawBow')
  else attackSound(g, e, spec.hits > 1 ? 'windup' : 'scuff')
}
export function beamAngle(b: Beam) {
  return b.a + b.dir * Math.max(0, b.age - b.charge) * b.rate
}
export const flameSpread = 0.058
export const flameCap = 0.73
export function fireWidth(s: number) {
  return 0.37 + Math.min(flameCap, s * flameSpread)
}
export const flameStart = 0.8
export const flameEnd = (b: Beam) => b.r + 0.12
export const flameEdge = (distance: number) => fireWidth(distance) + 0.09
export function inBreath(b: Beam, v: Point, p: Point) {
  const x = p.x - b.x,
    z = p.z - b.z
  const u = x * v.x + z * v.z
  return u > flameStart && u < flameEnd(b) && Math.abs(x * v.z - z * v.x) < flameEdge(u)
}
export function startBeam(g: Run, e: Enemy) {
  const sweep = e.attack === 'sweep'
  const sign = e.turn % 2 === 0 ? -1 : 1
  const a = Math.atan2(e.aim.z, e.aim.x)
  const max = sweep ? 16.1 : 11.6
  g.beam = {
    x: e.x,
    z: e.z,
    a: a - sign * (sweep ? 1.32 : 0.315),
    dir: sign,
    age: 0,
    life: sweep ? 3.14 : 1.97,
    charge: sweep ? 0.61 : 0.46,
    r: max,
    max,
    rate: sweep ? 1.07 : 0.48,
    trail: 0.1,
    burnt: false,
  }
}
function approach(g: Run, e: Enemy, v: Point, s: number) {
  const p = { x: e.x, z: e.z }
  move(g.room, e, v, s)
  const length = dist(p, e)
  e.moving = length > 0.00035
  const foot = e.foot
  e.foot += length * 2.98
  // Cadence follows travel so a blocked or staggered horse falls silent.
  if (e.kind === 'sentry' && g.floor === place.moor && Math.floor(foot / Math.PI) !== Math.floor(e.foot / Math.PI))
    attackSound(g, e, 'hoofbeat')
  return length
}
function beginActive(g: Run, e: Enemy) {
  const s = moves[e.attack]
  e.swing = s.active
  e.wind = 0
  if (s.form === 'rush') e.dash = s.active
  if (s.form === 'leap') {
    e.x = e.zone.x
    e.z = e.zone.z
  }
  if (s.form === 'bolt') {
    const gun = e.kind === 'gun',
      dagger = e.attack === 'knife' || e.attack === 'castBack'
    const gust = stormAttack(e.attack)
    const speed = gust
      ? e.attack === 'storm'
        ? 10.9
        : 14.6
      : gun
        ? 16.4
        : e.attack === 'castBack'
          ? 16.75
          : dagger
            ? 13.9
            : 11.69
    // Exactly one physical projectile. Its direction was fixed at the end of
    // the tell. Pillars block all of the arrows, knives and spells.
    const bolt = g.shoot(
      add(e, e.aim, e.r * 0.47),
      e.aim,
      true,
      speed,
      s.hits,
      s.reach / speed,
      projectileRadius(e),
      gust ? 'storm' : gun ? 'bolt' : dagger ? 'knife' : 'quarrel',
    )
    bolt.origin = { foe: e, move: e.attack, label: s.label, cost: s.cost }
    attackSound(g, e, gust ? 'rush' : dagger ? 'throw' : gun ? 'ballista' : 'bow')
  } else if (s.form === 'flame') startBeam(g, e)
  else if (s.form === 'rain') castRain(g, e)
  else if (e.attack === 'rearKick') {
    g.burst(add(e, e.aim, 0.89), 0xc59458, 13, 0.095, 1.13)
    attackSound(g, e, 'impact')
  } else if (s.form === 'rush') attackSound(g, e, 'rush')
  else if (s.form === 'spin' || s.form === 'bite' || s.form === 'sweep') attackSound(g, e, 'bladeWind')
  else if (s.form === 'overhead' || s.form === 'stab') attackSound(g, e, 'cutAir')
}
function groundBlow(g: Run, e: Enemy) {
  const s = moves[e.attack]
  if (e.kind === 'king' && !g.miniboss) {
    for (const b of g.blocks)
      if (b.hp > 0 && isFinite(b.hp) && dist(e, b) < s.reach + b.r) {
        b.hp = 0
        g.burst(b, 0xcaa482, 22, 0.135, 2.08)
        g.sound.fx('break')
      }
  }
  if (s.form === 'quake') {
    const serial = e.attack === 'ruin' ? 3 : e.attack === 'quake' ? 2 : 1
    g.tides.push({
      x: e.x,
      z: e.z,
      r: 0,
      speed: serial === 1 ? 9.06 : 10.48,
      max: s.reach,
      hit: false,
      serial,
      power: s.hits,
      label: s.label,
    })
    if (e.attack === 'bloom') {
      // Positions are committed at impact. The warning never follows a roll.
      const centre = { x: g.player.x, z: g.player.z }
      const fwd = toward(e, centre)
      // Find a reachable gap first. Point the open side of the bloom
      // towards it. Once the ground is marked it cannot follow the player.
      let gap = fwd,
        best = -Infinity
      const side = (e.turn + Math.floor(e.seed)) % 2 ? 1 : -1
      for (let i = 0; i < 16; i++) {
        const v = turn(fwd, (side * i * Math.PI) / 8)
        const q = add(centre, v, 2.93)
        if (!walkable(g.room, q, g.player.r) || !clearPath(g.room, centre, q, g.player.r)) continue
        const margin = dist(q, e)
        if (margin < e.r + g.player.r + 0.57 || dist(add(centre, v, 1.5), e) < e.r + g.player.r + 0.29)
          continue
        const score =
          Math.min(6.85, margin) - 0.06 * Math.hypot(q.x, q.z) + 0.7 * dot(v, turn(fwd, side * 1.22))
        if (score > best) {
          gap = v
          best = score
        }
      }
      e.read.rootGap = Math.atan2(gap.z, gap.x)
      const points = [
        centre,
        add(centre, turn(gap, side * 1.47), 3.57),
        add(centre, turn(gap, -side * 1.47), 3.57),
        add(centre, gap, -3.82),
      ]
      for (let i = 0; i < points.length; i++) {
        const p = points[i],
          delay = 1.07 + 0.324 * i
        if (!walkable(g.room, p, 0.18)) continue
        g.tides.push({
          ...p,
          r: 0,
          speed: 7.7,
          max: 1.64,
          hit: false,
          serial: 4,
          delay,
          span: delay,
          power: 2,
          label: '黄金爆裂 · 地刺',
        })
      }
    }
    g.sound.fx('stone')
    g.shake = 0.147 + serial * 0.023
    g.burst(e, 0xcba572, 16, 0.12, 1.4)
  } else {
    attackSound(g, e, e.attack === 'fall' ? 'hammer' : e.attack === 'greatshield' ? 'shieldCrash'
      : e.attack === 'burrow' ? 'rootBurst' : 'stone')
    g.shake = 0.18
    g.burst(e, 0xc7a477, 27, 0.13, s.reach)
    const a = g.ally
    if (a && dist(a, e) < s.reach + a.r * 0.45 && clearPath(g.room, e, a, 0.05, false)) hurtAlly(g, s.hits)
    if (dist(g.player, e) < s.reach + g.player.r * 0.45 && clearPath(g.room, e, g.player, 0.05, false))
      g.hurt(e, e, true, s.hits, s.cost, false)
  }
}
// Both combatants see the same moving blade. Standing next to a summon
// never consumes a swing for the player or gives either actor immunity.
function touches(g: Run, e: Enemy, who: Circle) {
  const s = moves[e.attack],
    delta = dist(who, e)
  if (delta > s.reach + who.r * 0.84 || !clearPath(g.room, e, who, 0.032, false)) return false
  if (s.form === 'rush') return true
  if (!inThrustLane(e, who)) return false
  const p = toward(e, who)
  if (s.form !== 'spin' && delta >= 0.64 && dot(p, e.aim) < Math.cos(s.arc + 0.1)) return false
  return (
    (s.form !== 'sweep' && s.form !== 'spin') ||
    dot(p, weaponEdge(e)) >= Math.cos(0.5 + Math.min(0.62, 0.66 / (delta + 0.2)))
  )
}
function active(g: Run, e: Enemy, dt: number) {
  const s = moves[e.attack]
  const shifted = movingWeapon(e)
  const leaving = s.step < 0
  if (s.step !== 0 && s.form !== 'leap') {
    const target = quarry(g, e)
    const d = dist(e, target)
    if (leaving || s.form === 'rush' || d > e.r + target.r - 0.12 || dot(toward(e, target), e.aim) < 0) {
      if (e.attack === 'ride') {
        const t = activePhase(e)
        const step = s.step * (strideDistance(Math.min(1, t + dt / s.active)) - strideDistance(t))
        approach(g, e, e.aim, step)
        if (Math.floor(t * 7) !== Math.floor((t + dt / s.active) * 7))
          g.burst(add(e, e.aim, -0.77), 0x93795a, 4, 0.086, 0.67)
      } else approach(g, e, e.aim, shifted * dt)
    }
  }
  if (striking(e) && (!e.contact || (g.ally && !e.allyContact))) {
    if (s.form === 'quake' || s.form === 'leap') {
      e.allyContact = e.contact = true
      groundBlow(g, e)
    } else if (s.form !== 'bolt' && s.form !== 'flame' && s.form !== 'rain') {
      const playerHit = !e.contact && touches(g, e, g.player)
      const allyHit = g.ally && !e.allyContact && touches(g, e, g.ally)
      if (e.attack === 'bite' && e.rage) {
        // The jaw can carry one target only. The marked fighter has priority.
        const aimAlly = !!g.ally?.marked
        if (playerHit) e.contact = true
        if (allyHit) e.allyContact = true
        if (aimAlly && allyHit && catchFighter(g, e, false)) return
        if (playerHit && catchFighter(g, e, true)) return
        if (!aimAlly && allyHit && catchFighter(g, e, false)) return
      } else {
        if (allyHit) {
          e.allyContact = true
          hurtAlly(g, s.hits)
        }
        if (playerHit) {
          e.contact = true
          g.hurt(e, e, s.guard === 'evade', s.hits, s.cost, s.guard === 'normal')
          if (!e.swing) return
        }
      }
      for (const b of g.blocks) {
        if (!isFinite(b.hp) || b.hp <= 0 || dist(b, e) > s.reach + b.r) continue
        if (dot(toward(e, b), weaponEdge(e)) > 0.73) {
          b.hp -= e.kind === 'king' ? 72 : dt * 24 * s.hits
          if (b.hp <= 0) {
            g.sound.fx('break')
            g.burst(b, 0xae8451, 11, 0.086)
          }
        }
      }
    }
  }
  e.swing = Math.max(0, e.swing - dt)
  if (e.dash > 0) e.dash = e.swing
  if (e.swing > 0) return
  e.dash = 0
  e.turn++
  e.phaseTurn++
  e.follow = followUp(g, e)
  e.land = e.follow ? 0.204 : Math.min(0.6, s.rest * 0.72)
  e.rest = e.follow ? (s.form === 'quake' ? 0.21 : 0.142) : s.rest * (e.kind === 'king' ? 0.88 : 0.85)
  if (e.attack === 'bloom') e.rest = Math.max(e.rest, 2.24)
  recover(g, e)
  if (s.form === 'overhead' || (s.form === 'stab' && s.hits >= 2)) {
    const pos = add(e, e.aim, s.reach * 0.8)
    g.burst(pos, 0xbb9365, 8, 0.079, 0.64)
    g.shake = Math.max(0.063, g.shake)
    g.sound.fx('impact')
  }
}
function track(g: Run, e: Enemy, dt: number) {
  const s = moves[e.attack]
  const before = e.wind
  e.wind = Math.max(0, e.wind - dt)
  const u = 1 - e.wind / e.windTime
  if (e.attack === 'drag' && Math.floor(before * 14) !== Math.floor(e.wind * 14))
    g.burst(add(e, turn(e.aim, 1.35), 1.72), 0xffbe62, 4, 0.061)
  if (s.form === 'leap') {
    if (u < 0.39) placeLanding(g, e)
    if (e.attack === 'burrow' && u > 0.22 && Math.floor(before * 23) !== Math.floor(e.wind * 23)) {
      g.burst(e, u < 0.83 ? 0x907154 : 0xffbf62, 5, 0.1, 0.86)
      if (u > 0.39 && dist(e, e.zone) > 0.95) {
        const v = toward(e, e.zone)
        g.burst(add(e, v, 0.87), 0xffd082, 3, 0.069, 0.42)
        for (const side of [-1, 1])
          g.burst(add(e, turn(v, side * 1.11), 0.56), 0xa7805a, 2, 0.09, 0.48)
      }
    }
    if (e.attack === 'burrow' && before > 0.25 && e.wind <= 0.25) attackSound(g, e, 'rootCrack')
    const k = leapPhase(e),
      blend = k * k * (3 - 2 * k)
    e.x = e.origin.x + (e.zone.x - e.origin.x) * blend
    e.z = e.origin.z + (e.zone.z - e.origin.z) * blend
  }
  if (e.attack !== 'rearKick' && e.wind > s.lock && u < (s.form === 'leap' ? 0.4 : 0.91)) {
    // Read sustained lateral movement only during the wind-up. The
    // projectile and visible tell share the same frozen aim at the lock.
    const predict = s.form === 'bolt' && e.salvo > 0.16 && e.kind !== 'gun'
    const target = quarry(g, e)
    const time = predict ? Math.min(0.505, dist(e, target) * 0.058) : 0
    const ahead = time ? add(target, e.lead, time) : target
    const goal = toward(e, time && clearPath(g.room, e, ahead, 0.11, false) ? ahead : target)
    const delta = Math.atan2(e.aim.x * goal.z - e.aim.z * goal.x, dot(e.aim, goal))
    const cap = dt * (e.kind === 'king' ? 3.67 : e.attack === 'shieldRush' ? 1.87 : 2.84)
    e.aim = turn(e.aim, Math.max(-cap, Math.min(cap, delta)))
    if (e.attack !== 'tail') e.face = e.aim
  }
  if (
    e.attack === 'gale' &&
    dist(g.player, e) < 5.67 &&
    g.roll <= 0 &&
    g.duel.action !== 'thrust' &&
    clearPath(g.room, e, g.player, 0.07, false)
  )
    move(g.room, g.player, toward(g.player, e), dt * (g.blocking ? 0.46 : 1.89) * u)
  if (e.attack === 'rush' && e.kind === 'king' && u < 0.51)
    approach(g, e, turn(e.aim, Math.PI * 0.4), dt * 1.82)
  if (before > s.lock && e.wind <= s.lock) attackSound(g, e, s.guard === 'evade' ? 'snap' : 'steel')
  if (!e.wind) beginActive(g, e)
}
function reach(e: Enemy) {
  switch (e.kind) {
    case 'mage':
      return 11.72
    case 'gun':
      return 26
    case 'king':
      return 17.2
    case 'knight':
      return 3.89
    case 'bat':
      return 6.23
    case 'sentry':
      return 10.81
    case 'slime':
      return 2.97
  }
}
// A crossbow needs a line beyond the front rank. Search both flanks at
// intervals, then commit to the same perch until the lane actually clears.
function clearShot(g: Run, e: Enemy, p: Point) {
  const d = dist(p, g.player)
  const v = toward(p, g.player)
  return clearPath(g.room, p, g.player, 0.18) && !g.enemies.some((other) => {
    if (other === e || other.hp <= 0) return false
    const x = other.x - p.x, z = other.z - p.z
    const t = x * v.x + z * v.z
    return t > 0 && t < d && Math.abs(x * v.z - z * v.x) < other.r + 0.31
  })
}
function findPerch(g: Run, e: Enemy, direct: Point) {
  for (const range of [1.69, 2.94, 4.31])
    for (const angle of [1.48, -1.48, 0.91, -0.91, 2.04, -2.04]) {
      const p = add(e, turn(direct, angle * Math.sign(e.lane)), range)
      if (walkable(g.room, p, e.r) && clearPath(g.room, e, p, e.r) && clearShot(g, e, p)) return p
    }
}
function reloadChance(g: Run, e: Enemy) {
  return e.salvo > 0.112 && e.react <= 0 && g.duel.action === 'load' && g.duel.age > 0.16 &&
    !e.captain && !g.gaolActive && (e.kind === 'knight' || e.kind === 'bat' || e.kind === 'slime') &&
    dot(e.face, toward(e, g.player)) > 0.28 && clearPath(g.room, e, g.player, 0.16)
}
function chase(g: Run, e: Enemy, dt: number, open: boolean, waiting: boolean, screened: boolean) {
  const target = quarry(g, e)
  const d = dist(e, target)
  const direct = toward(e, target)
  const caster = e.kind === 'mage'
  let v = direct
  e.plan -= dt
  if (caster && screened && d < 11.72) {
    e.search = (e.search ?? 0) - dt
    if (e.perch && dist(e, e.perch) < 0.21) e.perch = undefined
    if (e.search <= 0) {
      e.perch = findPerch(g, e, direct)
      e.search = 0.48
    }
  } else e.perch = undefined
  if (e.perch) e.route.length = 0
  else if (!open || !clearPath(g.room, e, target, e.r)) {
    if (e.plan <= 0) {
      e.route = pathTo(g.room, e, target, e.r)
      e.plan = 0.36 + g.rng() * 0.22
    }
    while (e.route.length && dist(e, e.route[0]) < 0.28) e.route.shift()
  } else e.route.length = 0
  if (e.perch) v = toward(e, e.perch)
  else if (e.route.length) v = toward(e, e.route[0])
  else if (open && caster && d < 6.5) v = turn(direct, Math.sign(e.lane) * (d < 4.1 ? 2.59 : 1.42))
  else if (open && waiting) v = turn(direct, Math.sign(e.lane) * (d < 2.78 ? 2.35 : d > 5.36 ? 0.61 : 1.41))
  else if (open && e.kind === 'slime' && d > 3.49 && d < 7.54 && g.enemies.length > 1) {
    const flank = turn(direct, Math.sign(e.lane) * 0.63)
    if (clearPath(g.room, e, add(e, flank, 1.09), e.r)) v = flank
  }
  else if (open && e.kind === 'knight' && d < 5.56) v = turn(direct, 0.274 * e.lane)
  else if (open && e.kind === 'king' && d < 3) v = turn(direct, e.lane * 1.69)
  let speed = e.speed * (e.slow > 0 ? 0.61 : 1) * (e.rage ? 1.15 : 1)
  const closing = e.salvo > 0.112 && e.react <= 0 && d > 3.14
  if (e.guard) speed *= closing ? 0.929 : 0.64
  if (closing && !caster) speed *= 1 + Math.min(0.44, 0.146 + 0.29 * e.salvo)
  if (closing && caster && d > 5.92 && open && !e.route.length && !e.perch) {
    v = turn(direct, Math.sign(e.lane) * (d < 9.4 ? 1.255 : 0.675))
    speed *= 1.362
  }
  if (e.kind === 'king' && d > 6.3) speed *= 1.52
  if (closing && !waiting && reloadChance(g, e) && d < 10.46 && !e.route.length) {
    v = direct
    speed *= 1.26
  }
  if (waiting) speed *= 0.81
  if (e.kind === 'bat') speed *= 1.18
  if (approach(g, e, v, dt * speed) < dt * 0.06) {
    e.blocked = (e.blocked ?? 0) + dt
    if (e.blocked >= 0.34) {
      e.plan = 0
      e.perch = undefined
      for (const a of [0.95, -0.95, 1.61, -1.61]) {
        const tangent = turn(v, a * Math.sign(e.lane))
        const p = add(e, tangent, 0.93)
        if (!walkable(g.room, p, e.r) || !clearPath(g.room, e, p, e.r)) continue
        e.route = [p]
        e.plan = 0.33
        approach(g, e, tangent, dt * speed)
        break
      }
    } else if (open) approach(g, e, turn(direct, -e.lane * 0.76), dt * speed)
  } else e.blocked = 0
  e.aim = open ? direct : v
}
function turnOne(g: Run, e: Enemy, dt: number) {
  e.land = Math.max(0, e.land - dt)
  if (e.mirror) e.mirror = Math.max(0, e.mirror - dt)
  if (e.reflectCD) e.reflectCD = Math.max(0, e.reflectCD - dt)
  if (e.discard) e.discard = Math.max(0, e.discard - dt)
  e.salvo = Math.max(0, e.salvo - dt * 0.212)
  e.react = Math.max(0, e.react - dt)
  if (e.salvo > 0 && dt > 0) {
    const f = 1 - Math.exp(-dt * 5.83)
    const estimate = (n: number) => Math.max(-4.76, Math.min(4.76, n / dt))
    e.lead.x += (estimate(g.player.x - e.lastSeen.x) - e.lead.x) * f
    e.lead.z += (estimate(g.player.z - e.lastSeen.z) - e.lead.z) * f
  } else {
    e.lead.x = e.lead.z = 0
  }
  e.lastSeen.x = g.player.x
  e.lastSeen.z = g.player.z
  e.slow -= dt
  e.hitDelay -= dt
  e.finisherLock = Math.max(0, e.finisherLock - dt)
  e.reel = Math.max(0, e.reel - dt * 5.6)
  e.grit -= dt
  e.parried = Math.max(0, e.parried - dt)
  e.flash = Math.max(0, e.flash - dt)
  e.born += dt
  e.moving = false
  if (e.hitDelay < 0) e.poise = Math.max(0, e.poise - dt * 6.75)
  const king = e.kind === 'king',
    gun = e.kind === 'gun'
  if (e.hp <= 0 || e.born < 0.42 || (king && (g.shield || g.bossStun > 0 || g.beam))) return
  if (king && g.clutch) {
    clutchTurn(g, e, dt)
    return
  }
  if (king && g.miniboss) readMotion(g, e)
  if (king && g.bound > 0) {
    g.bound = Math.max(0, g.bound - dt)
    e.guard = false
    return
  }
  if (e.stun > 0) {
    e.mirror = 0
    e.guard = false
    e.stun = Math.max(0, e.stun - dt)
    return
  }
  if (e.swing > 0) {
    active(g, e, dt)
    return
  }
  if (e.wind > 0) {
    track(g, e, dt)
    return
  }
  if (e.kind === 'sentry' && !e.rage && e.hp <= e.max * 0.568) {
    e.rage = true
    e.follow = undefined
    e.phaseTurn = 0
    e.rest = 0.54
    g.warn(g.floor === place.depths ? '树灵苏醒 · 注意脚下的裂隙' : '金盾高举 · 提防落地震波', 1.5)
    attackSound(g, e, g.floor === place.depths ? 'roar' : 'shieldLift')
    g.burst(e, 0xfecd75, 19, 0.076, 1.4)
  }
  if (e.captain && (e.hp <= e.max * 0.5 || e.ward === 0) && !e.rage) {
    e.rage = true
    g.sound.line?.('captain')
    e.guard = false
    e.discard = 0.78
    e.follow = undefined
    e.rest = Math.max(e.rest, 0.81)
    e.speed = 3.49
    g.warn('弃盾双持 · 留意第二剑', 1.42)
    attackSound(g, e, 'discardShield')
    g.burst(add(e, turn(e.face, 1.57), 0.8), 0xb99666, 12, 0.086, 0.92)
  }
  if (king && g.ally) {
    if (g.ally.marked && g.ally.life <= 0) e.follow = undefined
    if (!e.follow && !e.land && e.rest <= 0.39) pickQuarry(g, e)
  }
  const target = quarry(g, e)
  const d = dist(e, target)
  if (e.kind === 'sentry' && g.floor === place.moor && !e.alert && e.hp === e.max && d > 6.49) {
    const point = { x: Math.sin(g.time * 0.46) * 6.92, z: -1.84 + Math.cos(g.time * 0.88) * 1.38 }
    e.aim = e.face = toward(e, point)
    approach(g, e, e.aim, dt * 1.73)
    return
  }
  const open = clearPath(g.room, e, target, 0.16, false)
  if (e.hp !== e.max || (open && d < 10.3) || g.age > 4 + e.seed * 0.2 || g.wave) e.alert = true
  if (!e.alert) {
    e.face = e.aim = dir(Math.sin(e.seed + g.time * 0.8), 1)
    return
  }
  e.rest = Math.max(0, e.rest - dt)
  if (e.follow && e.rest <= 0) {
    const next = moves[e.follow]
    const within =
      next.form === 'quake' ||
      next.form === 'leap' ||
      (open && d < next.reach + Math.max(0.15, next.step) + 0.83)
    if (within && (!e.captain || dot(e.face, toward(e, target)) > 0.17) &&
      (e.follow !== 'rearKick' || canKick(g, e))) {
      prepare(g, e, e.follow)
      return
    }
    e.follow = undefined
    e.rest = 0.65
    e.land = 0.38
  }
  if (e.land > 0 || e.follow || freeCounter(g, e)) return
  // The next melee combatant advances from a flank, not directly through
  // the front one. Ranged enemies cannot fire through another soldier.
  // A crossbow stock is a close-range melee strike too. Respect the
  // current melee opening so enemies cannot alternate corner stuns.
  const ranged = gun || (e.kind === 'mage' && d >= 2.37)
  const other = g.enemies.some(
    (o) =>
      o !== e &&
      o.hp > 0 &&
      !o.stun &&
      (o.wind > 0 || o.swing > 0 || o.follow) &&
      o.kind !== 'gun' &&
      (o.kind !== 'mage' || o.attack === 'wand'),
  )
  const waiting = !king && !ranged && (g.foeTempo > 0 || other)
  const sight = ranged && clearShot(g, e, e)
  const canShoot =
    ranged &&
    sight &&
    g.shots.every((s) => !s.foe) &&
    g.enemies.every((o) => o === e || !(o.wind > 0 && moves[o.attack].form === 'bolt'))
  const returnedFire = e.salvo > 0.112 && e.react <= 0
  if (e.kind === 'sentry' && g.floor === place.moor && !e.reflectCD && open && !e.follow && d > 3.08) {
    // Only react to an incoming visible spell at medium range.
    const threat = g.shots.some(
      (b) =>
        !b.foe &&
        !b.wait &&
        (b.kind === 'glint' || b.kind === 'comet' || b.kind === 'spark') &&
        b.owner?.kind !== 'bow' &&
        dist(e, b) > 3.1 &&
        dist(e, b) < 10.72 &&
        dot(toward(b, e), dir(b.v.x, b.v.z)) > 0.91,
    )
    if (threat) {
      e.reflectCD = 5.4
      e.mirror = 1.05
      e.rest = Math.max(e.rest, 1.14)
      e.face = e.aim = toward(e, target)
      attackSound(g, e, 'shieldGlint')
      g.warn('黄金盾反 · 停止施法或绕至身后', 1.04)
    }
  }
  if (e.mirror && e.mirror > 0) {
    e.guardAge = Math.min(1, e.guardAge + dt * 8)
    return
  }
  const range = e.captain ? 5.49 : returnedFire && e.kind === 'knight' && (e.elite || reloadChance(g, e))
    ? 4.528 : reach(e)
  const aggro = d < (g.gaolActive ? Math.max(range, g.layer === 3 ? 7.85 : 4.86) : range)
  const facing = !e.captain || dot(e.face, toward(e, target)) > 0.8
  if (!e.rest && facing && (open || (king && d > 5.97)) && aggro && !waiting && (!ranged || canShoot)) {
    prepare(g, e, choose(g, e, d))
    return
  }
  const underFire = returnedFire && d > 3.01 && d < 14.22
  const guarding = e.guard
  e.guard =
    e.kind === 'knight' &&
    !e.rage &&
    open &&
    e.grit <= 0 &&
    (underFire || (d < 7.8 && (e.elite || e.turn % 2 === 1 || waiting)))
  if (!guarding && e.guard && e.guardAge < 0.2) attackSound(g, e, 'raiseGuard')
  e.guardAge = e.guard ? Math.min(1, e.guardAge + dt * 6) : Math.max(0, e.guardAge - dt * 9)
  if (!gun) {
    if (!e.rest || d > 2.14 || waiting || ranged) chase(g, e, dt, open, waiting, ranged && !sight)
    else e.aim = toward(e, target)
  } else e.aim = toward(e, target)
  const delta = Math.atan2(e.face.x * e.aim.z - e.face.z * e.aim.x, dot(e.face, e.aim))
  const max = dt * (king ? 3.15 : e.captain ? 3.67 : 5.8)
  e.face = turn(e.face, Math.max(-max, Math.min(max, delta)))
}
function graftDragon(g: Run, e: Enemy, dt: number) {
  const before = g.graft
  g.graft = Math.min(graftTime, before + dt)
  const u = Math.min(1, g.graft / 1.06)
  const t = u * u * (3 - 2 * u)
  e.x = g.graftFrom.x * (1 - t) + dragonSite.x * t
  e.z = g.graftFrom.z * (1 - t) + dragonSite.z * t
  e.face = { x: 1, z: 0 }
  e.moving = false
  e.stun = e.poise = e.dash = e.wind = e.swing = 0
  if (before < 1.31 && g.graft >= 1.31) g.sound.fx('windup')
  if (before < 1.95 && g.graft >= 1.95) {
    g.burst(e, 0xd27530, 39, 0.112, 1.91)
    g.sound.fx('break')
    g.sound.fx('impact')
    g.shake = 0.187
    g.stop = 0.084
  }
  if (before < 2.68 && g.graft >= 2.68) {
    g.sound.line?.('dragon')
    g.burst(add(e, { x: 1.85, z: 0 }), 0xffbd52, 27, 0.155, 2.17)
    g.sound.fx('roar')
    g.shake = 0.178
  }
  if (g.graft >= graftTime) {
    g.shield = false
    e.turn = e.phaseTurn = 0
    e.aim = e.face = toward(e, g.player)
    prepare(g, e, 'sweep')
    e.routine = 1
    g.safe = Math.max(g.safe, 0.45)
  }
}
function hazards(g: Run, dt: number) {
  for (const w of g.tides) {
    if (w.delay && w.delay > 0) {
      w.delay = Math.max(0, w.delay - dt)
      if (w.delay > 0) continue
      g.burst(w, 0xffcf79, 20, 0.125, 1.9)
      g.sound.fx('stone')
      g.shake = Math.max(g.shake, 0.115)
    }
    const before = w.r
    w.r += dt * w.speed
    const a = g.ally
    if (
      a &&
      !w.hitAlly &&
      dist(w, a) >= before - 0.36 &&
      dist(w, a) <= Math.min(w.max, w.r) + 0.39 &&
      clearPath(g.room, w, a, 0.02, false)
    ) {
      w.hitAlly = true
      hurtAlly(g, w.power)
    }
    const r = dist(w, g.player)
    if (
      !w.hit &&
      r >= before - 0.36 &&
      r <= Math.min(w.max, w.r) + 0.39 &&
      clearPath(g.room, w, g.player, 0.02, false)
    ) {
      w.hit = true
      g.hurt(w, g.boss, true, w.power, 50, false, w.label)
    }
  }
  g.tides = g.tides.filter((w) => w.r <= w.max)
  for (const spot of g.ashPatches) {
    spot.life -= dt
    if (
      g.ally &&
      !spot.hitAlly &&
      spot.life > 0.25 &&
      spot.life < 1.9 &&
      dist(spot, g.ally) < spot.r * 0.84
    ) {
      spot.hitAlly = true
      hurtAlly(g, 1)
    }
    if (spot.life > 0.25 && spot.life < 1.9 && dist(spot, g.player) < spot.r * 0.84) {
      g.hurt(spot, undefined, true, 1, 0, false, '余烬')
      spot.life = 0.22
    }
  }
  g.ashPatches = g.ashPatches.filter((s) => s.life > 0)
  const b = g.beam
  if (!b) return
  if (b.age < b.charge && b.age + dt >= b.charge) {
    g.sound.fx('thunder')
    g.shake = 0.122
  }
  if (
    b.age >= b.charge &&
    Math.floor((b.age - b.charge + dt) / 0.173) > Math.floor((b.age - b.charge) / 0.173)
  )
    g.sound.fx('jet')
  b.age += dt
  const a = beamAngle(b)
  const v = { x: Math.cos(a), z: Math.sin(a) }
  const distanceX = (Math.sign(v.x) * g.room.w - b.x) / (v.x || 0.00001)
  const distanceZ = (Math.sign(v.z) * g.room.h - b.z) / (v.z || 0.00001)
  b.r = Math.min(b.max, Math.abs(v.x) > 0.0001 ? distanceX : 30, Math.abs(v.z) > 0.0001 ? distanceZ : 30)
  for (const p of g.blocks) {
    if (p.hp <= 0) continue
    const x = p.x - b.x,
      z = p.z - b.z,
      s = x * v.x + z * v.z,
      off = Math.abs(x * v.z - z * v.x)
    if (s > 0 && s < b.r + p.r && off < p.r) {
      b.r = Math.min(b.r, Math.max(0.25, s - Math.sqrt(p.r * p.r - off * off)))
      if (isFinite(p.hp) && b.age >= b.charge && (p.hp -= dt * 54) <= 0) {
        g.sound.fx('break')
        g.burst(p, 0xee934a, 18, 0.116, 2.17)
      }
    }
  }
  const boss = g.boss
  if (boss) boss.face = v
  if (b.age > b.charge) {
    if (g.ally && !b.burntAlly && inBreath(b, v, g.ally)) {
      hurtAlly(g, 2)
      b.burntAlly = true
    }
    if (!b.burnt && inBreath(b, v, g.player)) {
      g.hurt(b, boss, true, 2, 50, false)
      b.burnt = true
    }
    b.trail -= dt
    if (b.trail <= 0) {
      b.trail = 0.31
      const near = Math.min(b.r - 0.66, b.rate > 1 ? 5.5 + Math.sin(a * 3) * 1.75 : 4.12 + b.age * 2)
      if (near > 2.45) g.ashPatches.push({ ...add(b, v, near), r: 0.82, life: 2.35 })
    }
  }
  if (b.age > b.life) {
    const flanked = boss && behindBreath(g, boss)
    g.beam = undefined
    if (boss) {
      boss.swing = 0
      boss.turn++
      boss.phaseTurn++
      boss.land = 0.51
      boss.rest = flanked ? 1.67 : 1.18
    }
  }
}
export function enemiesTurn(g: Run, dt: number) {
  const boss = g.boss
  g.foeTempo = Math.max(0, g.foeTempo - dt)
  g.bossStun = Math.max(0, g.bossStun - dt)
  if (boss && g.shield) graftDragon(g, boss, dt)
  const a = g.ally
  if (a && a.life > 0 && boss && g.clutch?.victim !== 'ally') companionTurn(g, a, boss, dt)
  if (boss && boss.hp <= 0) return
  for (const e of g.enemies) {
    turnOne(g, e, dt)
    // Feet cannot occupy the same space. Rolling, a leap and the staged
    // shoulder step of a riposte intentionally pass through the contact line.
    if (
      e.hp > 0 &&
      g.clutch?.victim !== 'hero' &&
      !g.roll &&
      !g.duel.executing &&
      leap(e) < 0.12 &&
      e.born > 0.24
    ) {
      const d = dist(g.player, e)
      // Keep a shoulder's clearance for weapon readback. This small
      // space still lets the shortest dagger connect from any angle.
      const buffer = e.kind === 'king' ? 0.34 : e.kind === 'sentry' ? 0.26 : e.captain ? 0.17 : 0.09
      const overlap = e.r + g.player.r + buffer - d
      if (overlap > 0) {
        const away = d > 0.001 ? toward(e, g.player) : e.face
        move(g.room, g.player, away, Math.min(overlap, dt * 8.67))
        const remaining = e.r + g.player.r + buffer - 0.07 - dist(g.player, e)
        if (remaining > 0 && e.kind !== 'gun' && !e.wind && !e.swing && !e.dash)
          move(g.room, e, away, -Math.min(remaining, dt * 3.5))
      }
    }
    if (e.kind === 'gun' || e.swing || e.wind || e.stun || g.shield || g.beam) continue
    for (const other of g.enemies) {
      if (other === e) continue
      const delta = e.r + other.r + 0.18 - dist(e, other)
      if (delta > 0) move(g.room, e, toward(other, e), Math.min(dt * 2.34, delta * 0.42))
    }
  }
  hazards(g, dt)
  rainTurn(g, dt)
}
