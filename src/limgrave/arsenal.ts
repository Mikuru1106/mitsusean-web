import { ashes, currentAsh, type Ash } from './ashes.ts'
import type { Icon } from '../dungeon/art.ts'
import { shuffle } from './routes.ts'

export type Kind = 'pistol' | 'blade' | 'motor' | 'bow' | 'disc' | 'scatter'
type Spec = {
  name: string
  short: string
  icon: Icon
  info: string
  clip: number
  stock: number
  reload: number
  delay: number
  power: number
  hue: number
}
export const weapons: Record<Kind, Spec> = {
  pistol: {
    name: '观星杖',
    short: '短杖',
    icon: 'diamond',
    info: '辉石魔砾消耗 4 专注，蓄势消耗 6。专注耗尽改为近身杖击，按力气和灵巧补正。',
    clip: 0,
    stock: Infinity,
    reload: 0.7,
    delay: 0.21,
    power: 1.72,
    hue: 0x82eeff,
  },
  blade: {
    name: '打刀',
    short: '打刀',
    icon: 'sword',
    info: '横斩、返斩接突刺。每击积累 22 出血，蓄满重击提高积累。',
    clip: 0,
    stock: 0,
    reload: 0,
    delay: 0.43,
    power: 6.2,
    hue: 0x9bfaff,
  },
  motor: {
    name: '滑轮弩',
    short: '连弩',
    icon: 'bow',
    info: '轻击三连发，重击单发。每轮短暂上弦，疾风词条可持续提速。',
    clip: 36,
    stock: 252,
    reload: 1.04,
    delay: 0.143,
    power: 1.27,
    hue: 0xff9746,
  },
  bow: {
    name: '重弩',
    short: '重弩',
    icon: 'bow',
    info: '轻击扣发，重击蓄力增伤。每射一箭需重新上弦。',
    clip: 5,
    stock: 60,
    reload: 0.85,
    delay: 0.32,
    power: 3,
    hue: 0x83cfff,
  },
  disc: {
    name: '流纹圆刃刀',
    short: '飞轮',
    icon: 'disc',
    info: '轻击反手近斩，重击弧线抛出。移动可改变折返路线，绕过盾牌。',
    clip: 0,
    stock: 0,
    reload: 0,
    delay: 0.69,
    power: 5.3,
    hue: 0x72ffe6,
  },
  scatter: {
    name: '壶大炮',
    short: '大炮',
    icon: 'scatter',
    info: '单发大弩箭，直线飞行，后坐和复装时间长。石柱能挡住弩箭。',
    clip: 6,
    stock: 60,
    reload: 0.9,
    delay: 0.51,
    power: 1.3,
    hue: 0xff95bf,
  },
}
export const traits = {
  infinite: ['无底弹袋', '备弹无限，射击后仍需装填。'],
  fang: ['赤牙血契', '持有参战每 4 秒失去 1 心，最低 1 心。每命中 6 次吸回 1 心。'],
  war: ['破阵', '伤害提高 28%。'],
  breeze: ['疾风', '攻速和蓄力速度提高 25%。'],
  spark: ['雷纹', '这把武器每攻击 9 次召一次雷。'],
  frost: ['寒蚀', '命中后减缓敌人移动。'],
  well: ['露滴', '击败敌人有额外几率掉落红露滴。'],
  burden: ['沉铁', '持有时移动速度降低 12%。'],
  fracture: ['裂痕', '伤害降低 15%。'],
}
export type Trait = keyof typeof traits
export type Weapon = {
  kind: Kind
  level: number
  relic?: Relic
  ash?: Ash
  ammo: number
  uncocked?: boolean
  stock: number
  traits: Trait[]
  sealed: boolean
  drain: number
  leech: number
  strikes: number
}
export function forge(kind: Kind, newlyFound = true): Weapon {
  return {
    kind,
    level: 0,
    ammo: weapons[kind].clip,
    stock: weapons[kind].stock,
    traits: [],
    sealed: !newlyFound,
    drain: 0,
    leech: 0,
    strikes: 0,
  }
}
export const relics = {
  halberd: {
    name: '黄金戟',
    short: '战戟',
    art: '黄金树立誓',
    hue: 0xffcf66,
    icon: 4,
    info: '长柄横扫接递枪，物理与神圣混合伤害。',
    scale: 1.2,
    reach: 1.25,
    arc: 1.05,
    force: 1.24,
    poise: 1.36,
    cost: 1.17,
    step: 0.86,
  },
  claymore: {
    name: '君王军大剑',
    short: '大剑',
    art: '箭步（上砍）',
    hue: 0xe5d7a4,
    icon: 5,
    info: '大剑擅长破盾，第三次轻击与蓄力重击横扫身前。',
    scale: 1.22,
    reach: 1.105,
    arc: 1.095,
    force: 1.4,
    poise: 1.56,
    cost: 1.23,
    step: 0.91,
  },
  reduvia: {
    name: '逆刺',
    short: '血刃',
    art: '逆刺血刃',
    hue: 0xff5152,
    icon: 6,
    info: '短刃快攻，每击积累 32 出血。致命一击系数 115%。',
    scale: 0.72,
    reach: 0.74,
    arc: 0.91,
    force: 0.65,
    poise: 0.56,
    cost: 0.68,
    step: 1.16,
  },
  rapier: {
    name: '罗杰尔刺剑',
    short: '刺剑',
    art: '辉剑圆阵',
    hue: 0x83e2ff,
    icon: 7,
    info: '重击连续刺入两次，分摊伤害和削韧。致命一击系数 125%。',
    scale: 0.865,
    reach: 1.15,
    arc: 0.51,
    force: 0.92,
    poise: 0.78,
    cost: 0.86,
    step: 1.23,
  },
  fang: {
    name: '猎犬长牙',
    short: '曲剑',
    art: '猎犬剑技',
    hue: 0xc8c3ff,
    icon: 8,
    info: '大曲剑弧斩，每击积累 36 出血。',
    scale: 1.088,
    reach: 1.12,
    arc: 1.1,
    force: 1.07,
    poise: 1.04,
    cost: 1.14,
    step: 1.09,
  },
  mercy: {
    name: '慈悲短剑',
    short: '慈悲',
    art: '碎步',
    hue: 0xffe5b7,
    icon: 9,
    info: '致命一击系数 165%，擅长背刺和破势处决。',
    scale: 0.74,
    reach: 0.79,
    arc: 0.75,
    force: 0.8,
    poise: 0.86,
    cost: 0.74,
    step: 1.36,
  },
  claws: {
    name: '钩爪',
    short: '钩爪',
    art: '碎步',
    hue: 0xffa299,
    icon: 10,
    info: '成对装备，双爪交替抓击。两爪全中共积累 29 出血。',
    scale: 0.69,
    reach: 0.72,
    arc: 1.17,
    force: 0.635,
    poise: 0.535,
    cost: 0.68,
    step: 1.21,
  },
  spear: {
    name: '长矛',
    short: '长矛',
    art: '突击',
    hue: 0xcddce3,
    icon: 4,
    info: '平刺距离长，横向范围窄。蓄力可挑刺。',
    scale: 1.02,
    reach: 1.29,
    arc: 0.56,
    force: 1.03,
    poise: 1.01,
    cost: 1.04,
    step: 1.1,
  },
  axe: {
    name: '葛瑞克的王斧',
    short: '王斧',
    art: '跪下吧！',
    hue: 0xffad5d,
    icon: 11,
    info: '重斧挥击势沉，蓄力重劈可撼动大盾。',
    scale: 1.39,
    reach: 1.145,
    arc: 1.15,
    force: 1.57,
    poise: 1.82,
    cost: 1.38,
    step: 0.93,
  },
} as const
export type Relic = keyof typeof relics
export const heirlooms = Object.keys(relics) as Relic[]
export function relicWeapon(relic: Relic, fresh = true): Weapon {
  return { ...forge('blade', fresh), relic }
}
export function specOf(w: Pick<Weapon, 'kind' | 'relic'>): Spec {
  if (w.kind !== 'blade' || !w.relic) return weapons[w.kind]
  const r = relics[w.relic]
  return {
    ...weapons.blade,
    name: r.name,
    short: r.short,
    hue: r.hue,
    info: r.info,
    delay: weapons.blade.delay * r.scale,
    power: r.force * weapons.blade.power,
  }
}
export function artOf(w: Weapon) {
  return w.ash ? ashes[w.ash].name : w.relic ? relics[w.relic].art : arts[w.kind]
}
export const weaponFeatures = (w: Weapon) => specOf(w).info
const uniqueSkills: Partial<Record<Kind | Relic, string>> = {
  halberd: '8 秒内你和同伴增伤 22%，各抵消 1 心。重复施放只刷新时间。',
  claymore: '压低重心抵抗普通打断，追加重击上砍，震退小怪。',
  reduvia: '近身刀刃与飞刃可分别命中。再按战技续放，每发消耗专注。',
  rapier: '四把辉剑悬停最多 9 秒，见敌依次射出。重击可追加追刺。',
  fang: '斩后向后跃退，在落地后接重击可突进追斩。',
  spear: '前冲接送枪，分两段命中。按住延长冲刺，碰墙停下。',
  axe: '砸地震击两次，第二震后再按战技追加第三震，收招更慢。',
  motor: '快速射出最多三支穿甲箭，穿透敌人。',
  bow: '发射穿云矢，穿盾削韧并击退小怪。',
  scatter: '发射爆炎弹，落点爆炸并灼烧周围的敌人。',
  disc: '向侧后方滑步绕盾，接一记近身穿刺。',
  pistol: '释放贯穿彗星和两枚追踪辉星。',
}
export function skillDescription(w: Weapon) {
  const k = currentAsh(w)
  return k ? ashes[k].info : uniqueSkills[w.relic ?? w.kind] ?? ''
}

