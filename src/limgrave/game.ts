import { freeCounter } from './boss-tactics.ts'
import { gaolBounty } from './gaol.ts'
import {
  add,
  clearPath,
  dir,
  dist,
  dot,
  footprint,
  gateWidth,
  generate,
  inset,
  normal,
  move,
  random,
  place,
  walkable,
  turn,
  toward,
} from './routes.ts'
import type { Circle, Door, Point, Room } from './routes.ts'
import { barrier, treasure, stages, stageOf, stageLabel, combatChests, treasureRooms } from './frontier.ts'
import {
  Covenant,
  attributes,
  charms,
  ownsCharm,
  awardCharm,
  offerCharm,
  graces,
  isGrace,
  isShrine,
  seedRooms,
  sunHours,
  labels,
  victoryRank,
  victoryLength,
  findSites,
  gateKind,
  visibleSite,
  type Menu,
  type Attribute,
  type Charm,
  type Site,
  type Rite,
  type RiteKind,
  type Ribbon,
} from './covenant.ts'
import {
  blank,
  relicWeapon,
  forge,
  artOf,
  spin,
  symbols,
  upgrades,
  weapons,
  specOf,
  relics,
} from './arsenal.ts'
import { canRefresh, choiceWeapon, describeChoice, drawEquipment, type Choice } from './offerings.ts'
import { compatible, configurable, nativeAsh, type Ash } from './ashes.ts'
import type { Outcome, Profile, Upgrade, Weapon } from './arsenal.ts'
import { voice } from './timbre.ts'
import { details, newPouch, potency, skillCost, stones, upgradePlan } from './tempering.ts'
import { visitors } from './voice-cues.ts'
import type { GameAudio } from './sound.ts'
import { near, receive } from './tale.ts'
import { stockCaravan, trade, type ShopStock, type Good } from './merchant.ts'
import { bounty } from './districts.ts'
import { thrust } from './finisher.ts'
import { deathDuration, Stance, invulnerableRoll, parryOpen, parryClose } from './stance.ts'
import { WarArts } from './war-arts.ts'
import { Finesse } from './finesse.ts'
import { advancePlayer, travel } from './combat.ts'
import { enemiesTurn, startWave, type Tide, type Beam, type Ally } from './enemies.ts'
import type { Enemy } from './enemies.ts'
import type { Move } from './moves.ts'
import { behindBreath, struggle, type Clutch, type Firefall } from './dragon.ts'
import { summonAt } from './companion.ts'

export type { Point, Enemy }
export { dist }
export type Shot = Circle & {
  // The shooter can begin its next attack before this one lands.
  origin?: { foe: Enemy; move: Move | 'reflect'; cost: number; label: string }
  wave?: 'sacred' | 'stormBlade'
  v: Point
  power: number
  foe: boolean
  life: number
  age: number
  pierce: number
  hit: Set<Enemy>
  kind:
    | 'thorn'
    | 'storm'
    | 'round'
    | 'comet'
    | 'wheel'
    | 'moon'
    | 'spark'
    | 'hatchet'
    | 'knife'
    | 'bolt'
    | 'quarrel'
    | 'glint'
    | 'red'
  owner?: Weapon
  back?: boolean
  curve?: number
  distance?: number
  bodkin?: boolean
  wait?: number
  siege?: boolean
  first?: Set<Enemy>
  recalled?: boolean
  reflected?: boolean
  scattered?: boolean
}
export type Burst = Point & { color: number; count: number; size: number; ring: number; height?: number; direction?: Point }
export type Strike = { at: Point; from?: Point; life: number; color: number }
export type Drop = Point & { age: number; heart: boolean }
export type Loot = Point & { from: Point; age: number; item: Weapon; reward: boolean }
export type Chest = Point & {
  open: boolean
  age: number
  blessed: boolean
  cacheWeapon?: Weapon
  seal?: Charm
  stone?: { tier: number; amount: number }
  prize?: string
}
export type Chamber = Room & {
  unsealed?: boolean
  seen: boolean
  cleared: boolean
  chest?: Chest
  store?: ShopStock
  loot: Loot[]
  drops: Drop[]
  lit: boolean
  revive: boolean
  found: boolean
  sites: Site[]
  patrol?: Enemy[]
  patrolWave?: number
}
export type Controls = {
  move: Point
  cursor: Point | null
  direct?: boolean
  fire: boolean
  auto: boolean
  heavy: boolean
  heldHeavy: boolean
  lock: boolean
  cycle: number
  dodge: boolean
  use: boolean
  blast: boolean
  skillHeld?: boolean
  reload: boolean
  guard: boolean
  parry: boolean
  drink: boolean
  shard: boolean
}
export const inputs = (): Controls => ({
  move: { x: 0, z: 0 },
  cursor: null,
  fire: false,
  auto: false,
  heavy: false,
  heldHeavy: false,
  lock: false,
  cycle: 0,
  dodge: false,
  use: false,
  blast: false,
  reload: false,
  guard: false,
  parry: false,
  drink: false,
  shard: false,
})
export type Use =
  | 'seal'
  | 'activate'
  | 'challenge'
  | 'recover'
  | 'fog'
  | 'summon'
  | 'door'
  | 'seed'
  | 'tear'
  | 'talk'
  | 'smith'
  | 'shop'
  | 'ally'
  | 'portal'
  | 'forge'
  | 'chest'
  | 'weapon'
  | 'bless'
  | 'descend'
  | 'drink'
  | 'rune'
  | 'home'
export type Phase =
  | 'rest'
  | 'talk'
  | 'smith'
  | 'shop'
  | 'ally'
  | 'play'
  | 'pickup'
  | 'spin'
  | 'choose'
  | 'forge'
  | 'passage'
  | 'lost'
  | 'won'
export const passageDuration = 3.32
export const npcPos = { x: 0, z: -1.12 }
export const crankPos = { x: 3.2, z: 3.62 }
export { rollLength } from './stance.ts'
export const reelStops = [0.88, 1.33, 1.78]
export const slotDuration = reelStops[2] + 0.27
// Every drum coasts into the actual chosen symbol, including on slow devices.
// The last segment has constant deceleration and reaches zero speed at the stop.
export function drumPosition(index: number, time: number, outcome: Outcome) {
  const end = reelStops[index]
  const brake = 0.35 + index * 0.095
  const target = (symbols.indexOf(outcome.reels[index]) - index + symbols.length) % symbols.length
  const distance = (3 + index * 2) * symbols.length + target
  const total = end - brake / 2
  const left = Math.max(0, end - time)
  return distance * (left > brake ? time / total : 1 - left ** 2 / (2 * brake * total))
}
export const costOf = (p: Profile, k: Upgrade) => upgrades[k].cost[p[k]]

