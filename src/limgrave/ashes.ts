import type { Relic, Weapon } from './arsenal.ts'

// Share one compatibility table between offers, the grace menu and the actual
// combat resolver. An empty slot always means the weapon's original skill.
type Arm = 'blade' | Relic
const swords: Arm[] = ['blade', 'claymore', 'mercy', 'rapier']
const standard: Arm[] = [...swords, 'spear', 'claws']
const ash = (name: string, fp: number, cooldown: number, weapons: Arm[], info: string) =>
  ({ name, fp, cooldown, weapons, info })

export const ashes = {
  unsheathe: ash('居合', 16, 2.1, ['blade'], '点按快斩，长按架势。轻击横斩、重击纵斩，松开或翻滚取消。'),
  quickstep: ash('碎步', 7, 1.06, standard, '短暂无敌，沿移动方向绕至敌人侧后。趁步战骑士收招，贴近背后可背刺。'),
  stomp: ash('风暴足', 12, 2.75, standard, '踏出一圈风暴，推开周围的小怪并打断起手。'),
  stormBlade: ash('风暴刃', 11, 1.15, swords, '向前挥出一道风刃。可连续施放，贴身时刀身也能命中。'),
  bloody: ash('鲜血斩击', 10, 2.1, swords, '消耗 1 心挥出大范围血刃。只剩 1 心时无法发动。'),
  sacred: ash('神圣刀刃', 17, 5.8, standard, '挥出一道圣光，接下来 6 秒近战附圣，伤害提高 15%。'),
  roar: ash('战吼', 15, 8, ['claymore', 'blade', 'spear'], '8 秒内近战增伤 10%，重击变为前冲猛击，蓄满后冲得更远。'),
  pierce: ash('贯穿', 12, 1.8, [...swords, 'spear'], '踏步突刺，无视盾牌防御，可刺穿同一直线的敌人。'),
  gravity: ash('重力', 16, 3.4, ['blade', 'claymore', 'spear', 'rapier'], '插地释放重力波，把附近的小怪拉到身前，方便接横扫。'),
  stormCaller: ash('唤起风暴', 13, 2.8, ['blade', 'claymore', 'spear'], '挥出环形旋风。收招时再按战技可追加两轮，每轮再耗 5 专注。'),
  assault: ash('风暴袭击', 18, 3.2, ['spear'], '借风跃起向前俯冲，落地时猛刺敌人并震开周围小怪。'),
  wild: ash('盲击', 9, 2.3, ['claymore'], '连续挥击。按轻击继续横扫，重击接劈砍收尾，每次再耗 4 专注。'),
}
export type Ash = keyof typeof ashes
export const configurable = (w: Weapon) =>
  w.kind === 'blade' && standard.includes(w.relic ?? 'blade')
export const compatible = (w: Weapon, k: Ash) =>
  w.kind === 'blade' && Object.hasOwn(ashes, k) && ashes[k].weapons.includes(w.relic ?? 'blade')
export function nativeAsh(w: Weapon): Ash | undefined {
  if (w.kind !== 'blade') return
  if (!w.relic) return 'unsheathe'
  if (w.relic === 'mercy' || w.relic === 'claws') return 'quickstep'
}
export const currentAsh = (w: Weapon): Ash | undefined =>
  w.ash && compatible(w, w.ash) ? w.ash : nativeAsh(w)
export function ashCost(w: Weapon) {
  const k = currentAsh(w)
  return k ? ashes[k].fp : undefined
}
export function ashCooldown(w: Weapon) {
  const k = currentAsh(w)
  if (k) return ashes[k].cooldown
  switch (w.relic) {
    case 'reduvia': return 1.95
    case 'fang': return 3.3
    case 'spear': return 2.5
    case 'claymore': return 2.75
    default: return 4.9
  }
}
