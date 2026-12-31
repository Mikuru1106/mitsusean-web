import type { Run, Chamber } from './game.ts'
import { random, place, dist, add, normal, inset, walkable, type Point, type Door } from './routes.ts'
import { ashes, type Ash } from './ashes.ts'
import { details } from './tempering.ts'
import type { Weapon } from './arsenal.ts'

// Checkpoints, one-time finds and the current life have deliberately separate lifetimes.
export const attributes = {
  vigor: ['生命力', '生命上限 +1', 'heart'],
  mind: ['集中力', '专注上限 +12', 'diamond'],
  force: ['力气', '提高力气补正伤害', 'sword'],
  endurance: ['耐力', '负重上限 +3，精力恢复 +6%', 'dash'],
} as const
export type Attribute = keyof typeof attributes
export const charms = {
  tree: ['黄金树的恩惠', '生命上限 +1，精力上限 +6，负重上限 +2', 'heart', place.moor],
  curved: ['曲剑护符', '格挡后接重击，防御反击伤害 +25%', 'sword', place.camp],
  dagger: ['短剑护符', '处决和背刺伤害 +20%', 'sword', place.depths],
  ritual: ['献斗剑护符', '满生命时伤害提高 15%', 'sword', -1],
  feather: ['红羽七刃剑', '生命不高于三分之一时伤害提高 30%', 'sword', -1],
  dancer: ['蓝色舞娘', '装备实际重量越低，物理增伤越高（最高 18%）', 'dash', -1],
  arsenal: ['众武护符', '武器负重上限增加 6', 'shield', -1],
  crest: ['卡利亚徽章', '战技少耗 5 专注，最低消耗 3', 'diamond', -1],
  crimson: ['红种子护符', '每次喝红瓶多回复 1 格生命', 'heart', -1],
  cerulean: ['蓝琥珀链坠', '专注上限增加 24', 'diamond', -1],
  greatshield: ['大盾护符', '格挡消耗的精力降低 20%', 'shield', -1],
  scarab: ['金色粪金龟', '每击败一个敌人多掉落 1 卢恩', 'star', -1],
  turtle: ['绿龟护符', '精力恢复速度 +18%', 'dash', -1],
  bloodKnife: ['染红凶刀', '处决或背刺拔刀时回复 1 格生命', 'heart', -1],
  blueKnife: ['染蓝凶刀', '处决或背刺拔刀时回复 18 专注', 'diamond', -1],
  hatchet: ['斧护符', '普通满蓄力重击伤害 +15%', 'sword', -1],
  hammerSeal: ['大槌护符', '被敌人正面盾挡时削韧提高 40%', 'shield', -1],
  wing: ['带翼剑徽章', '连续近战命中逐渐提高伤害，停手后衰减', 'sword', -1],
  twin: ['双头剑护符', '普通轻击连段的最后一击伤害 +35%', 'sword', -1],
  roar: ['咆哮链坠', '战吼期间，变招重击伤害 +15%', 'sword', -1],
  amber: ['绿琥珀链坠', '精力上限 +12', 'dash', place.cave],
} as const
export type Charm = keyof typeof charms
// Fixed boss and cave talismans are never rolled. Older talismans remain
// equippable in existing saves, without crossing region boundaries on new runs.
export const regionalCharms: Charm[] = ['bloodKnife', 'hatchet', 'hammerSeal', 'dancer', 'turtle', 'twin', 'roar']
const charmPools = {
  vault: ['dancer', 'twin', 'hatchet'],
  merchant: ['turtle', 'hammerSeal', 'dancer'],
  gaol: ['bloodKnife', 'hatchet', 'roar', 'twin'],
} satisfies Record<string, Charm[]>
export function ownsCharm(g: Run, k: Charm) {
  const id = charms[k][3]
  return id < 0 ? g.path.owned.includes(k) : !!g.rooms[id]?.cleared
}
export function freeCharm(g: Run, k: Charm) {
  return !ownsCharm(g, k) && !g.rooms.some(r =>
    (r.store?.charm === k && !r.store.sold.includes('charm')) ||
    (r.chest?.seal === k && !r.chest.blessed))
}
export function offerCharm(g: Run, source: keyof typeof charmPools): Charm | undefined {
  const local = charmPools[source].filter(k => freeCharm(g, k))
  const pool = local.length ? local : regionalCharms.filter(k => freeCharm(g, k))
  return pool[Math.floor(random(g.room.seed ^ 0x7a115)() * pool.length)]
}
export function awardCharm(g: Run, k: Charm) {
  if (ownsCharm(g, k) || charms[k][3] >= 0) return false
  g.path.owned.push(k)
  if (g.path.charms.length < g.slots) g.path.charms.push(k)
  return true
}
export const isShrine = (r: Chamber) => r.role === 'shrine' && r.id !== place.tower
export const isGrace = (r: Chamber) => r.role === 'hall' || isShrine(r)
export const graces = (g: Run) => g.rooms.filter((r) => isGrace(r) && r.lit)
export const labels = ['ENEMY FELLED', 'GREAT ENEMY FELLED', 'DEMIGOD FELLED']
export const victoryRank = (floor: number) => (floor === place.lens ? 2 : floor === place.bridge ? 1 : 0)
export const victoryLength = (floor: number) => [3.34, 3.87, 4.56][victoryRank(floor)]
export const sunHours = ['清晨', '正午', '夜晚']
export const upgradesAt = [1, 1, 2, 2]
// The two Stormhill routes meet at the tunnel. Only the broken-bridge
// branch has a sapling. Its room id stays fixed across regional variants.
export const seedRooms: number[] = [place.ford]
export const tearRooms: number[] = [place.elleh, place.chapel]
// Transient actions are simulation-clocked. Reloads never return mid-fade.
export type RiteKind =
  | 'seal'
  | 'discover'
  | 'sit'
  | 'stand'
  | 'warp'
  | 'fog'
  | 'summon'
  | 'restore'
  | 'door'
  | 'rise'
  | 'gather'
  | 'return'