export class Run {
  readonly path = new Covenant()
  rite?: Rite
  ribbon?: Ribbon
  menu: Menu = 'root'
  effect?: { name: string; detail: string; icon: string }
  inspectGood?: Good
  bound = 0
  private crossing?: Door
  private intention = 0
  get slots() {
    return this.rooms[place.bridge].cleared ? 2 : 1
  }
  get maxStamina() {
    return 100 + (this.path.charms.includes('amber') ? 12 : 0) + (this.path.charms.includes('tree') ? 6 : 0)
  }
  get maxFocus() {
    return 100 + this.path.mind * 12 + this.path.bonus * 15 + (this.path.charms.includes('cerulean') ? 24 : 0)
  }
  get equip() {
    return this.path.pack(this)
  }
  get shrine() {
    return isShrine(this.room)
  }
  get gate() {
    return this.room.doors.find((d) => gateKind(this, d) && dist(d, this.player) < 2.36)
  }
  get site() {
    return this.room.sites.find(
      (s) =>
        dist(this.player, s) < s.reach &&
        visibleSite(this, s) &&
        !(s.kind === 'sign' && this.path.sign),
    )
  }
  get canAdvance() {
    return this.victorious && this.rooms[place.lens].cleared && !this.inVictory
  }
  get inVictory() {
    return this.ribbon?.kind === 'boss'
  }
  announce(kind: Ribbon['kind'], title: string, detail = '', mark = '', span = 2.76, origin?: Point) {
    this.ribbon = { kind, title, detail, mark, age: 0, span, tier: victoryRank(this.floor), origin }
  }
  private begin(kind: RiteKind, span: number, at: Point = this.player, to = -1) {
    this.phase = 'play'
    this.menu = 'root'
    this.effect = undefined
    this.rite = { kind, age: 0, span, at: { x: at.x, z: at.z }, to, done: false }
    this.messageTime = this.warningTime = this.walkWeight = 0
    this.walking = this.blocking = false
    this.resetAction()
    this.duel.enter()
    this.finesse.clearKeys()
    if (dist(at, this.player) > 0.01) this.duel.face(this, at)
    if ((kind === 'sit' || kind === 'discover') && this.shrine)
      this.rite.side = this.player.x < at.x - 0.18 ? -1 : 1
    this.finesse.closeUp = this.finesse.study = this.finesse.orbit = this.finesse.still = false
    this.safe = Math.max(this.safe, 0.21)
    if (kind !== 'rise') this.ribbon = undefined
    if (kind === 'sit' || kind === 'discover' || kind === 'stand') this.sound.fx('sheathe')
    if (kind === 'warp' || kind === 'return' || kind === 'summon' || kind === 'restore') this.sound.fx('bell')
    if (kind === 'fog') this.sound.fx('windup')
  }
  private resetPatrols() {
    for (const r of this.rooms) {
      r.patrol = undefined
      r.patrolWave = undefined
      r.revive = r.cleared && r.role === 'arena' && r.encounter !== 'none'
    }
    this.enemies = []
    this.path.sign = false
  }
  private setCheckpoint() {
    this.room.lit = true
    this.checkpoint = this.floor
  }
  private ritualStep(dt: number) {
    const a = this.rite!
    this.time += dt
    this.age += dt
    a.age = Math.min(a.span, a.age + dt)
    this.shake = Math.max(0, this.shake - dt * 0.72)
    this.lightning = this.lightning.filter((b) => (b.life -= dt) > 0)
    const t = a.age / a.span
    if ((a.kind === 'door' || a.kind === 'fog' || a.kind === 'seal') && t < 0.48) {
      const n = toward(this.player, a.at)
      const d = dist(this.player, a.at)
      const offset = Math.max(0, d - (a.kind === 'fog' ? 0.68 : 1.53))
      const step = Math.min(offset, dt * 3.51)
      if (step > 0) {
        move(this.room, this.player, n, step)
        this.gait += step * 2.51
        this.walkWeight = 0.39
      } else this.walkWeight = 0
      this.duel.face(this, a.at)
    } else if (a.kind === 'summon' && t < 0.45) {
      // Kneel on the near side of the sign. The summoned warrior materialises
      // in the same space whichever side the player approaches from.
      const spot = { x: a.at.x - 0.38, z: a.at.z + 1.21 }
      const step = Math.min(dt * 3.84, dist(this.player, spot))
      if (step > 0) {
        move(this.room, this.player, toward(this.player, spot), step)
        this.gait += step * 2.51
      }
      this.walkWeight = step > 0 ? 0.44 : 0
      this.duel.face(this, a.at)
    } else if (a.side && t < 0.62) {
      // Arc around the flame on the actual collision mesh, facing it, so
      // neither a large head nor a drawn sword covers the first spark.
      const p = this.player,
        dx = p.x - a.at.x,
        dz = p.z - a.at.z
      const r = Math.max(0.09, Math.hypot(dx, dz))
      const origin = Math.atan2(dz, dx)
      const goal = a.side > 0 ? 0.182 : Math.PI - 0.182
      const angle = Math.atan2(Math.sin(goal - origin), Math.cos(goal - origin))
      const step = Math.max(-dt * 4.45, Math.min(dt * 4.45, angle))
      const d = r + Math.max(-dt * 3.92, Math.min(dt * 3.92, 1.61 - r))
      const q = { x: a.at.x + Math.cos(origin + step) * d, z: a.at.z + Math.sin(origin + step) * d }
      const len = dist(p, q)
      if (len > 0.001) move(this.room, p, toward(p, q), len)
      this.gait += len * 2.51
      this.walkWeight = Math.min(0.76, (len / dt) * 0.13)
      this.duel.face(this, a.at)
    } else this.walkWeight = 0
    if (!a.done && t >= 0.48) {
      a.done = true
      switch (a.kind) {
        case 'discover':
          this.setCheckpoint()
          this.burst(a.at, 0xffdaa1, 52, 0.116, 3.3)
          this.sound.fx('grace')
          this.announce('grace', 'LOST GRACE DISCOVERED', this.room.name + '　·　赐福已点亮', '', 3.08, a.at)
          break
        case 'sit':
          this.setCheckpoint()
          this.resetPatrols()
          this.refillAll()
          this.burst(a.at, 0xffd177, 24, 0.097, 1.7)
          this.sound.fx('ready')
          break
        case 'warp':
        case 'return':
          this.resetPatrols()
          this.refillAll()
          this.travelTo(a.to, -1, true)
          this.setCheckpoint()
          this.burst(this.player, 0xffe19b, 38, 0.119, 2.8)
          this.announce('area', this.room.name, '赐福传送', '', 2.56)
          break
        case 'fog':
          this.travelTo(a.to, this.floor, true)
          this.burst(this.player, 0xffda8a, 23, 0.132, 1.6)
          break
        case 'seal':
          if (!this.rooms[a.to].unsealed && this.path.keys > 0) {
            this.path.keys--
            this.rooms[a.to].unsealed = true
            this.sound.fx('keyItem')
            this.burst(a.at, 0xb4e4ff, 42, 0.115, 2.45)
          }
          break
        case 'door':
          this.path.entryOpen = true
          this.sound.fx('door')
          this.shake = 0.17
          this.burst(a.at, 0xc3a372, 42, 0.2, 3)
          break
        case 'summon':
          this.path.sign = true
          this.burst(a.at, 0xffdd79, 38, 0.14, 2.4)
          this.sound.fx('keyItem')
          this.announce('ally', '战士涅斐丽', '协助者会吸引攻击　·　首领生命与架势提高', '', 2.58, a.at)
          break
        case 'gather': {
          const seed = seedRooms.includes(this.floor)
          this.room.found = true
          if (seed) this.path.seeds++
          else this.path.tears++
          this.sound.fx('keyItem')
          this.burst(a.at, 0xffcd75, 17, 0.14, 1.42)
          this.announce(
            'item',
            seed ? '黄金种子' : '圣杯露滴',
            seed ? '在赐福增加圣杯瓶的使用次数' : '在赐福提升圣杯瓶的回复量',
            seed ? 'seed' : 'tear',
          )
          break
        }
        case 'restore':
          if (this.towerLit) break
          this.towerLit = true
          this.profile.runes++
          this.path.arcs++
          this.earn(3)
          this.burst(a.at, 0xffce50, 78, 0.21, 5)
          this.bolt(a.at, undefined, 0xffeaa3)
          this.sound.fx('keyItem')
          this.announce(
            'rune',
            'GREAT RUNE RESTORED',
            '葛瑞克的大卢恩　·　于赐福装备后使用卢恩弯弧',
            'rune',
            3.84,
            a.at,
          )
          break
        case 'rise':
          this.burst(this.player, 0xffe7a8, 31, 0.11, 2)
          this.sound.fx('ready')
          break
      }
      this.saveRun()
    }
    if (t >= 1) {
      this.rite = undefined
      this.walkWeight = 0
      if (a.kind === 'sit') this.phase = 'rest'
      if (a.kind === 'stand') this.safe = 0.43
      if (a.kind === 'door') this.travelTo(a.to)
      if (a.kind === 'seal' && this.rooms[a.to].unsealed) {
        this.travelTo(a.to)
        this.say('封印解除　·　余下石剑钥匙 × ' + this.path.keys, 2.08)
      }
      this.finesse.clearKeys()
    }
  }
  private takeRunes() {
    const at = this.grave
    if (!at) return
    this.coins += at.coins
    this.grave = undefined
    this.sound.fx('clear')
    this.burst(at, 0xffdb83, 26, 0.135, 2)
    this.announce('recover', 'RUNES RETRIEVED', '取回失落的卢恩　＋' + at.coins, '', 2.19, at)
    this.saveRun()
  }
  private victoryStep(dt: number, c: Controls) {
    const a = this.ribbon!
    const old = a.age
    // The last thrust must release before the audio downbeat and title.
    if (this.duel.executing) return
    a.age = Math.min(a.span + 0.76, a.age + dt)
    if (old < 0.43 && a.age >= 0.43) {
      this.sound.fx('victory')
      this.burst(a.origin ?? this.room.focus, 0xffda8c, 52 + a.tier * 14, 0.124, 3.7)
      this.shake = Math.max(this.shake, 0.08 + a.tier * 0.02)
    }
    if (c.use && a.age >= 1.72) {
      this.sound.fx('select')
      this.ribbon = undefined
      this.finesse.clearKeys()
      this.say(
        this.canDescend ? '北侧阶梯已开启　·　可继续前行或折返探索' : '北门通往神授塔　·　可回圆桌兑换接肢的追忆',
        3.28,
      )
      this.saveRun()
    }
  }
  private victory(materials: string, reopen = false) {
    const rank = victoryRank(this.floor)
    if (!reopen) this.path.arcs++
    let perk = materials
    let mark = 'rune'
    switch (this.floor) {
      case place.moor:
        if (!reopen) {
          this.charm = true
          if (this.path.charms.length < this.slots && !this.path.charms.includes('tree'))
            this.path.charms.push('tree')
        }
        perk = '黄金树的恩惠'
        mark = 'tree'
        break
      case place.camp:
        perk = '曲剑护符'
        mark = 'curved'
        break
      case place.bridge:
        perk = '护符皮袋　·　装备栏 ＋1'
        mark = 'bag'
        break
      case place.depths:
        perk = '短剑护符'
        mark = 'dagger'
        break
      case place.lens:
        if (!reopen) {
          this.path.memories++
          this.path.exchanged = false
        }
        perk = '葛瑞克的大卢恩　·　尚未修复'
        mark = 'faded'
        break
    }
    this.announce(
      'boss',
      labels[rank],
      perk,
      mark,
      victoryLength(this.floor),
      this.killsFade.at(-1)?.who ?? this.room.focus,
    )
    if (reopen) this.ribbon!.age = this.ribbon!.span + 0.76
  }
  finishInterruptedVictory(pending = false) {
    // clear() already committed all loot. Reload only the pending receipt.
    if (pending && this.room.role === 'boss' && this.room.cleared) this.victory('', true)
  }
  sound: Pick<GameAudio, 'fx'> & Partial<Pick<GameAudio, 'line' | 'fiddleTime'>>
  readonly finesse = new Finesse()
  readonly duel = new Stance()
  readonly arts = new WarArts()
  collapse = 0
  lastBlow = ''
  foeTempo = 0
  killsFade: { who: Enemy; time: number }[] = []
  ashPatches: (Point & { r: number; life: number; hitAlly?: boolean })[] = []
  clutch?: Clutch
  firefalls: Firefall[] = []
  strikeHistory: string[] = []
  profile: Profile
  save: () => void
  seed: number
  rng: () => number
  rooms!: Chamber[]
  floor = 0
  previous = -1
  phase: Phase = 'play'
  wave = 0
  kills = 0
  coins = 0
  time = 0
  // The world keeps breathing while seated. Never include this offset in
  // combat deadlines, journey time or checkpoint data.
  campTime = 0
  get sceneTime() {
    return this.time + this.campTime
  }
  elapsed = 0
  age = 0
  ashEarned = 0
  victorious = false
  heritage = false
  bringBack(previous: Run) {
    if (!previous.canAdvance) return
    this.gear = [{ ...previous.weapon, traits: [...previous.weapon.traits] }]
    this.pouch = { regular: [...previous.pouch.regular], somber: [...previous.pouch.somber] }
    this.coins = previous.coins
    this.heritage = true
    this.path.inherit(previous.path, previous.towerLit)
    if (this.weapon.ash) this.path.ashes.push(this.weapon.ash)
    this.melina = previous.melina
    this.allotment = previous.allotment
    this.refillAll()
  }
  // The deepest landing is only committed by endPassage. Exploratory
  // doors, deaths and warps never advance progression.
  reached = 1
  passageAge = 0
  skipPending = false
  pouch = newPouch()
  get layer() {
    return stageOf(this.floor)
  }
  get landing() {
    return stages[this.layer]
  }
  get canDescend() {
    return this.room.role === 'boss' && !!this.landing && this.room.cleared && !this.inVictory
  }
  awardAt: Point = { x: 0, z: 0 }
  recentAward = 0
  awardAge = 0
  clearAge = 0
  clearTitle = ''
  player = { x: 0, z: 3.1, r: 0.38 }
  aim = { x: 1, z: 0 }
  facing = { x: 0, z: 1 }
  lookTime = 0
  gait = 0
  walkWeight = 0
  walking = false
  hp = 7
  speed = 6.35
  gear: [Weapon] = [forge('blade', false)]
  stamina = 100
  focus = 100
  blockAge = 0
  blocking = false
  broken = 0
  counter = 0
  fatigue = 0
  drinkCD = 0
  flasks = 3
  manaFlasks = 1
  allotment = 3
  manaSelected = false
  deaths = 0
  checkpoint = 0
  // Confirming the receipt unlocks the exit. Taking it is always a separate action.
  get exitSite(): Point | undefined {
    if (this.canDescend) return { x: 0, z: 2.55 - this.room.h }
    if (this.floor === place.lens && this.canAdvance) return { x: -5.62, z: -3.86 }
  }
  get exitName() {
    return this.canDescend ? '前往 1-' + (this.layer + 1) + '　' + this.landing.zone : '查看远征战绩'
  }
  grave?: Point & { floor: number; coins: number }
  placeRunes(floor: number, coins: number, p: Point) {
    this.grave = undefined
    if (!(coins > 0)) return
    const r = this.rooms[floor]
    const valid = (spot: Point) => walkable(r, spot, this.player.r)
    // A grab, a knockback or a newly solid fixture in an old save can
    // put the last contact inside scenery. Keep the closest free spot.
    let spot = p
    if (!valid(p)) {
      const x = Math.max(-r.w,Math.min(r.w,p.x)), z = Math.max(-r.h,Math.min(r.h,p.z))
      let best = Infinity
      for(let i=-r.w+.5; i<r.w; i+=.32)
        for(let j=-r.h+.5; j<r.h; j+=.32){
          const d = (x-i)**2+(z-j)**2
          if(d<best && valid({x:i,z:j})){
            best=d
            spot={x:i,z:j}
          }
        }
    }
    this.grave = {floor,coins,x:spot.x,z:spot.z}
  }
  ally?: Ally
  recruited = false
  redHood = false
  sorcery = false
  melina = false
  towerLit = false
  graft = 0
  graftFrom = { x: 0, z: 0 }
  shortcut = false
  nail = false
  nails = 0
  charm = false
  tides: Tide[] = []
  beam?: Beam
  helpCD = 0
  lastHurt = -10
  perfect = 0
  executions = 0
  saveRun: () => void = () => {}
  gaolActive = false
  enterGaol(resuming = false) {
    if (this.room.special !== 'gaol' || this.room.cleared || this.hot || this.hp <= 0) return
    if (!resuming && (this.phase !== 'play' || this.prompt !== 'challenge')) return
    // A trial starts only at its ring. A mid-fight reload instead restarts
    // it from the entrance with the saved health, items and flask counts.
    this.resetAction()
    this.finesse.clearKeys()
    this.finesse.closeUp = this.finesse.study = this.finesse.orbit = this.finesse.still = false
    this.duel.enter()
    this.shots = []
    this.ally = undefined
    this.path.sign = false
    this.gaolActive = true
    this.safe = 0.81
    this.messageTime = 0
    startWave(this)
    if (!resuming) this.saveRun()
  }
  get hot() {
    if (this.room.special === 'gaol') return this.gaolActive
    return (!this.room.cleared || this.room.revive) && this.room.encounter !== 'none'
  }
  get campfire() {
    return this.room.blocks.find((b) => b.kind === 'font')!
  }
  get focusCost() {
    return skillCost(this, this.weapon)
  }
  get flaskCount() {
    return this.manaSelected ? this.manaFlasks : this.flasks
  }
  get miniboss() {
    return this.room.encounter === 'warden'
  }
  get title() {
    return this.miniboss ? '「恶兆妖鬼」玛尔基特' : '「接肢」葛瑞克'
  }
  get canCharge() {
    return (
      this.hot &&
      this.bound <= 0 &&
      !this.enraged &&
      this.nails > 0 &&
      this.miniboss &&
      (this.boss?.hp ?? 0) > 0
    )
  }
  shotCD = 0
  reload = 0
  roll = 0
  rollDir: Point = { x: 0, z: 1 }
  dodgeCD = 0
  blastCD = 0
  safe = 0
  kick = 0
  shake = 0
  stop = 0
  heat = 0
  charge = 0
  chargeReady = false
  swing = 0
  slashDir: Point = { x: 1, z: 0 }
  combo = 0
  comboTime = 0
  throwing = 0
  castDir: Point = { x: 1, z: 0 }
  swingHit = new Set<Enemy>()
  enemies: Enemy[] = []
  shots: Shot[] = []
  bursts: Burst[] = []
  lightning: Strike[] = []
  choices: Choice[] = []
  rerollCost = 6
  selected?: Loot
  outcome?: Outcome
  spinTime = 0
  message = ''
  messageTime = 0
  warning = ''
  warningTime = 0
  nextWave = 0
  shield = false
  enraged = false
  bossStun = 0
  entered = false

