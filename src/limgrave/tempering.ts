import { relics, specOf, type Kind, type Relic, type Weapon } from './arsenal.ts'
import { ashCost } from './ashes.ts'
import { effectiveRange } from './ballistics.ts'
import type { Run } from './game.ts'

export type Arm = Kind | Relic
export const armOf = (w: Weapon): Arm => w.relic ?? w.kind
// Scaling reads the same two attributes purchased at the round table.
// Non-physical damage is a share of the attack, not an extra damage bonus.
const arm = (
  family: string,
  form: string,
  mass: number,
  guard: number,
  crit: number,
  fp: number,
  str: string,
  dex: string,
  somber = false,
  aspect = '物理',
  share = 0,
) => ({ family, form, mass, guard, crit, fp, str, dex, somber, aspect, share })
export const catalogue: Record<Arm, ReturnType<typeof arm>> = {
  blade: arm('刀', '斩击 / 突刺', 5.5, 42, 100, 16, 'D', 'B'),
  pistol: arm('辉石杖', '魔力', 3, 29, 90, 19, 'E', 'C', false, '魔力', 1),
  motor: arm('弩', '突刺', 4, 32, 90, 16, 'D', 'B'),
  bow: arm('重弩', '突刺', 6.5, 40, 100, 22, 'B', 'D'),
  disc: arm('投刃', '斩击 / 投掷', 3.5, 35, 105, 20, 'E', 'A', false, '雷电', 0.22),
  scatter: arm('大弩', '突刺', 9, 52, 90, 24, 'A', 'E'),
  halberd: arm('戟', '普通 / 突刺', 13.5, 58, 100, 27, 'B', 'D', true, '神圣', 0.34),
  spear: arm('矛', '突刺', 7.5, 44, 100, 14, 'C', 'B'),
  claymore: arm('大剑', '普通 / 斩击', 9, 56, 110, 18, 'A', 'D'),
  reduvia: arm('短剑', '斩击 / 突刺', 2.5, 31, 115, 13, 'E', 'A', true),
  rapier: arm('刺剑', '突刺', 2.5, 37, 125, 22, 'E', 'A'),
  fang: arm('大曲剑', '斩击', 11.5, 52, 105, 21, 'C', 'B', true),
  mercy: arm('短剑', '突刺', 2, 28, 165, 8, 'E', 'A'),
  claws: arm('爪', '斩击', 2, 26, 110, 15, 'D', 'A'),
  axe: arm('大斧', '普通', 11, 62, 100, 29, 'A', 'C', true),
}
export const details = (w: Weapon) => catalogue[armOf(w)]
export const titleOf = (w: Weapon) => specOf(w).name + (w.level ? ' +' + w.level : '')
export const skillCost = (g: Run, w: Weapon) =>
  Math.max(3, (ashCost(w) ?? details(w).fp) - (g.sorcery ? 5 : 0) - (g.path.charms.includes('crest') ? 5 : 0))
export const limitOf = (w: Weapon) => (details(w).somber ? 10 : 25)
const grades: Record<string, number> = { A: 1, B: 0.78, C: 0.55, D: 0.32, E: 0.16 }
// This chapter has one carried arm. Capacity upgrades change the roll
// tier, but only shedding actual weight increases physical attack.
export function dancerBonus(g: Run, w: Weapon) {
  if (!g.path.charms.includes('dancer')) return 0
  return Math.max(0, 0.18 - g.path.pack(g, w).mass * 0.016) * (1 - details(w).share)
}
export function potency(g: Run, w: Weapon) {
  const v = details(w)
  return (
    (g.hp === g.max && g.path.charms.includes('ritual') ? 1.15 : 1) *
    (g.hp * 3 <= g.max && g.path.charms.includes('feather') ? 1.3 : 1) *
    (1 + dancerBonus(g, w)) *
    (1 + w.level * (v.somber ? 0.091 : 0.036)) *
    (1 + g.path.bonus * 0.09 + g.path.force * (0.025 + 0.046 * grades[v.str])) *
    (1 + g.profile.might * (0.043 + 0.065 * grades[v.str]) + g.profile.stride * 0.051 * grades[v.dex]) *
    (1 + Number(w.traits.includes('war')) * 0.28 - Number(w.traits.includes('fracture')) * 0.15)
  )
}
export const ranged = {
  pistol: { pre: 0.246, post: 0.361, cost: 14, base: 4.75, poise: 1.3 },
  motor: { pre: 0.083, post: 0.208, cost: 14, base: 1.94, poise: 0.94 },
  bow: { pre: 0.19, post: 0.196, cost: 21, base: 8.2, poise: 9 },
  disc: { pre: 0.232, post: 0.361, cost: 19, base: 5.32, poise: 5 },
  scatter: { pre: 0.266, post: 0.301, cost: 24, base: 14.1, poise: 16 },
}
export const discSlash = { pre: 0.117, active: 0.154, post: 0.243, cost: 13, reach: 1.88 }
export const recockTime = (w: Weapon) =>
  w.kind === 'motor' ? 0.288 : w.kind === 'bow' ? 0.468 : w.kind === 'scatter' ? 0.786 : 0