export type Rite = {
  kind: RiteKind
  age: number
  span: number
  at: Point
  to: number
  done: boolean
  side?: number
}
export type Ribbon = {
  kind: 'area' | 'item' | 'grace' | 'recover' | 'rune' | 'boss' | 'ally'
  title: string
  detail: string
  mark: string
  age: number
  span: number
  tier: number
  origin?: Point
}
export type Menu =
  | 'root'
  | 'level'
  | 'bottles'
  | 'charms'
  | 'ashes'
  | 'rune'
  | 'time'
  | 'travel'
  | 'legacy'
  | 'remembrance'
  | 'pact'
  | 'next'
export class Covenant {
  vigor = 0
  mind = 0
  force = 0
  endurance = 0
  seeds = 0
  keys = 0
  tears = 0
  bottles = 0
  strength = 0
  hour = 0
  arcs = 0
  memories = 0
  get remembrance() {
    return this.memories > 0
  }
  spendMemory() {
    if (this.memories < 1) return
    this.memories--
    this.exchanged = this.memories === 0
  }
  exchanged = false
  inherited = false
  equipped = false
  active = false
  reserve = true
  entryOpen = false
  sign = false
  ashes: Ash[] = []
  owned: Charm[] = []
  charms: Charm[] = []
  get level() {
    return 1 + this.vigor + this.mind + this.force + this.endurance
  }
  get cost() {
    return 8 + (this.level - 1) * 3 + Math.floor((this.level - 1) ** 2 / 3)
  }
  get total() {
    return 4 + this.bottles
  }
  get seedCost() {
    return upgradesAt[this.bottles]
  }
  get bonus() {
    return Number(this.active && this.equipped)
  }
  inherit(c: Covenant, restored: boolean) {
    for (const k of [
      'vigor',
      'mind',
      'force',
      'endurance',
      'bottles',
      'strength',
      'arcs',
      'seeds',
      'tears',
    ] as const)
      this[k] = c[k]
    this.inherited = restored || c.inherited
    this.equipped = this.inherited && c.equipped
    this.memories = c.memories
  }
  load(data: Partial<Covenant>, g: Run) {
    for (const key of [
      'keys',
      'vigor',
      'mind',
      'force',
      'endurance',
      'seeds',
      'tears',
      'bottles',
      'strength',
      'hour',
      'arcs',
      'memories',
    ] as const) {
      const v = data[key]
      if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) this[key] = v
    }
    this.hour %= sunHours.length
    this.bottles = Math.min(this.bottles, upgradesAt.length)
    this.strength = Math.min(this.strength, 2)
    for (const k of ['exchanged', 'inherited', 'equipped', 'active', 'entryOpen', 'sign'] as const)
      this[k] = !!data[k]
    if (data.memories === undefined && data.remembrance) this.memories = 1
    if (this.memories) this.exchanged = false
    this.reserve = data.reserve !== false
    this.equipped &&= g.towerLit || this.inherited
    this.active &&= this.equipped && g.hp > 0
    if (Array.isArray(data.ashes))
      this.ashes = [...new Set(data.ashes.filter(k => Object.hasOwn(ashes, k)))]
    if (Array.isArray(data.owned))
      this.owned = [...new Set(data.owned.filter(k => Object.hasOwn(charms, k) && charms[k][3] < 0))]
    if (Array.isArray(data.charms))
      this.charms = Array.from(
        new Set(data.charms.filter((k) => Object.hasOwn(charms, k) && ownsCharm(g, k))),
      ).slice(0, g.slots)
  }
  pack(g: Run, weapon: Weapon = g.weapon) {
    const mass = details(weapon).mass + (weapon.traits.includes('burden') ? 3 : 0)
    // With one weapon, retain the three starting roll tiers for a dagger,
    // the starting katana and a halberd respectively.
    const max = 18 + this.endurance * 3 + this.bonus * 3 + (this.charms.includes('arsenal') ? 6 : 0) + (this.charms.includes('tree') ? 2 : 0)
    const grade = mass / max < 0.3 ? 0 : mass / max < 0.7 ? 1 : 2
    return {
      mass,
      max,
      grade,
      name: ['轻', '中', '重'][grade],
      cost: [20, 24, 30][grade],
      distance: [1.19, 1, 0.77][grade],
      delay: [-0.046, 0, 0.184][grade],
    }
  }
}
export type Site = Point & { kind: 'seed' | 'tear' | 'sign'; reach: number }
// Spots are chosen on the collision mesh of the generated room, before combat starts.
// No decoration becomes a late obstacle underneath a moving player.
export function findSites(r: Chamber): Site[] {
  const out: Site[] = []
  const gate = r.id === place.court && r.doors.find((d) => d.to === place.lens)
  function mark(kind: Site['kind'], target: Point, reach = 1.74) {
    const candidates: Point[] = []
    for (let x = -r.w + 1.4; x < r.w - 1.25; x += 0.55)
      for (let z = -r.h + 1.4; z < r.h - 1.25; z += 0.55) {
        const p = { x, z }
        if (
          dist(p, r.focus) < (kind === 'seed' ? 4.35 : 1.95) ||
          r.doors.some((d) => dist(d, p) < 2.62) ||
          out.some((t) => dist(t, p) < 3.2) ||
          !walkable(r, p, 0.92) ||
          !walkable(r, { x, z: z + 1.42 }, 0.69)
        )
          continue
        if (
          kind === 'sign' &&
          (!walkable(r, { x: x + 1.71, z: z - 0.32 }, 0.82) ||
            !walkable(r, { x: x - 0.38, z: z + 1.21 }, 0.62))
        )
          continue
        candidates.push(p)
      }
    candidates.sort((a, b) => dist(a, target) - dist(b, target))
    if (candidates[0]) out.push({ ...candidates[0], kind, reach })
  }
  if (seedRooms.includes(r.id)) mark('seed', { x: -4.24, z: 1.94 }, 2.12)
  if (tearRooms.includes(r.id)) mark('tear', { x: 2.6, z: 2.62 }, 1.92)
  if (gate) {
    const n = normal[gate.side]
    const at = add(inset(gate, 2.42), { x: -n.z, z: n.x }, 2.42)
    mark('sign', at, 1.86)
  }
  return out
}
export function visibleSite(g: Run, s: Site) {
  if (s.kind === 'sign') return g.recruited && !g.rooms[place.lens].cleared
  return !g.room.found
}
export function gateKind(g: Run, d: Door) {
  if (g.rooms[d.to].special === 'vault' && !g.rooms[d.to].unsealed) return 'seal'
  if (g.rooms[d.to].role === 'boss' && !g.rooms[d.to].cleared) return 'fog'
  if (g.floor === place.split && d.to === place.siege && !g.path.entryOpen) return 'door'
}