  constructor(
    audio: Pick<GameAudio, 'fx'> & Partial<Pick<GameAudio, 'line' | 'fiddleTime'>>,
    profile = blank(),
    save = () => {},
    seed = Math.floor(Math.random() * 4294967296),
  ) {
    this.sound = audio
    this.profile = profile
    this.save = save
    this.seed = seed
    this.rng = random(seed ^ 0x513fdd)
    this.restoreLayout(false)
    this.hp = this.max
    this.player.z = 4.08
  }
  classicLayout = false
  regional = true
  specialLayout = true
  restoreLayout(classic: boolean, regional = !classic, specialLayout = regional && !classic) {
    this.classicLayout = classic
    this.regional = regional
    this.specialLayout = specialLayout
    this.rooms = generate(this.seed, classic, regional, specialLayout).map((r) => ({
      ...r,
      seen: r.role === 'hall',
      cleared: r.encounter === 'none' && r.special !== 'gaol',
      loot: [],
      drops: [],
      lit: r.role === 'hall',
      revive: false,
      found: false,
      sites: [],
    }))
    for (const r of this.rooms) {
      r.sites = findSites(r)
      for (const site of r.sites)
        if (site.kind === 'seed') footprint(r, site.x, site.z, 0.34)
    }
  }
  get room() {
    return this.rooms[this.floor]
  }
  get blocks() {
    return this.room.blocks
  }
  get drops() {
    return this.room.drops
  }
  get weapon() {
    return this.gear[0]
  }
  get spec() {
    return specOf(this.weapon)
  }
  get inFlight() {
    return (
      this.weapon.kind === 'disc' && this.shots.some((s) => s.kind === 'wheel' && s.owner === this.weapon)
    )
  }
  get clip() {
    return this.spec.clip
  }
  get reloadDuration() {
    return this.spec.reload
  }
  get max() {
    return 7 + this.path.vigor + this.path.bonus * 2 + this.profile.health + Number(this.path.charms.includes('tree'))
  }
  get haste() {
    return 1 + Number(this.weapon.traits.includes('breeze')) * 0.25
  }
  get damage() {
    return (this.arts.oath > 0 ? 1.22 : 1) * potency(this, this.weapon)
  }
  get dodgeTime() {
    return this.equip.delay + 0.5 + 0.19 * (1 - this.profile.stride * 0.18)
  }
  get boss() {
    return this.enemies.find((e) => e.kind === 'king' && e.hp > 0)
  }
  get locked() {
    return this.hot && !this.room.cleared && this.room.encounter !== 'barrage' && this.floor !== place.woods
  }
  gateBlock(d: Door) {
    if (this.locked) return '战斗中'
    const gate = barrier(this, d.to)
    if (gate) return gate
    if (this.floor === place.lens && d.to === place.tower && !this.victorious) return '击败葛瑞克后开启'
    return ''
  }
  get waves() {
    return this.room.encounter === 'camp' || this.room.encounter === 'ambush' ? 2 : 1
  }
  get nearestLoot() {
    let nearest: Loot | undefined,
      best = 1.78
    for (const o of this.room.loot)
      if (o.age >= 0.6 && dist(this.player, o) < best) {
        nearest = o
        best = dist(this.player, o)
      }
    return nearest
  }
  get prompt(): Use | undefined {
    const r = this.room,
      p = this.player
    if (this.rite || this.inVictory || this.hp <= 0 || this.duel.executing || this.shield) return
    if (this.grave && this.grave.floor === r.id && dist(p, this.grave) < 1.76 &&
      (!this.hot || this.duel.ready) && clearPath(r,p,this.grave,.05)) return 'recover'
    if (this.locked) return
    if (r.special === 'gaol' && !r.cleared && dist(p, r.focus) < 2.51) return 'challenge'
    const door = this.gate
    const site = this.site
    if (door && !this.gateBlock(door) && (!site || dist(p, door) < dist(p, site))) return gateKind(this, door)
    if (this.hot) return
    const exit = this.exitSite
    if (exit && dist(p, exit) < 1.87 && (!this.nearestLoot || dist(p, exit) < dist(p, this.nearestLoot)))
      return this.canDescend ? 'descend' : 'home'
    if (site) {
      const box = r.chest,
        other = this.nearestLoot
      const nearby = Math.min(
        box && !box.blessed ? dist(box, p) : Infinity,
        other ? dist(other, p) : Infinity,
      )
      if (dist(p, site) < nearby) return site.kind === 'sign' ? 'summon' : site.kind
    }
    const person = near(this)
    if (person && (r.role !== 'shrine' || dist(p, person) < dist(p, this.campfire)))
      return person.role === 'ally' && this.recruited ? 'talk' : person.role
    if (this.nearestLoot && r.role === 'hall') return 'weapon'
    if (r.role === 'hall' && dist(p, r.blocks[0]) < 4.32) return 'forge'
    if (r.id === place.tower && dist(p, this.campfire) < 2.8) return this.towerLit ? 'home' : 'rune'
    if (this.shrine && dist(p, this.campfire) < 2.53) return r.lit ? 'drink' : 'activate'
    if (r.id === place.court && !this.shortcut && dist(p, crankPos) < 2.08) return 'portal'
    if (this.nearestLoot) return 'weapon'
    const box = r.chest
    if (box && dist(p, box) < 2) {
      if (!box.open && box.age > 0.25) return 'chest'
      if (box.open && !box.blessed && box.age > 0.68) return 'bless'
    }
  }
  say(text: string, time = 2) {
    this.message = text
    this.messageTime = time
  }
  warn(text: string, time = 1.5) {
    this.warning = text
    this.warningTime = time
  }
  burst(p: Point, color: number, count = 9, size = 0.09, ring = 0) {
    this.bursts.push({ x: p.x, z: p.z, color, count, size, ring })
  }
  bolt(at: Point, from?: Point, color = 0x9ceaff) {
    this.lightning.push({
      at: { x: at.x, z: at.z },
      from: from && { x: from.x, z: from.z },
      life: 0.24,
      color,
    })
    this.burst(at, color, 12, 0.12, 1.28)
  }
  drop(p: Point, heart = false) {
    const a = this.rng() * Math.PI * 2
    const q = add(p, { x: Math.cos(a), z: Math.sin(a) }, this.rng() * 0.72)
    this.drops.push({ x: q.x, z: q.z, age: 0, heart })
  }
  earn(n: number) {
    const at = this.killsFade.at(-1)?.who ?? this.player
    this.awardAt = { x: at.x, z: at.z }
    this.recentAward = n
    this.awardAge = 2.65
    this.ashEarned += n
    this.profile.ash += n
    this.save()
  }
  drain(n: number) {
    this.stamina = Math.max(0, this.stamina - n)
    this.fatigue = 0.45
  }
  // A timed guard, a held shield, a dodge and taking a hit are distinct.
  // Source is the attack origin, so turning one's back really opens the guard.
  hurt(
    source?: Point,
    culprit?: Enemy,
    unblockable = false,
    damage = 1,
    guardCost = 24,
    parryable = true,
    label?: string,
  ) {
    const d = this.duel
    if (
      this.hp <= 0 ||
      this.shield ||
      !this.hot ||
      this.safe > 0 ||
      this.rite ||
      this.clutch?.victim === 'hero'
    )
      return
    parryable &&= this.floor !== place.lens && !!culprit
    if (invulnerableRoll(this.roll)) {
      this.finesse.dodge(this)
      return
    }
    const front =
      !source || dist(source, this.player) < 0.18 || dot(toward(this.player, source), this.aim) > 0.015
    let broken = false
    if (
      !unblockable &&
      this.blocking &&
      front &&
      this.broken <= 0 &&
      (!d.tappedGuard || (d.parryActive && parryable))
    ) {
      if (!d.tappedGuard) d.guardHeld = true
      if (
        parryable &&
        this.blockAge >= parryOpen &&
        this.blockAge <= parryClose &&
        (d.parryActive || this.stamina >= 6)
      ) {
        this.counter = 0
        this.safe = 0.33
        d.parryLeft = d.parryQueue = 0
        d.parryFlash = 0.36
        d.parryDelay = 0.145
        this.blocking = false
        this.blockAge = 0
        d.reaction = 'parry'
        d.impact = 1
        this.perfect++
        this.finesse.dodgePerfect = false
        this.finesse.message(this, '弹反')
        this.finesse.slow = 0.128
        this.sound.fx('parry')
        const spot = add(this.player, this.aim, 0.79)
        this.burst(spot, 0xffdf83, 28, 0.106, 1.96)
        this.burst(spot, 0xfffae1, 11, 0.065, 0.78)
        d.contactAt = spot
        d.contactDir = { ...this.aim }
        d.contactPower = 1.52
        d.contactFlash = 1
        d.deflected = false
        this.shake = Math.max(this.shake, 0.147)
        this.stop = 0.121
        if (culprit && culprit.hp > 0 && !this.shield) {
          culprit.dash = culprit.wind = culprit.swing = 0
          culprit.follow = undefined
          culprit.rest = 1.24
          culprit.land = 0.41
          culprit.guard = false
          if (this.isMounted(culprit)) {
            this.hit(culprit, 0, undefined, culprit.balance)
            this.finesse.message(this, '弹反 · 趁机追击')
            return
          }
          const boss = culprit.kind === 'king' || culprit.captain || culprit.kind === 'sentry'
          if (boss) culprit.parries = (culprit.parries || 0) + 1
          // Margit's first deflection leaves his existing stance damage intact.
          // A melee punish can still break it before the next staff swing.
          if (culprit.kind === 'king' && this.miniboss && culprit.parries === 1) {
            culprit.follow = 'staff'
            this.finesse.message(this, '弹反 · 再弹一次杖击')
            return
          }
          this.hit(
            culprit,
            0,
            undefined,
            boss && culprit.parries === 1 ? culprit.balance * 0.58 : culprit.balance + 2,
          )
          if (culprit.stun > 0) {
            culprit.stun = Math.max(culprit.stun, boss ? 2.62 : 2.24)
            this.finesse.message(this, '弹反 · 破势')
          } else if (boss && !this.shield) this.finesse.message(this, '弹反 · 再接一击破势')
        }
        return
      }
      d.parryLeft = 0
      guardCost = Math.round(
        ((guardCost * (100 - details(this.weapon).guard)) / 58) *
          (this.path.charms.includes('greatshield') ? 0.8 : 1),
      )
      if (this.stamina >= guardCost) {
        this.drain(guardCost)
        this.safe = 0.15
        d.reaction = 'guard'
        d.impact = 0.82
        d.guarding = 0.16
        this.counter = 1.02
        this.finesse.dodgePerfect = false
        this.duel.blocked++
        this.burst(add(this.player, this.aim, 0.7), 0xeec493, 9, 0.086, 1)
        this.sound.fx('guard')
        this.stop = 0.036
        this.shake = Math.max(this.shake, 0.059)
        return
      }
      broken = true
      this.broken = 0.96
      d.shieldBreaks++
      this.drain(this.maxStamina)
      this.sound.fx('break')
      this.warn('精力耗尽 · 架势崩溃', 1.06)
    }
    damage = this.arts.protect(this, damage)
    if (!damage) {
      this.safe = 0.51
      return
    }
    const braced = d.skill && !d.link && this.weapon.relic === 'claymore' && !this.weapon.ash &&
      d.age >= 0.06 && d.age <= d.contact && !broken && !unblockable && damage < 3
    this.hp = Math.max(0, this.hp - damage)
    this.lastBlow = label || culprit?.label || (this.beam ? '龙焰横扫' : unblockable ? '撼地' : '穿刺')
    this.finesse.hurt()
    this.finesse.clearKeys(true)
    this.lastHurt = this.time
    this.counter = this.roll = this.blockAge = 0
    this.blocking = false
    if (!braced || this.hp <= 0) d.breakOff(this)
    d.queuedDrink = 0
    d.impact = 1
    d.parryLeft = d.parryQueue = 0
    d.stagger = braced ? 0 : broken ? 0.84 : damage >= 2 ? 0.365 : 0.235
    d.heavyHit = damage >= 2
    d.recoil = source ? toward(source, this.player) : dir(-this.facing.x, -this.facing.z)
    this.safe = damage >= 2 ? 0.69 : 0.51
    this.shake = damage >= 2 ? 0.197 : 0.108
    this.stop = damage >= 2 ? 0.066 : 0.035
    this.burst(this.player, 0x9f3a30, 11, 0.079)
    this.sound.fx('hurt')
    if (this.hp <= 0) this.die()
  }
  private die() {
    this.deaths++
    this.placeRunes(this.floor, this.coins, this.player)
    this.coins = 0
    this.ribbon = undefined
    this.path.active = false
    this.path.sign = false
    this.clutch = undefined
    this.firefalls = []
    this.collapse = deathDuration
    this.shake = this.stop = this.walkWeight = 0
    this.duel.lock = undefined
    this.warningTime = this.messageTime = 0
    this.sound.fx('death')
    this.saveRun()
  }
  // Crossing the threshold starts a cut, never a health gate. During a
  // critical, wait until the blade is out before moving the actors.
  private enterSecondPhase(e: Enemy) {
    e.pendingPhase = false
    if (this.enraged || e.hp <= 0) return
    this.enraged = e.rage = true
    this.sound.line?.(this.miniboss ? 'omen_hammer' : 'lord_graft')
    this.bound = this.bossStun = 0
    e.wind = e.dash = e.swing = e.land = e.stun = 0
    e.follow = undefined
    e.phaseTurn = e.routine = e.turn = 0
    this.tides = []
    this.shots = []
    this.ashPatches = []
    this.beam = undefined
    this.duel.lock = e
    this.safe = Math.max(this.safe, 0.75)
    if (this.miniboss) {
      this.warn('金色战锤 · 留意跃击落点', 1.65)
      e.rest = 0.79
    } else {
      this.shield = true
      this.graft = 0
      this.graftFrom = { x: e.x, z: e.z }
      this.warn('接肢 · 龙首苏醒', 2.72)
    }
    this.sound.fx('bell')
  }
  hit(
    e: Enemy,
    power: number,
    w?: Weapon,
    poise = 0,
    incoming?: Point,
    pierces = false,
    emphasis: 'blood' | 'gold' | 'plain' | 'critical' = 'plain',
    source: 'hero' | 'ally' = 'hero',
  ) {
    if (e.hp <= 0 || this.hp <= 0) return false
    if (e.attack === 'burrow' && e.wind > 0 && e.wind / e.windTime < 0.66 && e.wind / e.windTime > 0.057)
      return false
    if (e === this.duel.executing && w) return false
    if (e.kind === 'king' && this.shield) {
      this.burst(e, 0xffcd5e, 4)
      return false
    }
    const front = dot(e.face, incoming ?? toward(e, this.player)) > 0.12
    const strong = poise >= 17 || (!incoming && this.duel.action === 'thrust')
    const shieldCharge = (incoming || e.captain) && e.attack === 'shieldRush' && (e.wind > 0 || e.swing > 0)
    const blocked = !(pierces && !incoming) && (e.guard || shieldCharge) && e.kind === 'knight' && e.stun <= 0 && front
    if (blocked) {
      if (e.captain && !e.rage && w && !incoming) {
        if (strong) {
          e.ward = Math.max(0, (e.ward ?? 2) - (this.duel.loaded >= 0.92 ? 2 : 1))
          poise = e.ward === 0 ? e.balance + 1 : Math.max(poise, e.balance * 0.56)
          this.warn(e.ward === 0 ? '破盾 · 可处决' : '盾已裂开 · 再接重击', 0.86)
        } else e.braceHit = true
      }
      if (incoming) {
        power *= pierces ? 0.72 : 0.115
        poise = pierces ? Math.max(12, poise * 1.38) : Math.max(0.37, poise * 0.358)
      } else {
        power *= strong ? 0.7 : 0.16
        poise = Math.max(poise, strong ? 26 : 4)
      }
      if (source === 'hero' && this.path.charms.includes('hammerSeal')) poise *= 1.4
      e.parried = 0.2
      this.burst(add(e, e.face, 0.48), 0xfadc94, 7, 0.073, 0.52)
      this.sound.fx('guard')
    }
    // A blocked pellet should not be better at breaking posture than a
    // clean hit. A crossbow's piercing art and charged heavy bolts still work.
    const before = e.hp
    if (power > 0 && source === 'hero') this.finesse.hit()
    if (e.kind === 'king' && this.ally && power > 0) {
      const a = this.ally
      if (source === 'ally') a.attention = Math.min(12, a.attention + power * 1.28)
      else a.pressure = Math.min(14, a.pressure + Math.min(8, power * 0.21))
    }
    if (this.arts.oath > 0 && w) poise = (poise || (w.kind === 'blade' ? 9 : 1.3)) * 1.28
    e.hitDelay = 2.7
    const exposed = e.kind === 'king' && !!w && w.kind === 'blade' && behindBreath(this, e)
    if (exposed) poise = (poise || 9) * 1.42
    if (source === 'hero' && w?.kind === 'blade' && !incoming && !blocked && power > 0) {
      if (e.kind === 'king' && this.miniboss && (e.wind || e.swing)) e.read.trade = this.time
      if (
        freeCounter(this, e) &&
        dist(this.player, e) <= 4.36 &&
        clearPath(this.room, e, this.player, 0.066, false)
      ) {
        e.read.exposed = 0
        poise = (poise || 9) * 1.52
        emphasis = 'gold'
        this.burst(add(e, toward(e, this.player), 0.69), 0xffdf87, 11, 0.08, 0.87)
        this.stop = Math.max(this.stop, 0.056)
        this.sound.fx('steel')
      }
    }
    // Only the first weapon contact consumes this opening. Bleed and lingering
    // effects can still deal damage without stealing the player's follow-up.
    const punish = e.stun > 0 && this.isMounted(e) && source === 'hero' && !!w && power > 0
    if (punish) power *= 1.1
    e.hp = Math.max(0, before - power)
    if (e.kind === 'king' && !this.enraged && e.hp <= e.max * (this.miniboss ? 0.6 : 0.52)) {
      e.pendingPhase = e.hp > 0
      // Scorch can cross the threshold in the recovery after withdrawal,
      // while the pose is still a riposte. Only defer until blade release.
      if (e.pendingPhase && (this.duel.executing !== e || this.duel.age >= this.duel.contact))
        this.enterSecondPhase(e)
    }
    this.arts.record(e, before - e.hp, blocked ? 'break' : punish ? 'punish' : emphasis)
    e.flash = e.kind === 'king' ? 0.055 : 0.083
    if (w && !(incoming && blocked && !pierces)) {
      if (w.traits.includes('frost')) e.slow = 1.3
      if (w.traits.includes('fang') && (incoming || !this.duel.firstHit.has(e)) && ++w.leech >= 6) {
        w.leech = 0
        this.hp = Math.min(this.max, this.hp + 1)
        this.burst(this.player, 0xff708c, 10)
      }
    }
    if (w && !blocked) this.sound.fx(voice(w, 'contact'))
    if (e.hp > 0) {
      if (punish) {
        e.stun = 0
        e.land = 0.29
        e.reel = 0.91
        e.away = incoming ? { x: -incoming.x, z: -incoming.z } : toward(this.player, e)
        move(this.room, e, e.away, 0.32)
      } else if (
        e.stun <= 0 &&
        !this.shield &&
        e.kind !== 'gun' &&
        !(e.kind === 'king' && this.beam && !exposed) &&
        !(e.wind > 0 && ['fall', 'caneFall', 'burrow', 'vault'].includes(e.attack))
      ) {
        e.poise +=
          poise || (w ? (w.kind === 'blade' ? 9 : w.kind === 'bow' ? 8 : w.kind === 'disc' ? 5 : 1.3) : 0)
        if (e.poise >= e.balance) {
          e.read.exposed = 0
          e.stun = this.isMounted(e) ? 1.24 : e.kind === 'king' || e.captain ? 2.35 : 1.84
          e.mirror = 0
          if (e.kind === 'king') {
            this.bound = 0
            if (this.clutch) {
              if (this.clutch.victim === 'ally' && this.ally) this.ally.safe = 0.63
              if (this.clutch.victim === 'hero') this.safe = Math.max(this.safe, 0.49)
              this.clutch = undefined
            }
            if (this.beam) this.beam = undefined
          }
          e.parries = 0
          e.guard = false
          e.finisherLock = 0
          e.poise = 0
          e.rest = 0.65
          e.wind = e.dash = e.swing = 0
          e.follow = undefined
          this.burst(e, 0xfff4ba, 20, 0.13, 1.27)
          if (this.duel.parryFlash <= 0) {
            this.sound.fx('shatter')
          }
          this.stop = Math.max(this.stop, 0.081)
          e.land = e.guardAge = 0
        }
      }
      this.burst(e, 0xfff0b8, 4, 0.08)
      if (!w && this.duel.parryFlash <= 0 && this.duel.executing !== e) this.sound.fx('hit')
      return true
    }
    // The first lethal contact in this simulation step decides the result.
    // A captain with a living escort has not ended the battle yet.
    const lastDefender = this.room.role === 'boss' && this.wave + 1 >= this.waves &&
      !this.enemies.some(o => o.hp > 0)
    if (e.kind === 'king' || lastDefender) {
      this.clutch = this.beam = undefined
      this.shots = []
      this.firefalls = []
      this.tides = []
      this.ashPatches = []
    }
    this.killsFade.push({ who: e, time: 0 })
    this.kills++
    if (this.duel.executing !== e) this.sound.fx('kill')
    this.burst(e, e.kind === 'king' ? 0xf6d88c : 0x96704a, e.kind === 'king' ? 49 : 10, 0.084)
    if (this.path.charms.includes('scarab')) this.drop(e)
    if (this.gaolActive) return true
    const count =
      e.kind === 'king'
        ? 12
        : e.kind === 'sentry'
          ? 9
          : e.kind === 'knight' || e.kind === 'mage' || e.kind === 'gun'
            ? 3
            : 2
    for (let n = 0; n < count; n++) this.drop(e)
    if (this.hp < this.max && this.rng() < (w?.traits.includes('well') ? 0.28 : 0.075)) this.drop(e, true)
    return true
  }
  // The mounted sentinel only staggers. The tree spirit shares its AI, but
  // exposes a critical opening when its stance breaks.
  private isMounted(e: Enemy) {
    return e.kind === 'sentry' && this.floor !== place.depths
  }
  canExecute(e: Enemy) {
    return !this.isMounted(e)
  }
  // Show breaks before recovery ends. A contextual input can be buffered,
  // but it never interrupts the active damage window or a stagger.
  get opening() {
    if (!this.hot || this.hp <= 0 || this.duel.executing || this.shield) return
    return this.enemies
      .filter((e) => {
        if (
          e.hp <= 0 ||
          !this.canExecute(e) ||
          e.finisherLock > 0 ||
          dist(e, this.player) > e.r + 1.91 ||
          !clearPath(this.room, this.player, e, 0.08)
        )
          return false
        if (e.stun > 0) return !!this.executionSpot(e)
        // A punish from behind requires an actual recovery, not merely crossing
        // through a target as it pivots. Bosses can only be executed on a break.
        return (
          e.kind === 'knight' &&
          e.rest > 0.26 &&
          e.turn > 0 &&
          !e.wind &&
          !e.swing &&
          !e.dash &&
          dot(e.face, toward(e, this.player)) < -0.59 &&
          !!this.executionSpot(e)
        )
      })
      .sort(
        (a, b) =>
          Number(b.stun > 0) - Number(a.stun > 0) ||
          Number(b === this.duel.lock) - Number(a === this.duel.lock) ||
          dist(a, this.player) - dist(b, this.player),
      )[0]
  }
  get canQueueExecution() {
    const m = this.duel
    if (this.roll || this.broken || m.stagger || this.clutch?.victim === 'hero' || this.rite) return false
    const e = this.opening
    if (!e) return false
    // Only advertise a buffered input in the fixed last 46 ms of recovery.
    // Charged swings, drinking and rolling do not have a reliable duration.
    return m.canFinish || (m.bladeRecovery && e.stun > 0.09)
  }
  get vulnerable() {
    if (this.roll || this.broken || this.duel.stagger || this.clutch?.victim === 'hero' || this.rite) return
    return this.duel.canFinish ? this.opening : undefined
  }
  private executionSpot(e: Enemy): Point | undefined {
    const back = e.stun <= 0
    // Step to the open shoulder, so a vertical approach doesn't hide the
    // blade behind the player's head. Keep both feet on walkable terrain.
    const from = toward(e, this.player)
    const big = e.kind === 'king'
    const short = this.weapon.kind !== 'blade' || ['mercy', 'reduvia', 'claws'].includes(this.weapon.relic ?? '')
    // Keep a helmet visible beside the hero's hair for the whole hold.
    // A backstab keeps its original angle and never crosses the target.
    const gap = big ? e.r + 1.14 : short ? Math.max(1.46, e.r + 0.91) : Math.max(1.76, e.r + 1.09)
    if (back || (!big && Math.abs(from.x) >= 0.91)) {
      const dest = add(e, from, gap)
      if (
        walkable(this.room, dest, this.player.r) &&
        clearPath(this.room, this.player, dest, this.player.r) &&
        clearPath(this.room, dest, e, 0.08)
      ) return dest
    } else {
      for (const sign of [Math.sign(from.x) || 1, -(Math.sign(from.x) || 1)]) {
        const side = big
          ? { x: 0.981 * sign, z: from.z < -0.35 ? -0.194 : 0.194 }
          : { x: 0.93 * sign, z: (Math.sign(from.z) || 1) * 0.3676 }
        const dest = add(e, side, gap)
        if (
          dist(dest, this.player) < (big ? 3.98 : 2.65) &&
          walkable(this.room, dest, this.player.r) &&
          clearPath(this.room, this.player, dest, this.player.r) &&
          clearPath(this.room, dest, e, 0.08)
        ) return dest
      }
    }
  }
  execute() {
    const e = this.vulnerable
    if (!e) return
    const shoulder = this.executionSpot(e)
    if (!shoulder) return
    const back = e.stun <= 0
    this.duel.breakOff(this)
    this.finesse.clearKeys(true)
    this.duel.queuedDrink = 0
    this.duel.parryLeft = 0
    this.duel.begin('thrust', thrust.lead, thrust.hold, thrust.recovery, back ? '背刺' : '处决')
    this.duel.executing = e
    this.duel.shoulder = shoulder
    this.duel.face(this, e)
    const end = this.duel.end
    // This timer advances on enemy turns, which resume at withdrawal.
    e.finisherLock = 1.64
    e.stun = end + 0.16
    e.guard = false
    e.guardAge = e.land = 0
    e.wind = e.swing = e.dash = 0
    e.follow = undefined
    this.blocking = false
    this.lookTime = end + 0.08
    this.safe = end + 0.09
    this.counter = 0
    this.executions++
    if (back) this.duel.backstabs++
    this.sound.fx('commit')
  }
  finishThrust(e: Enemy) {
    if (!clearPath(this.room, this.player, e, 0.08)) {
      if (this.duel.actionName === '背刺') this.duel.backstabs--
      this.executions--
      this.duel.breakOff(this)
      this.safe = Math.min(this.safe, 0.1)
      e.finisherLock = 0
      e.stun = Math.min(e.stun, 0.35)
      return
    }
    this.stop = thrust.stop
    this.shake = 0.231
    this.sound.fx('riposte')
    this.duel.contactFlash = 1
    this.duel.contactPower = 1.86
    this.duel.contactDir = toward(this.player, e)
    this.duel.contactAt = add(e, this.duel.contactDir, -e.r * 0.48)
    this.bursts.push({ ...this.duel.contactAt, height: e.kind === 'king' ? 1.47 : 1.09,
      color: 0xffd39d, count: 15, size: 0.086, ring: 1.52, direction: this.duel.contactDir })
    this.duel.deflected = false
    const bonus =
      (details(this.weapon).crit / 100) *
      (this.path.charms.includes('dagger') ? 1.2 : 1)
    this.hit(e, (e.kind === 'king' ? 42 : 45) * this.damage * bonus, undefined, 0, undefined, false, 'critical')
    if (!this.shield && e.stun > 0) e.stun = thrust.hold + 0.21
    e.rest = 0.73
    this.finesse.message(this, this.duel.actionName + ' · 致命一击')
  }
  withdraw(e: Enemy) {
    const m = this.duel
    this.sound.fx('release')
    if (this.path.charms.includes('bloodKnife')) this.hp = Math.min(this.max, this.hp + 1)
    if (this.path.charms.includes('blueKnife')) this.focus = Math.min(this.maxFocus, this.focus + 18)
    m.contactAt = add(e, m.contactDir, -e.r * 0.54)
    const fromBlade = { ...m.contactAt, height: e.kind === 'king' ? 1.37 : 1.02, direction: toward(e, this.player) }
    this.bursts.push(
      { ...fromBlade, color: 0xaa3321, count: 14, size: 0.087, ring: 0 },
      { ...fromBlade, color: 0xfcb56c, count: 9, size: 0.059, ring: 1.28 },
    )
    this.shake = 0.169
    this.stop = 0.068
    m.contactPower = 1.35
    m.contactFlash = 1
    m.contactDir = toward(e, this.player)
    e.reel = 1.43
    e.away = toward(this.player, e)
    if (e.pendingPhase) this.enterSecondPhase(e)
    if (e.hp > 0 && !this.shield && e.stun > 0) {
      e.stun = 0.22
      e.rest = Math.max(e.rest, 0.69)
      if (e.kind !== 'king' && e.kind !== 'sentry') move(this.room, e, e.away, 0.46)
    }
  }
  shoot(
    p: Point,
    v: Point,
    foe: boolean,
    speed: number,
    power = 1,
    life = 4,
    r = 0.16,
    kind: Shot['kind'] = foe ? 'thorn' : 'round',
    pierce = 0,
  ) {
    const s: Shot = {
      x: p.x,
      z: p.z,
      v: { x: v.x * speed, z: v.z * speed },
      power,
      life,
      age: 0,
      r,
      foe,
      kind,
      pierce,
      hit: new Set(),
      owner: foe ? undefined : this.weapon,
    }
    this.shots.push(s)
    return s
  }
  target(p: Point = this.player, assist?: Point) {
    const tracked = this.duel.lock
    if (
      p === this.player &&
      tracked &&
      tracked.hp > 0 &&
      (!this.shield || tracked.kind !== 'king') &&
      clearPath(this.room, p, tracked, 0.1, false)
    )
      return tracked
    let best = Infinity,
      chosen: Enemy | undefined
    for (const e of this.enemies) {
      if (e.hp <= 0 || (e.kind === 'king' && this.shield)) continue
      const d = dist(p, e)
      const off = assist ? 1 - dot(toward(p, e), assist) : 0
      const closeBlade = this.weapon.kind === 'blade' && d < e.r + 3.32
      if (assist && off > (closeBlade ? 0.126 : 0.018) + Math.min(0.085, (e.r * 0.1) / d)) continue
      const blocked = !clearPath(this.room, p, e, 0.12, false)
      if (assist && blocked) continue
      const score = (blocked ? 60 : 0) + d + off * (closeBlade ? 12 : 210)
      if (score < best) {
        best = score
        chosen = e
      }
    }
    return chosen
  }
  resetAction() {
    this.arts.clear()
    this.duel.clear()
    this.charge =
      this.swing =
      this.throwing =
      this.lookTime =
      this.kick =
      this.heat =
      this.reload =
      this.comboTime =
      this.shotCD =
        0
    this.chargeReady = false
    this.swingHit.clear()
    this.combo = 0
  }
  // Visiting a room never re-rolls its reward. Escaping an optional encounter
  // preserves its survivors, while a death resets the encounter at the checkpoint.
  travelTo(id: number, previous = this.floor, quiet = false) {
    if (!quiet) this.rite = undefined
    this.ribbon = undefined
    this.menu = 'root'
    this.effect = undefined
    const old = this.room
    if (this.hot && !this.locked && this.hp > 0) {
      old.patrol = this.enemies.filter((e) => e.hp > 0)
      old.patrolWave = this.wave
    }
    this.crossing = undefined
    this.intention = 0
    this.bound = 0
    this.gaolActive = false
    this.previous = previous
    this.floor = id
    this.duel.enter()
    this.arts.clear()
    this.clearAge = this.awardAge = 0
    this.foeTempo = this.collapse = 0
    this.killsFade = []
    this.ashPatches = []
    this.strikeHistory = []
    const room = this.room
    this.inspectGood = undefined
    stockCaravan(this)
    const entry = room.doors.find((d) => d.to === previous)
    if (entry) {
      Object.assign(this.player, inset(entry, 1.51))
      this.facing = this.aim = dir(-normal[entry.side].x, -normal[entry.side].z)
    } else {
      Object.assign(this.player, room.role === 'hall' ? { x: 0, z: 3.54 } : { x: 0, z: 2.38 })
      this.facing = this.aim = { x: 0, z: 1 }
    }
    // An old save can refer to an entrance that no longer exists. The
    // geometric centre is not necessarily floor (pillars, L and ring rooms).
    if (!walkable(room,this.player,this.player.r)) {
      const safeDoor = room.doors.map(d=>inset(d,1.51)).find(p=>walkable(room,p,this.player.r))
      if (safeDoor) Object.assign(this.player,safeDoor)
    }
    this.entered = true
    this.age =
      this.roll =
      this.stop =
      this.wave =
      this.nextWave =
      this.shake =
      this.messageTime =
      this.warningTime =
        0
    this.enemies = []
    this.shots = []
    this.bursts = []
    this.lightning = []
    this.tides = []
    this.beam = undefined
    this.ally = undefined
    this.clutch = undefined
    this.firefalls = []
    this.shield = this.enraged = this.blocking = false
    this.graft = 0
    this.bossStun = this.nextWave = this.counter = this.helpCD = 0
    this.phase = 'play'
    this.resetAction()
    this.safe = 0.91
    this.walkWeight = 0
    if (!room.seen && (this.specialLayout ? room.special === 'vault' : treasureRooms.includes(id))) this.makeChest()
    if (this.hot) {
      this.wave = room.patrolWave ?? 0
      room.patrolWave = undefined
      if (room.patrol?.length) {
        this.enemies = room.patrol
        room.patrol = undefined
      } else startWave(this)
      if (this.recruited && this.path.sign && id === place.lens) {
        this.ally = summonAt(this.player)
        // Apply once to a fresh co-op encounter, never on a retarget.
        // Incoming strike damage, break rewards and hero stats are unchanged.
        const boss = this.boss
        if (boss) {
          boss.hp = boss.max = Math.round(boss.max * 1.24)
          boss.balance = Math.round(boss.balance * 1.14)
        }
      }
      this.nails = this.nail ? 2 : 0
    }
    const newArea = !room.seen && stages.some((stage) => stage.entry === id)
    if (id !== place.court) this.path.sign = false
    room.seen = true
    this.finesse.enter(this)
    if (!quiet) {
      if (newArea)
        this.announce('area', stages[this.layer - 1].zone, stageLabel(id) + '　·　' + room.name, '', 3.18)
      // A doorway fades dialogue from the previous room. Let it clear the
      // voice channel before announcing a boss in the newly entered room.
      this.sound.fx(newArea ? 'location' : 'door')
    }
    // Fog crossings have their own audiovisual transition (quiet=true).
    // Restoring a mid-battle save must not repeat this introduction.
    if ((!quiet || this.rite?.kind === 'fog') && this.hot) {
      if (this.boss) this.sound.line?.(this.miniboss ? 'omen_entry' : 'lord_entry')
      else if (id === place.moor) this.sound.line?.('sentinel')
    }
    this.saveRun()
  }
  retry() {
    if (this.phase !== 'lost') return
    this.path.active = false
    this.resetPatrols()
    this.refillAll()
    this.travelTo(this.checkpoint, -1, true)
    this.begin('rise', 1.12)
    this.say(
      '赐福复苏' + (this.grave ? ' · 靠近金色光痕主动取回卢恩' : ' · 保留装备与强化'),
      3.96,
    )
    this.saveRun()
  }
  checkDoor(direction: Point, dt = 0) {
    // Keep the character on the near side of unopened gates. This includes
    // the full width of a side-facing leaf, even at the end of a roll.
    for (const d of this.room.doors) {
      const kind = gateKind(this, d)
      if (!kind) continue
      const n = normal[d.side],
        p = this.player
      if (Math.abs(n.x ? p.z - d.z : p.x - d.x) > gateWidth * 0.5 + 0.17) continue
      const gap = dot(d, n) - dot(p, n)
      const stop = kind === 'door' ? 1.65 : 1.17
      if (gap < stop) move(this.room, p, { x: -n.x, z: -n.z }, stop - gap)
    }
    if (
      this.locked ||
      this.age < 0.26 ||
      this.rite ||
      this.inVictory ||
      this.roll ||
      this.duel.active ||
      this.duel.stagger
    ) {
      this.crossing = undefined
      this.intention = 0
      return false
    }
    const p = this.player
    for (const door of this.room.doors) {
      const n = normal[door.side]
      if (dot(n, direction) < 0.36 || dot(n, door) - dot(n, p) > p.r + 0.2) continue
      if (Math.abs(n.x ? p.z - door.z : p.x - door.x) > gateWidth * 0.5 - 0.12) continue
      const lock = this.gateBlock(door)
      if (lock) {
        this.say(lock, 1.23)
        return false
      }
      if (gateKind(this, door)) return false
      if (this.hot) {
        // Active patrols leave an exit, but lunges, rolls and brief dodges
        // should not send the player back through a door during combat.
        if (this.crossing !== door) this.intention = 0
        this.crossing = door
        this.intention += dt
        if (this.intention < 0.21) return false
      }
      this.travelTo(door.to)
      return true
    }
    this.intention = 0
    this.crossing = undefined
    return false
  }
  private makeChest() {
    const r = this.room
    if (r.chest || r.role === 'boss') return
    let site = r.focus
    if (dist(site, this.player) < 1.35) {
      for (let i = 0; i < 12; i++) {
        const near = add(site, turn({ x: 0, z: -1 }, (i * Math.PI) / 6), 1.55)
        if (dist(near, this.player) > 1.38 && walkable(r, near, 1.16)) {
          site = near
          break
        }
      }
    }
    r.chest = { ...site, open: false, age: 0, blessed: false }
    footprint(r, site.x, site.z, 0.694)
    this.burst(site, 0xffd762, 24, 0.12, 2)
  }
  get keyReward() {
    return this.specialLayout && (this.floor === place.fire ||
      (!!this.room.local?.target && random(this.room.seed ^ 0x344e5875)() < 0.35))
  }
  get eliteLoot() {
    if (!this.specialLayout || !this.room.local?.target) return ''
    return [
      '卢恩 +' + bounty(this.layer), '锻造石【' + this.layer + '】×2',
      this.keyReward ? '石剑钥匙 ×1' : '', this.layer === 2 ? '玛尔基特的囚具' : '',
    ].filter(Boolean).join('　·　')
  }
  private clear() {
    this.shots = []
    if (this.wave + 1 < this.waves) {
      this.wave++
      this.nextWave = 2.15
      return
    }
    const repeat = this.room.cleared
    this.room.revive = false
    this.room.cleared = true
    const milestone = stages.find((row) => row.room === this.floor)
    this.ashPatches = []
    this.duel.lock = undefined
    this.room.patrol = undefined
    this.clutch = undefined
    this.firefalls = []
    if (this.ally) this.ally.marked = false
    this.charge = this.lookTime = 0
    this.chargeReady = false
    this.beam = undefined
    this.tides = []
    this.warningTime = 0
    this.bossStun = 0
    this.blocking = false
    if (this.gaolActive) {
      this.gaolActive = false
      if (!repeat) gaolBounty(this)
      this.saveRun()
      return
    }
    if (repeat) {
      this.say('巡逻队已清除', 1.4)
      this.saveRun()
      return
    }
    if (this.floor === place.lens) {
      this.victorious = true
      this.profile.wins++
      if (!this.profile.best || this.elapsed < this.profile.best) this.profile.best = this.elapsed
      this.earn(6)
    } else {
      this.earn(this.miniboss ? 2 : 1)
      if (!milestone) this.sound.fx('keyItem', 'materials')
    }
    const materials = stones(this, this.layer || 1, !!milestone)
    if (this.floor === place.bridge) this.sound.line?.('omen_down')
    if (this.floor === place.lens) this.sound.line?.('lord_down')
    if (milestone) this.victory(materials)
    else {
      if (!this.specialLayout && combatChests.includes(this.floor)) this.makeChest()
      if (this.floor === place.cave) this.announce('item', '绿琥珀链坠', '在赐福的护符栏装备', 'amber')
      const key = this.keyReward
      if (key) this.path.keys++
      const extra = this.room.local?.target ? bounty(this.layer) : 0
      this.coins += extra
      this.say(
        (key ? '石剑钥匙 ＋1　' : '') +
          (extra ? '精锐已败 · 卢恩 +' + extra + '　' : '') +
          materials +
          (this.room.chest ? '　·　宝箱已出现' : '　·　封印已解'),
        2.31,
      )
      if (this.specialLayout && extra) {
        if (this.layer === 2) this.nail = true
        this.offer()
      }
    }
    this.saveRun()
  }
  private proceed() {
    if (this.canDescend) {
      this.phase = 'passage'
      this.passageAge = 0
      this.skipPending = false
      this.resetAction()
      this.finesse.clearKeys()
      this.sound.fx('bell')
    } else if (this.floor === place.lens && this.canAdvance) this.phase = 'won'
    this.saveRun()
  }
  endPassage(skip = false) {
    if (this.phase !== 'passage' || !this.canDescend || !this.landing) return
    if (skip && this.passageAge < 0.42) {
      this.skipPending = true
      return
    }
    this.skipPending = false
    const dest = this.landing
    this.reached = Math.max(this.reached, this.layer + 1)
    this.passageAge = 0
    const firstVisit = !this.rooms[dest.entry].seen
    this.travelTo(dest.entry, -1, true)
    // The area was named in the panorama. Leave the arrival view unobstructed.
    this.sound.fx(firstVisit ? 'location' : 'door')
  }
  leaveWeapon() {
    if (this.phase !== 'pickup' || !this.selected?.reward || !this.room.chest || this.room.chest.blessed)
      return
    this.selected = undefined
    this.offer()
    this.saveRun()
  }
  private refillAll() {
    this.hp = this.max
    this.stamina = this.maxStamina
    this.focus = this.maxFocus
    this.path.reserve = true
    this.flasks = this.allotment
    this.manaFlasks = this.path.total - this.allotment
    this.manaSelected = this.flasks === 0
    this.drinkCD = this.blastCD = this.dodgeCD = this.broken = this.fatigue = 0
    this.restock()
    for (const w of this.gear) {
      w.ammo = weapons[w.kind].clip
      delete w.uncocked
    }
    this.resetAction()
  }
  beginDrink() {
    if (this.drinkCD > 0 || this.roll > 0 || !this.duel.ready || this.phase !== 'play') return
    if (
      !this.finesse.closeUp &&
      (this.flaskCount <= 0 || (this.manaSelected ? this.focus >= this.maxFocus : this.hp >= this.max))
    ) {
      this.say(!this.flaskCount ? '空瓶 · 按 C 切换' : this.manaSelected ? '专注已满' : '生命已满', 0.83)
      this.duel.queuedDrink = 0
      return
    }
    this.duel.begin('drink', 0.64, 0.12, 0.38, '饮用露滴')
    this.duel.blue = this.manaSelected
    this.duel.queuedDrink = 0
    this.blocking = false
    this.sound.fx('uncork')
  }
  sip() {
    if (this.finesse.closeUp) {
      this.burst(this.player, this.manaSelected ? 0x74abb7 : 0xf8bf65, 12, 0.081, 0.9)
      this.sound.fx('ready')
      return
    }
    if (this.drinkCD > 0 || this.roll > 0 || this.phase !== 'play') return
    if (this.flaskCount <= 0) {
      this.say('此瓶已空 · 滚轮切瓶', 1.3)
      return
    }
    if (this.manaSelected) {
      if (this.focus >= this.maxFocus) {
        this.say('专注已满', 1)
        return
      }
      this.focus = Math.min(this.maxFocus, this.focus + 54 + this.path.strength * 15)
      this.manaFlasks--
    } else {
      if (this.hp >= this.max) {
        this.say('生命已满', 1)
        return
      }
      this.hp = Math.min(this.max, this.hp + 3 + this.path.strength + Number(this.path.charms.includes('crimson')))
      this.flasks--
    }
    this.duel.sips++
    this.drinkCD = 1.63
    this.shotCD = Math.max(this.shotCD, 0.33)
    this.burst(this.player, this.manaSelected ? 0x59d5ff : 0xfc7775, 29, 0.138, 2)
    this.sound.fx(this.manaSelected ? 'ready' : 'crimson')
    this.say(this.manaSelected ? '蓝露滴 · 恢复专注' : '露瓶 · 生命恢复', 1.1)
  }
  useNail() {
    const e = this.boss
    if (!this.canCharge || !e || e.stun > 0) return
    this.nails--
    this.bound = 2.82
    e.dash = e.wind = e.swing = 0
    e.follow = undefined
    e.rest = 0.6
    this.bolt(e, this.player, 0xffc66d)
    this.warn('囚具压制 · 以重击破势', 2.62)
    this.sound.fx('shock')
  }
  // The map can travel from the field, but not out of combat, a locked dungeon
  // or an unfinished cache. Resting sites bypass the dungeon restriction.
  get travelLock() {
    if (this.hp <= 0 || this.collapse || this.rite || this.inVictory || this.duel.executing || this.shield)
      return '当前演出结束后才能传送'
    if (this.hot) return '附近有敌人，无法传送'
    if (this.cache) return '宝库尚有未领取的宝物，请先选择奖励'
    const parent = this.room.special ? this.rooms[this.room.doors[0]?.to] ?? this.room : this.room
    const seal = stages[stageOf(parent.id) - 1]
    if (!seal || this.rooms[seal.room].cleared || (isGrace(this.room) && this.room.lit)) return ''
    if (stageOf(parent.id) >= 4)
      return '地牢封印中，请先返回赐福或击败本层首领'
    if (
      [place.cave, place.pier, place.cellar, place.shrine, place.prison, place.vault].some(
        (id) => id === parent.id,
      )
    )
      return '地下区域无法传送，请先离开或击败本层首领'
    return ''
  }
  get destinations() {
    return this.travelLock ? [] : graces(this).filter((r) => r !== this.room)
  }
  homeward() {
    if (this.phase === 'won' && this.canAdvance) this.begin('return', 1.66, this.player, place.home)
  }
  warp(to: number) {
    if (!['rest', 'forge', 'play'].includes(this.phase) || !this.destinations.some((r) => r.id === to)) return
    this.begin('warp', 1.58, this.player, to)
  }
  private adjustFlasks(n: number) {
    const actual = this.flasks + this.manaFlasks
    this.allotment = Math.min(this.path.total, Math.max(0, n))
    this.flasks = Math.min(actual, this.allotment)
    this.manaFlasks = Math.min(this.path.total - this.allotment, actual - this.flasks)
    this.manaSelected = this.flasks === 0 && this.manaFlasks > 0
  }
  setAsh(k: Ash | 'default') {
    if (this.phase !== 'rest' || !configurable(this.weapon)) return
    if (k !== 'default' && (!this.path.ashes.includes(k) || !compatible(this.weapon, k))) return
    const next = k === 'default' || k === nativeAsh(this.weapon) ? undefined : k
    if (next === this.weapon.ash) return
    this.weapon.ash = next
    this.resetAction()
    this.effect = { name: artOf(this.weapon), detail: this.spec.name + ' · 战技已更换', icon: 'sword' }
    this.sound.fx('equip')
    this.saveRun()
  }
  private specialMenu(key: string) {
    const c = this.path
    this.effect = undefined
    const nav = key.startsWith('menu-') ? (key.slice(5) as Menu) : undefined
    if (
      nav &&
      [
        'root',
        'bottles',
        'charms',
        'ashes',
        'rune',
        'time',
        'travel',
        'legacy',
        'remembrance',
        'pact',
        'next',
        'level',
      ].includes(nav)
    ) {
      if (nav === 'level' && !this.melina) this.menu = 'pact'
      else this.menu = nav
      return
    }
    if (key === 'sit' && this.phase === 'forge') {
      this.begin('sit', 1.26, this.room.blocks[0])
      return
    }
    if (this.phase === 'forge' && this.floor === place.home) {
      if (key === 'remember' && c.remembrance && !c.exchanged) {
        c.spendMemory()
        this.coins += 60
        this.effect = { name: '接肢的追忆', detail: '卢恩 ＋60', icon: 'coin' }
      } else if (
        key === 'exchange' &&
        c.remembrance &&
        !c.exchanged &&
        !this.gear.some((w) => w.relic === 'axe')
      ) {
        // A single exchange, not an extra automatic weapon drop. Put the
        // replaced weapon at the round table, like an ordinary pickup.
        c.spendMemory()
        const old = this.weapon
        const p = { x: this.player.x, z: this.player.z }
        this.room.loot.push({ ...p, from: p, age: 0, item: old, reward: false })
        this.gear[0] = relicWeapon('axe')
        this.resetAction()
        this.effect = { name: '葛瑞克的王斧', detail: '旧武器留在脚下', icon: 'axe' }
      } else return
      this.sound.fx('keyItem')
      this.saveRun()
      return
    }
    if (this.phase !== 'rest') return
    if (key === 'rest' || key === 'leave-grace') {
      this.cancel()
      return
    }
    if (
      key === 'accord' &&
      !this.melina &&
      this.floor !== place.home &&
      (graces(this).length >= 3 || this.layer >= 2 || this.floor === place.elleh)
    ) {
      this.melina = true
      this.menu = 'level'
      this.effect = { name: '结下约定', detail: '可以将卢恩化为力量', icon: 'coin' }
    } else if (key.startsWith('level-') && this.melina) {
      const k = key.slice(6) as Attribute
      if (!Object.hasOwn(attributes, k) || c[k] >= 6 || this.coins < c.cost) return
      this.coins -= c.cost
      c[k]++
      if (k === 'vigor') this.hp++
      if (k === 'mind') this.focus += 12
      this.effect = {
        name: '等级提升　' + c.level,
        detail: attributes[k][0] + ' ＋1',
        icon: attributes[k][2],
      }
    } else if (key === 'divide' || key === 'more-red' || key === 'more-blue') {
      this.adjustFlasks(
        key === 'divide'
          ? (this.allotment + 1) % (c.total + 1)
          : this.allotment + (key === 'more-blue' ? -1 : 1),
      )
    } else if (key === 'add-flask' && c.seedCost && c.seeds >= c.seedCost) {
      c.seeds -= c.seedCost
      c.bottles++
      this.flasks++
      this.adjustFlasks(this.allotment + 1)
      this.effect = { name: '圣杯瓶使用次数增加', detail: '总计 ' + c.total + ' 次', icon: 'seed' }
    } else if (key === 'add-tear' && c.tears > 0 && c.strength < 2) {
      c.tears--
      c.strength++
      this.effect = { name: '圣杯瓶 ＋' + c.strength, detail: '红、蓝露滴回复量提升', icon: 'tear' }
    } else if (key.startsWith('time-') && ['0', '1', '2'].includes(key.slice(5))) {
      c.hour = Number(key.slice(5))
      this.effect = { name: '消磨时间', detail: sunHours[c.hour], icon: 'sun' }
    } else if (key.startsWith('wear-')) {
      const k = key.slice(5) as Charm
      if (!Object.hasOwn(charms, k) || !ownsCharm(this, k)) return
      if (c.charms.includes(k)) c.charms = c.charms.filter((i) => i !== k)
      else if (c.charms.length < this.slots) c.charms.push(k)
      else return
      this.hp = Math.min(this.hp, this.max)
      this.stamina = Math.min(this.stamina, this.maxStamina)
      this.focus = Math.min(this.focus, this.maxFocus)
    } else if (key === 'equip' && (this.towerLit || c.inherited)) {
      c.equipped = !c.equipped
      if (!c.equipped) c.active = false
      this.hp = Math.min(this.hp, this.max)
      this.focus = Math.min(this.focus, this.maxFocus)
    } else if (key === 'arc' && c.equipped && c.arcs > 0 && !c.active) {
      this.useArc()
      this.effect = { name: '大卢恩的恩惠', detail: '生命、专注、负重与攻击提升', icon: 'rune' }
      return
    } else return
    this.sound.fx(this.effect ? 'keyItem' : 'tick')
    this.saveRun()
  }
  useArc() {
    const c = this.path
    if (
      !c.equipped ||
      !c.arcs ||
      c.active ||
      this.hp <= 0 ||
      !['rest', 'play'].includes(this.phase) ||
      this.rite ||
      this.hot ||
      this.inVictory
    )
      return
    c.active = true
    c.arcs--
    this.hp = Math.min(this.max, this.hp + 2)
    this.focus = Math.min(this.maxFocus, this.focus + 15)
    this.burst(this.player, 0xffdb8a, 46, 0.147, 3)
    this.sound.fx('keyItem')
    if (this.phase === 'play')
      this.announce('item', '大卢恩的恩惠', '生命、专注、负重与攻击提升，死亡后消退', 'rune')
    this.saveRun()
  }
  campAction(key: string) {
    this.effect = undefined
    if (this.phase === 'rest' || this.phase === 'forge') {
      this.specialMenu(key)
      return
    }
    if (this.phase === 'talk' && key === 'listen') {
      if (receive(this)) {
        this.burst(this.player, 0xffdda0, 30, 0.15, 1.65)
        this.sound.fx('keyItem')
      }
      this.phase = 'play'
      this.saveRun()
      return
    }
    if (this.phase === 'smith') {
      const weapon = this.weapon,
        plan = upgradePlan(this, weapon)
      if (key === 'stone' && plan.short && plan.trade && this.coins >= plan.buy) {
        this.coins -= plan.buy
        this.pouch[plan.type][plan.tier - 1] += plan.short
        this.sound.fx('coin')
      } else if (key === 'improve' && plan.ok) {
        this.coins -= plan.price
        this.pouch[plan.type][plan.tier - 1] -= plan.amount
        weapon.level++
        this.effect = {
          name: '武器强化成功',
          detail: specOf(weapon).name + ' ＋' + weapon.level,
          icon: 'hammer',
        }
        this.sound.fx('smith')
        this.burst({ x: -5.15, z: -1.84 }, 0xffbb67, 22, 0.09, 1.62)
      } else return
      this.saveRun()
      return
    }
    if (this.phase === 'shop') {
      trade(this, key)
      return
    }
    if (this.phase === 'ally' && key === 'join' && !this.recruited) {
      this.recruited = true
      this.say('约定已成 · 在王庭雾门外触碰金色召唤记号', 3.36)
    } else return
    this.burst(this.player, 0x81fff1, 28, 0.12, 2.5)
    this.sound.fx('clear')
    this.phase = 'play'
    this.saveRun()
  }
  use() {
    if (this.phase !== 'play' || this.rite || this.inVictory || this.hp <= 0) return
    this.menu = 'root'
    this.effect = undefined
    const r = this.room,
      box = r.chest
    const act = this.prompt
    if (act === 'talk' || act === 'ally' || act === 'shop' || act === 'smith') {
      const id = visitors[near(this)?.id ?? -1]
      if (id) this.sound.line?.(id)
    }
    switch (act) {
      case 'challenge':
        this.enterGaol()
        break
      case 'recover':
        this.takeRunes()
        break
      case 'activate':
        this.begin('discover', 1.13, this.campfire)
        break
      case 'summon':
        this.begin('summon', 1.82, this.site!)
        break
      case 'seed':
      case 'tear':
        this.begin('gather', 0.72, this.site!)
        break
      case 'seal':
        if (this.path.keys > 0) {
          const d = this.gate!
          this.begin('seal', 1.17, d, d.to)
        } else {
          this.sound.fx('tick')
          this.say('缺少石剑钥匙　·　探索精锐据点或寻找流浪商人', 2.6)
        }
        break
      case 'door':
      case 'fog': {
        const d = this.gate!
        this.begin(act, act === 'fog' ? 1.32 : 1.61, d, d.to)
        break
      }
      case 'forge':
        this.phase = 'forge'
        break
      case 'smith':
        this.phase = 'smith'
        break
      case 'descend':
        this.proceed()
        break
      case 'talk':
      case 'shop':
      case 'ally':
        // Old maps have no elite draft, so keep the shackle accessible.
        if (act === 'shop' && !this.specialLayout && !this.nail) {
          this.nail = true
          this.effect = { name: '玛尔基特的囚具', detail: '商人的赠礼', icon: 'star' }
          this.saveRun()
        }
        this.phase = act
        break
      case 'portal':
        this.shortcut = true
        this.sound.fx('door')
        this.say('升降梯已开启 · 可直达中庭', 2.6)
        this.burst(crankPos, 0xffd38e, 24, 0.12, 2)
        this.saveRun()
        break
      case 'drink':
        this.begin('sit', 1.26, this.campfire)
        break
      case 'chest': {
        const b = box!
        this.duel.begin('loot', 0.29, 0.1, 0.23, '开启宝箱')
        this.duel.face(this, b)
        b.open = true
        b.age = 0
        const item = treasure(this)
        b.prize = item.relic ?? item.kind
        if (r.special === 'vault') {
          // Commit all offers together so that revisiting never changes them.
          b.cacheWeapon = item
          b.seal = offerCharm(this, 'vault')
          const plan = upgradePlan(this, this.weapon)
          // Offer the next useful stone grade, including when the current grade is already covered.
          let tier = this.layer
          if (!plan.somber && !plan.cap && !plan.ancient) {
            const remainingCost = [12, 10, 6][this.weapon.level % 3]
            tier = Math.min(plan.tier + Number(plan.owned >= remainingCost), this.layer + 1)
          }
          b.stone = { tier, amount: 6 }
        } else this.tossWeapon(b, item)
        this.burst(b, 0xffdf6b, 36, 0.13, 2.5)
        this.sound.fx('chest')
        this.saveRun()
        break
      }
      case 'weapon':
        this.selected = this.nearestLoot
        this.phase = 'pickup'
        this.sound.fx('select')
        break
      case 'bless':
        if (this.cache) this.phase = 'choose'
        else this.offer()
        this.saveRun()
        break
      case 'rune':
        if (this.victorious && !this.towerLit) this.begin('restore', 2.78, this.campfire)
        break
      case 'home':
        if (this.towerLit && this.floor === place.tower) this.begin('return', 1.66, this.player, place.home)
        else this.phase = 'won'
        break
    }
  }
  cancel() {
    this.effect = undefined
    this.inspectGood = undefined
    if (this.phase === 'rest') {
      this.begin('stand', 0.68, this.room.role === 'hall' ? this.room.blocks[0] : this.campfire)
      return
    }
    if (this.phase === 'choose' && this.cache) this.phase = 'play'
    if (['pickup', 'forge', 'won', 'rest', 'smith', 'shop', 'ally', 'talk'].includes(this.phase)) {
      this.phase = 'play'
      this.selected = undefined
    }
  }
  spin() {
    const item = this.selected?.item
    if (this.phase !== 'pickup' || !item || item.sealed) return
    this.outcome = spin(
      item.kind,
      random(this.room.seed ^ 0x74265 ^ (item.relic ? relics[item.relic].icon * 137 : 0)),
    )
    this.spinTime = 0
    this.phase = 'spin'
    this.sound.fx('lever')
    this.saveRun()
  }
  spinStep(dt: number) {
    if (this.phase !== 'spin' || this.spinTime >= slotDuration) return
    const old = this.spinTime
    this.spinTime = Math.min(slotDuration, this.spinTime + dt)
    for (const t of reelStops) if (old < t && this.spinTime >= t) this.sound.fx('clack')
    if (this.spinTime >= slotDuration) this.sound.fx(this.outcome!.triple ? 'win' : 'clear')
    else if (
      Math.floor(drumPosition(2, old, this.outcome!)) !==
      Math.floor(drumPosition(2, this.spinTime, this.outcome!))
    )
      this.sound.fx('tick')
  }
  take() {
    const pick = this.selected
    if (!pick || !(this.phase === 'pickup' || (this.phase === 'spin' && this.spinTime >= slotDuration)))
      return
    if (this.phase === 'spin') {
      if (this.outcome!.triple) this.finesse.perk(this, 1)
      pick.item.traits = this.outcome!.mods.slice()
      if (pick.item.traits.includes('infinite')) pick.item.stock = Infinity
    }
    pick.item.sealed = true
    const old = this.weapon
    this.gear[0] = pick.item
    pick.item = old
    pick.from = { x: pick.x, z: pick.z }
    pick.age = 0.62
    this.resetAction()
    this.sound.fx(pick.reward ? 'item' : 'equip')
    this.burst(pick, 0xffe47f, 14)
    this.phase = 'play'
    this.selected = undefined
    this.outcome = undefined
    if (pick.reward && this.room.chest && !this.room.chest.blessed) this.offer()
    pick.reward = false
    this.say('装备了' + this.spec.name + '  ·  旧武器留在原地')
    this.saveRun()
  }
  get cache() {
    const b = this.room.chest
    return b?.open && !b.blessed && b.cacheWeapon ? b : undefined
  }
  private tossWeapon(b: Chest, item: Weapon) {
    const r = this.room
    const first = toward(b, this.player)
    const to = Array.from({ length: 16 }, (_, i) =>
      add(b, turn(first, Math.ceil(i / 2) * (i % 2 ? -1 : 1) * Math.PI / 8), 2.05)
    ).find(p => walkable(r, p, 0.51) && clearPath(r, add(b, toward(b, p), 1.14), p, 0.22, false))
    // Any position from which we opened the chest was already walkable.
    const landing = to ?? { x: this.player.x, z: this.player.z }
    r.loot.unshift({ ...landing, from: { x: b.x, z: b.z }, age: 0, item, reward: true })
  }
  private claimCache(b: Chest, index: number) {
    if (index === 0 && b.cacheWeapon) {
      this.tossWeapon(b, b.cacheWeapon)
      this.say('武器已落地　·　靠近后可稳妥拾取或机遇拾取', 3)
    } else if (index === 1 && !b.seal && b.stone) {
      this.pouch.somber[b.stone.tier - 1]++
      this.announce('item', '失色锻造石【' + b.stone.tier + '】 × 1', '已收入行囊　·　用于特殊武器强化', 'hammer')
    } else if (index === 1 && b.seal && awardCharm(this, b.seal)) {
      const k = b.seal
      this.announce('item', charms[k][0], this.path.charms.includes(k) ? '已装备　·　' + charms[k][1] : '收入皮袋　·　在赐福装备', k)
    } else if (index === 2 && b.stone) {
      const { tier, amount } = b.stone
      this.pouch.regular[tier - 1] += amount
      this.announce('item', '锻造石【' + tier + '】 × ' + amount, '已收入行囊　·　交给圆桌铁匠强化普通武器', 'hammer')
    } else return
    b.blessed = true
    b.cacheWeapon = undefined
    this.phase = 'play'
    this.burst(b, 0xffdf6b, 26, 0.12, 2.5)
    this.sound.fx('item')
    this.saveRun()
  }
  private offer() {
    this.phase = 'choose'
    this.rerollCost = 6
    this.choices = []
    this.draw()
  }
  private draw() {
    this.choices = drawEquipment(this)
  }
  get canReroll() {
    return this.phase === 'choose' && !this.cache && this.coins >= this.rerollCost && canRefresh(this)
  }
  reroll() {
    if (this.phase !== 'choose' || !this.canReroll) return
    this.coins -= this.rerollCost
    this.rerollCost += 4
    this.draw()
    this.saveRun()
  }
  pick(i: number) {
    if (this.phase !== 'choose') return
    if (this.cache) return this.claimCache(this.cache, i)
    if (!this.choices[i]) return
    const choice = this.choices[i]
    const { name, note } = describeChoice(this, choice)
    if (choice.kind === 'ash') {
      if (!compatible(this.weapon, choice.id) || this.path.ashes.includes(choice.id)) return
      this.path.ashes.push(choice.id)
      this.weapon.ash = choice.id
      this.resetAction()
    } else if (choice.kind === 'charm') {
      if (!awardCharm(this, choice.id)) return
    } else if (choice.kind === 'stone') {
      if (choice.id === 'arc') this.path.arcs++
      else this.pouch[choice.id][Math.max(0, this.layer - 1)] += choice.id === 'regular' ? 6 : 1
    } else {
      const p = { x: this.player.x, z: this.player.z }
      this.room.loot.unshift({ ...p, from: p, age: 0, item: this.weapon, reward: false })
      this.gear[0] = choiceWeapon(choice.id)
      this.resetAction()
    }
    if (this.room.chest) this.room.chest.blessed = true
    this.choices = []
    this.phase = 'play'
    this.burst(this.player, 0xf9db89, 25, 0.13, 2)
    const detail = choice.kind === 'ash' ? '按 F 使用 · 可在赐福换回' : note
    this.say(name + '　·　' + detail + (this.keyReward ? '　·　石剑钥匙 ＋1' : ''), 3.1)
    this.saveRun()
    this.sound.fx(choice.kind === 'charm' ? 'keyItem' : 'equip')
  }
  private restock() {
    for (const w of this.gear) w.stock = Math.max(w.stock, weapons[w.kind].stock)
  }
  upgrade(k: Upgrade) {
    const price = costOf(this.profile, k)
    if (this.phase !== 'forge' || this.room.role !== 'hall' || !price || price > this.profile.ash) return
    this.profile.ash -= price
    this.profile[k]++
    this.effect = { name: '圆桌赐礼', detail: upgrades[k].name + ' ＋1', icon: upgrades[k].icon }
    if (k === 'health') this.hp++
    this.save()
    this.saveRun()
    this.sound.fx('clear')
    this.burst(this.player, 0xffc454, 32, 0.1, 3)
  }
  private collect(dt: number) {
    this.room.drops = this.drops.filter((o) => {
      o.age += dt
      const d = dist(o, this.player)
      if (d < 0.67) {
        if (o.heart) this.hp = Math.min(this.max, this.hp + 1)
        else this.coins++
        this.sound.fx('coin')
        return false
      }
      if (o.age > 0.29 && (d < 4 || !this.locked || o.age > 3.5))
        Object.assign(o, add(o, toward(o, this.player), dt * 16))
      return true
    })
  }
  step(dt: number, c: Controls) {
    if (this.phase === 'passage') {
      this.passageAge += dt
      if (this.passageAge >= passageDuration || ((c.use || this.skipPending) && this.passageAge >= 0.42))
        this.endPassage()
      return
    }
    if (this.phase === 'spin') {
      this.spinStep(dt)
      return
    }
    if (this.phase !== 'play') return
    if (this.ribbon && !this.inVictory && (this.ribbon.age += dt) >= this.ribbon.span) this.ribbon = undefined
    if (this.rite) {
      this.ritualStep(dt)
      return
    }
    if (this.collapse > 0) {
      this.time += dt
      this.duel.impact = Math.max(0, this.duel.impact - dt * 3.4)
      this.duel.contactFlash = 0
      this.collapse = Math.max(0, this.collapse - dt)
      if (!this.collapse) this.phase = 'lost'
      return
    }
    if (!this.hot && this.finesse.closeUp && this.finesse.study && !this.finesse.still) dt *= 0.36
    dt *= this.finesse.slow > 0 ? 0.64 : 1
    if (this.clutch?.victim === 'hero') {
      this.clutch.cooldown = Math.max(0, (this.clutch.cooldown ?? 0) - dt)
      if (c.dodge && !this.clutch.holding) struggle(this)
      this.clutch.holding = !!c.dodge
      c = inputs()
      this.finesse.clearKeys()
    }
    c = this.finesse.input(this, c, this.stop > 0 ? 0 : dt)
    if (this.stop > 0) {
      this.stop = Math.max(0, this.stop - dt)
      if (c.dodge && !this.duel.executing) this.stop = 0
      else return
    }
    this.time += dt
    this.killsFade = this.killsFade.filter((k) => (k.time += dt) < (k.who.kind === 'king' ? 1.54 : 0.66))
    this.awardAge = Math.max(0, this.awardAge - dt)
    this.clearAge = Math.max(0, this.clearAge - dt)
    if (this.inVictory) {
      this.victoryStep(dt, c)
      c = inputs()
    }
    this.duel.tick(this, dt)
    this.arts.tick(this, dt)
    if (c.lock || c.cycle) {
      if (!c.cycle && this.duel.lock) this.duel.lock = undefined
      else if (this.hot) this.duel.select(this, c.cycle)
    }
    if (this.floor !== 0 && !this.victorious && !this.inVictory) this.elapsed += dt
    this.age += dt
    this.warningTime -= dt
    this.messageTime -= dt
    const chest = this.room.chest
    if (chest) {
      const old = chest.age
      chest.age += dt
      if (this.cache && old < 0.68 && chest.age >= 0.68) {
        this.phase = 'choose'
        this.saveRun()
        return
      }
    }
    for (const l of this.room.loot) l.age += dt
    this.lightning = this.lightning.filter((b) => (b.life -= dt) > 0)
    if (c.use && this.vulnerable) {
      this.finesse.consumed('use')
      this.execute()
      return
    }
    if (c.shard && this.canCharge && this.duel.ready && !this.roll) {
      this.duel.begin('nail', 0.39, 0.1, 0.31, '恶兆囚具')
      this.sound.fx('draw')
    }
    if (c.drink) this.duel.queuedDrink = 0.2
    this.drinkCD = Math.max(0, this.drinkCD - dt)
    if (c.use && this.prompt && !this.roll && (!this.hot || this.duel.ready)) {
      this.finesse.consumed('use')
      this.use()
      return
    }
    if (this.clutch?.victim !== 'hero' && advancePlayer(this, dt, c)) return
    if (this.clutch?.victim === 'hero') this.shake = Math.max(0, this.shake - dt * 1.16)
    // Let the blade stay embedded before the enemy falls or a new wave appears.
    if (this.duel.executing && this.duel.age < this.duel.contact) {
      const e = this.duel.executing
      e.flash = Math.max(0, e.flash - dt)
      e.stun = Math.max(0, e.stun - dt)
      const fading = this.killsFade.find((k) => k.who === e)
      if (fading) fading.time = 0
      return
    }
    if (this.hot) {
      if (this.nextWave > 0) {
        this.nextWave = Math.max(0, this.nextWave - dt)
        if (!this.nextWave) startWave(this)
      } else if (this.enemies.some((e) => e.hp > 0)) enemiesTurn(this, dt)
    }
    if (this.hp <= 0) return
    const flying = this.shots
    // A kill or phase change retires this volley, including contacts
    // later in the same substep. Never process or restore retired shots.
    const remaining = flying.filter((b) => this.shots === flying && travel(this, b, dt))
    if (this.shots === flying) this.shots = remaining
    this.enemies = this.enemies.filter((e) => e.hp > 0)
    this.room.blocks = this.blocks.filter((b) => b.hp > 0)
    if (this.hp <= 0) return
    if (this.hot && !this.nextWave && !this.enemies.length &&
      !(this.duel.executing && this.specialLayout && this.room.local?.target)) this.clear()
    this.collect(dt)
  }
}