// A catalyst is distinct from its memorized spell. This chapter currently
// teaches one basic projectile and its concentrated heavy cast.
export const memorySpell = {
  name: '辉石魔砾',
  focus: 4,
  heavyFocus: 6,
  speed: 16,
  radius: 0.178,
  life: 0.9,
}
export function weaponStats(g: Run, w: Weapon) {
  const v = details(w)
  const r = w.relic ? relics[w.relic] : undefined
  const a = w.kind === 'blade' ? null : ranged[w.kind]
  const scale = r?.scale || 1
  const base = a?.base ?? 8 * (r?.force || 1)
  const attack = base * potency(g, w)
  const disc = w.kind === 'disc'
  const seconds = disc ? discSlash.pre + discSlash.active + discSlash.post :
    a ? a.pre + a.post + recockTime(w) : 0.4 * scale + (w.relic === 'claws' ? 0.132 : Math.max(0.114, 0.138 * Math.sqrt(scale)))
  const haste = Number(w.traits.includes('breeze')) * 0.25
  const interval = a && !disc ? seconds / (1 + haste * 0.91) + 0.044 : seconds / (1 + haste * 0.63)
  return {
    ...v,
    attack,
    volley: attack * (w.kind === 'motor' ? 3 : 1),
    base,
    physical: attack * (1 - v.share),
    special: attack * v.share,
    poise: a?.poise ?? 10 * (r?.poise || 1),
    reach: disc ? discSlash.reach : a ? effectiveRange(w.kind) : 2.27 * (r?.reach || 1),
    interval,
    cost: disc ? discSlash.cost : a?.cost ?? Math.round(15 * (r?.cost || 1)),
    skill: skillCost(g, w),
  }
}
export const newPouch = () => ({
  regular: [2, 0, 0, 0, 0, 0, 0, 0, 0],
  somber: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
})
export function stones(g: Run, tier: number, boss: boolean) {
  const normal = Math.min(7, tier - 1)
  const amount = boss ? 6 : !g.specialLayout ? 4 : g.room.local?.target ? 2 : 1
  g.pouch.regular[normal] += amount
  if (boss) {
    g.pouch.somber[normal]++
    if (tier === 5) {
      g.pouch.regular[8]++
      g.pouch.somber[9]++
    }
  }
  return '锻造石【' + (normal + 1) + '】×' + amount + (boss ? ' · 失色锻造石 ×1' : '')
}
export function upgradePlan(g: Run, w: Weapon) {
  const somber = details(w).somber,
    max = limitOf(w),
    cap = w.level >= max,
    ancient = w.level === max - 1
  const tier = somber ? w.level + 1 : Math.floor(w.level / 3) + 1
  const type: 'somber' | 'regular' = somber ? 'somber' : 'regular'
  const owned = g.pouch[type][tier - 1] || 0
  const amount = somber || ancient ? 1 : 2 * ((w.level % 3) + 1)
  const name = ancient
    ? somber
      ? '古龙岩失色锻造石'
      : '古龙岩锻造石'
    : (somber ? '失色锻造石' : '锻造石') + '【' + tier + '】'
  const price = (somber ? 5 : 2) + Math.floor(w.level * (somber ? 1.38 : 0.44))
  const short = Math.max(0, amount - owned)
  const buy = short * (somber ? 4 : 1)
  const trade = !ancient && !cap && tier <= Math.max(g.reached * 2 - 1, 1)
  const ok = !cap && short === 0 && g.coins >= price
  return { somber, max, cap, ancient, tier, type, owned, amount, name, price, short, buy, trade, ok }
}