export const symbols: Icon[] = ['star', 'heart', 'diamond', 'bolt']
export type Outcome = { reels: Icon[]; mods: Trait[]; triple: boolean; pair: boolean }
export function spin(kind: Kind, random: () => number): Outcome {
  const reels = Array.from({ length: 3 }, () => symbols[Math.floor(random() * symbols.length)])
  const triple = new Set(reels).size === 1
  const pair = new Set(reels).size === 2
  const pool: Trait[] = ['war', 'breeze', 'spark', 'frost', 'well']
  if (Number.isFinite(weapons[kind].stock) && weapons[kind].stock) pool.push('infinite')
  const good = shuffle(pool, random)
  // Three equal symbols guarantee three distinct blessings. The blood pact
  // is deliberately excluded because its healing comes at a cost.
  const mods = good.slice(0, triple ? 3 : pair ? 2 : 1)
  if (!triple && (!pair || random() < 0.24))
    mods.push(random() < 0.53 ? 'fang' : random() < 0.5 ? 'burden' : 'fracture')
  return { reels, mods, triple, pair }
}

export const upgrades = {
  health: { name: '生命力', icon: 'heart', info: '初始生命上限 +1', cost: [3, 6, 10] },
  might: { name: '力气', icon: 'sword', info: '提升攻击力，力气补正高的武器受益更多', cost: [3, 6, 10] },
  stride: { name: '灵巧', icon: 'dash', info: '翻滚间隔缩短，提升灵巧补正伤害', cost: [2, 5, 8] },
} satisfies Record<string, { name: string; info: string; icon: Icon; cost: number[] }>
export type Upgrade = keyof typeof upgrades
export type Profile = {
  ash: number
  wins: number
  runes: number
  health: number
  might: number
  stride: number
  best: number
}
export const blank = (): Profile => ({ ash: 0, wins: 0, runes: 0, health: 0, might: 0, stride: 0, best: 0 })
export function loadProfile(data: unknown) {
  const profile = blank()
  if (data && typeof data === 'object') {
    for (const key of Object.keys(profile) as (keyof Profile)[]) {
      const value = (data as Profile)[key]
      if (Number.isFinite(value) && value >= 0)
        profile[key] = key === 'best' ? value : Math.min(key in upgrades ? 3 : 999999, Math.floor(value))
    }
  }
  return profile
}

export const arts: Record<Kind, string> = {
  blade: '居合',
  pistol: '贯星',
  motor: '穿甲箭',
  bow: '穿云矢',
  scatter: '爆炎弹',
  disc: '死角一击',
}
