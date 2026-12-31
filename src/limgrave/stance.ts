import type { Enemy } from './enemies.ts'
import type { Point } from './routes.ts'
import { dir, dot, toward, dist, clearPath } from './routes.ts'
import type { Run } from './game.ts'
import { braceAt, pullLead } from './finisher.ts'

function ease(x: number) {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

function jolt(t: number) {
  return ease(1 + (t < 0 ? t / 0.086 : -t / 0.23))
}

// All times use simulation seconds. Both the mesh rig and the damage system
// read this clock, including hit stop. An input can be queued during recovery
// but cannot turn an already committed swing.
export const deathDuration = 3.48
export const rollLength = 0.5
export const rollCost = 24
export const dodgeStart = 0.042
export const dodgeEnd = 0.283
export const parryOpen = 0.035
export const parryClose = 0.193
export const parryLength = 0.347
export const parryCost = 10
// Shared by the HUD and both keyboard and touch input.
export function canStartParry(g: Run) {
  const m = g.duel
  return g.hp > 0 && !g.rite && !g.shield && !g.roll && !g.broken &&
    !m.stagger && m.parryDelay <= 0 && g.clutch?.victim !== 'hero' && m.canFinish
}
export const invulnerableRoll = (roll: number) =>
  roll > 0 && rollLength - roll >= dodgeStart && rollLength - roll < dodgeEnd
export type Motion =
  | 'idle'
  | 'light'
  | 'heavy'
  | 'counter'
  | 'draw'
  | 'thrust'
  | 'cast'
  | 'drink'
  | 'throw'
  | 'load'
  | 'nail'
  | 'loot'
export type Reaction = 'none' | 'guard' | 'parry' | 'dodge'
export type StoneContact = {
  at: Point
  normal: Point
  tangent: number
  power: number
  age: number
}
export class Stance {
  action: Motion = 'idle'
  age = 0
  windup = 0
  contact = 0
  end = 0
  hold = 0
  held = false
  empowered = false
  chase = false
  skill = false
  // These describe the committed animation, independent of buff expiry.
  roaring = false
  strongArt = false
  holdSkill = false
  committed = false
  beat = 0
  firstHit = new Set<Enemy>()
  link = 0
  linkRequest: 'none' | 'light' | 'heavy' = 'none'
  blue = false
  acted = false
  stagger = 0
  lock?: Enemy
  executing?: Enemy
  shoulder?: Point
  impact = 0
  contactFlash = 0
  contactPower = 0
  contactAt: Point = { x: 0, z: 0 }
  contactDir: Point = { x: 0, z: 1 }
  deflected = false
  // Keep the first contact until the stroke ends, even once the flecks
  // have faded. Glancing along a wall should not retrigger every frame.
  stoneContact?: StoneContact
  get stoneRebound() {
    const s = this.stoneContact
    if (!s || s.age >= 0.156) return 0
    return s.power * (0.21 + 0.79 * ease(s.age / 0.036)) * ease((0.156 - s.age) / 0.12)
  }
  get bladeRecovery() {
    return ['light', 'heavy', 'counter', 'draw'].includes(this.action) && this.age >= this.contact
  }
  get canFinish() {
    return this.ready || (this.bladeRecovery && this.age >= this.contact + 0.046)
  }
  get finisher() {
    if (!this.executing) return 0
    return ease(Math.min(this.age / 0.31, (this.end - this.age) / 0.41))
  }
  // Keep the wrists and the opponent's shoulders on the same two beats.
  get strain() {
    if (!this.executing) return 0
    const t = this.age - this.windup
    return jolt(t - braceAt[0]) + 0.74 * jolt(t - braceAt[1])
  }
  get impale() {
    if (!this.executing) return 0
    const t = this.age - this.windup,
      left = this.contact - this.age
    const grip = ease(Math.min((t + 0.105) / 0.12, (left + 0.11) / 0.16))
    // Relax the elbows after contact, press in twice, then shift weight
    // back without breaking the blade's contact until the pull-out.
    return grip * (1 - 0.108 * ease(t / 0.54) + 0.095 * this.strain - 0.155 * ease(1 - left / pullLead))
  }
  heavyHit = false
  reaction: Reaction = 'none'
  stepBack = false
  queuedDrink = 0
  lastMove: Point = { x: 0, z: 1 }
  recoil: Point = { x: 0, z: 0 }
  lightCount = 0
  heavyCount = 0
  chargeCount = 0
  guarding = 0
  // A tap completes the entire buckler sweep, regardless of how fast the
  // key is released. Keeping it down only holds a normal guard afterwards.
  guardHeld = false
  tappedGuard = false
  parryLeft = 0
  parryQueue = 0
  parryDelay = 0
  parryFlash = 0
  get parryPhase() {
    return this.parryLeft ? 1 - this.parryLeft / parryLength : 0
  }
  get parryActive() {
    return (
      this.parryLeft > 0 &&
      parryLength - this.parryLeft >= parryOpen &&
      parryLength - this.parryLeft <= parryClose
    )
  }
  resetParry() {
    this.parryLeft = this.parryQueue = this.parryDelay = this.parryFlash = 0
    this.guardHeld = this.tappedGuard = false
  }
  blocked = 0
  shieldBreaks = 0
  backstabs = 0
  sips = 0
  started = false
  actionName = ''
  get duration() {
    return this.end
  }
  get progress() {
    return this.end ? Math.min(1, this.age / this.end) : 0
  }
  get loaded() {
    return this.action === 'draw' ? 0 : Math.min(1, this.hold / 0.72)
  }
  get active() {
    return this.action !== 'idle'
  }
  get ready() {
    return !this.active && !this.stagger
  }
  get canEvade() {
    if (this.stagger > 0) return false
    if (!this.active || this.action === 'load' || this.holdSkill) return true
    if (this.action === 'drink' || this.action === 'thrust') return this.progress >= 0.91
    if (this.bladeRecovery) return this.age >= this.contact + (this.action === 'light' ? 0.072 : 0.143)
    return this.age >= this.contact + (this.end - this.contact) * 0.58
  }
  // Keep the active blade window in the same portion of the visual clip for
  // attacks of different lengths. Hold the tip high during a charged strike.
  get phase() {
    if (!this.active) return 0
    if (this.age < this.windup) return (0.27 * this.age) / this.windup
    if (this.age < this.contact)
      return 0.27 + (0.41 * (this.age - this.windup)) / (this.contact - this.windup)
    return 0.68 + (0.32 * (this.age - this.contact)) / (this.end - this.contact)
  }
  begin(action: Motion, windup: number, active: number, recovery: number, name: string) {
    this.clear()
    this.action = action
    this.actionName = name
    this.windup = windup
    this.contact = windup + active
    this.end = this.contact + recovery
    this.started = true
  }
  clear() {
    this.stoneContact = undefined
    this.age = this.windup = this.contact = this.end = this.hold = 0
    this.action = 'idle'
    this.acted = this.held = this.empowered = this.chase = this.skill = this.started = false
    this.roaring = this.strongArt = false
    this.holdSkill = this.committed = false
    this.beat = 0
    this.firstHit.clear()
    this.link = 0
    this.linkRequest = 'none'
    this.executing = undefined
    this.shoulder = undefined
    this.actionName = ''
  }
  enter() {
    this.resetParry()
    this.clear()
    this.contactFlash = this.stagger = this.impact = this.guarding = this.queuedDrink = 0
    this.heavyHit = this.stepBack = false
    this.lock = undefined
    this.reaction = 'none'
    this.recoil = { x: 0, z: 0 }
  }
  breakOff(g: Run) {
    this.clear()
    g.charge = g.throwing = g.swing = g.shotCD = g.reload = g.comboTime = 0
    g.chargeReady = false
    g.swingHit.clear()
  }
  face(g: Run, target: Point) {
    g.aim = g.facing = g.slashDir = toward(g.player, target)
  }
  select(g: Run, cycle = 0) {
    const valid = g.enemies.filter(
      (e) => e.hp > 0 && dist(g.player, e) < 17.5 && clearPath(g.room, g.player, e, 0.07, false),
    )
    if (!valid.length) {
      g.say('视野内没有敌人', 0.85)
      this.lock = undefined
      return
    }
    if (cycle && this.lock) {
      valid.sort(
        (a, b) =>
          Math.atan2(a.z - g.player.z, a.x - g.player.x) - Math.atan2(b.z - g.player.z, b.x - g.player.x),
      )
      this.lock = valid[(valid.indexOf(this.lock) + cycle + valid.length) % valid.length]
    } else {
      const score = (e: Enemy) => dist(g.player, e) - 1.6 * dot(g.facing, toward(g.player, e))
      this.lock = valid.sort((a, b) => score(a) - score(b))[0]
    }
    g.sound.fx('select')
  }
  tick(g: Run, dt: number) {
    if (this.stoneContact) this.stoneContact.age += dt
    this.stagger = Math.max(0, this.stagger - dt)
    this.contactFlash = Math.max(0, this.contactFlash - dt * 5.6)
    this.impact = Math.max(0, this.impact - dt * 3.8)
    this.parryDelay = Math.max(0, this.parryDelay - dt)
    this.parryLeft = Math.max(0, this.parryLeft - dt)
    this.parryFlash = Math.max(0, this.parryFlash - dt)
    this.guarding = Math.max(0, this.guarding - dt)
    if (g.counter <= 0) this.reaction = 'none'
    if (
      this.lock &&
      (this.lock.hp <= 0 || !g.enemies.includes(this.lock) || dist(this.lock, g.player) > 21)
    ) {
      const pick = g.target()
      this.lock =
        pick && dist(pick, g.player) < 10 && clearPath(g.room, g.player, pick, 0.08, false)
          ? pick
          : undefined
    }
    if (g.enemies.length === 0) this.lock = undefined
    if (this.stagger > 0 && Math.hypot(this.recoil.x, this.recoil.z) > 0)
      g.facing = dir(-this.recoil.x, -this.recoil.z)
  }
}
