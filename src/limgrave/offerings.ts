import { artOf, forge, relicWeapon, specOf, type Relic, type Weapon } from './arsenal.ts'
import { ashes, compatible, currentAsh, nativeAsh, type Ash } from './ashes.ts'
import { charms, freeCharm, ownsCharm, regionalCharms, type Charm } from './covenant.ts'
import { builds } from './builds.ts'
import { random } from './routes.ts'
import { armOf, skillCost } from './tempering.ts'
import type { Run } from './game.ts'

type Arm = Relic | 'blade'
export type Choice =
  | { kind: 'weapon'; id: Arm }
  | { kind: 'stone'; id: 'regular' | 'somber' | 'arc' }
  | { kind: 'ash'; id: Ash }
  | { kind: 'charm'; id: Charm }

export const choiceWeapon = (id: Arm): Weapon =>
  id === 'blade' ? forge('blade', false) : relicWeapon(id, false)
const same = (a: Choice, b: Choice) => a.kind === b.kind && a.id === b.id

// An abandoned weapon remains a real object in its room. A rejected vault
// option, by contrast, is no longer reserved once the player makes a choice.
export function freeArm(g: Run, id: string) {
  return armOf(g.weapon) !== id && !g.rooms.some(r =>
    (r.store?.arm === id && !r.store.sold.includes('weapon')) ||
    (r.chest?.prize === id && !r.chest.blessed) ||
    r.loot.some(o => armOf(o.item) === id))
}
export const localArms: Arm[] = ['blade', 'claymore', 'spear', 'reduvia', 'fang', 'mercy', 'claws', 'halberd']
function pool(g: Run): Choice[] {
  const w = g.weapon
  const list: Choice[] = []
  for (const id of Object.keys(ashes) as Ash[]) {
    if (compatible(w, id) && nativeAsh(w) !== id && !g.path.ashes.includes(id))
      list.push({ kind: 'ash', id })
  }
  for (const id of regionalCharms) {
    if (!freeCharm(g, id)) continue
    if (id === 'roar' && currentAsh(w) !== 'roar' && !(compatible(w, 'roar') && g.path.ashes.includes('roar'))) continue
    if ((id === 'hatchet' || id === 'twin') && w.kind !== 'blade') continue
    if (id === 'dancer' && g.equip.mass >= 11.25) continue
    list.push({ kind: 'charm', id })
  }
  for (const id of localArms) {
    if (g.layer < 2 && (id === 'mercy' || id === 'claws')) continue
    if (freeArm(g, id)) list.push({ kind: 'weapon', id })
  }
  // A fixed arm and a nearly complete collection can leave fewer than
  // three unreserved options. Only fill the empty slots with consumables.
  // Always leave a way to keep the player's current weapon. Don't force
  // three swaps when all eligible talismans are on the map or in the bag.
  let keep = list.filter(c => c.kind !== 'weapon').length
  const missing = list.some(c => c.kind === 'weapon') ? 2 : 3
  for (const id of ['somber', 'regular', 'arc'] as const) {
    if (keep >= missing) break
    keep++
    list.push({ kind: 'stone', id })
  }
  return list
}

function match(g: Run, c: Choice) {
  if (c.kind === 'stone') return
  const w = g.weapon
  const art = currentAsh(w) ?? 'default'
  return builds.filter(b => {
    if (c.kind === 'weapon') return b.weapon === c.id
    if (b.weapon !== armOf(w)) return false
    return c.kind === 'ash' ? b.ash === c.id : b.charms.includes(c.id)
  }).map(b => {
    const active = c.kind === 'charm' && b.ash === art
    const owned = b.charms.filter(k => ownsCharm(g, k)).length
    const known = b.ash !== 'default' && g.path.ashes.includes(b.ash)
    return { b, score: 1 + (active ? 4 : 0) + 2 * owned + Number(known) }
  }).sort((a, b) => b.score - a.score)[0]
}
function weight(g: Run, c: Choice) {
  const recipe = match(g, c)
  // Any weapon can make a different build viable. Prefer a missing ingredient
  // to a second unrelated technique, but leave a chance to pivot.
  if (c.kind === 'weapon') return recipe ? 2 + recipe.score : 1
  if (c.kind === 'charm' && c.id === 'roar') return 15
  return recipe ? 3 + 2 * recipe.score : 1
}
export function canRefresh(g: Run) {
  return pool(g).some(c => !g.choices.some(k => same(k, c)))
}
export function drawEquipment(g: Run): Choice[] {
  const available = pool(g)
  const rng = random(g.room.seed ^ 0x61722c55 ^ Math.imul(g.rerollCost, 0x5f2373))
  const result: Choice[] = []
  function take(kind?: Choice['kind']) {
    const options = available.filter(c => !kind || c.kind === kind)
    if (!options.length) return
    const fresh = options.filter(c => !g.choices.some(k => same(c, k)))
    const items = fresh.length ? fresh : options
    const weights = items.map(c => weight(g, c))
    let roll = rng() * weights.reduce((a, b) => a + b, 0)
    const selected = items.find((_, i) => (roll -= weights[i]) < 0) ?? items[0]
    result.push(selected)
    available.splice(available.indexOf(selected), 1)
  }
  const hasAsh = available.some(c => c.kind === 'ash')
  take(hasAsh ? 'ash' : 'charm')
  if (!result.length) take('stone')
  take('charm')
  if (result.length < 2) take('stone')
  take('weapon')
  while (result.length < 3 && available.length) take()
  return result
}
export function validEquipment(g: Run, saved: unknown): saved is Choice[] {
  const available = pool(g)
  return Array.isArray(saved) && saved.length === Math.min(3, available.length) &&
    saved.length > 0 && saved.every((c, i) => c && available.some(v => same(c, v)) &&
      saved.findIndex(k => same(k, c)) === i)
}
export function describeChoice(g: Run, c: Choice) {
  if (c.kind === 'stone') {
    const n = Math.max(1, g.layer)
    const name = c.id === 'arc' ? '卢恩弯弧' : (c.id === 'regular' ? '锻造石' : '失色锻造石') + '【' + n + '】'
    const info = c.id === 'arc' ? '启用已装备的大卢恩。' : c.id === 'regular' ? '普通武器强化材料。' : '特殊武器强化材料。'
    return { name, info, synergy: '保留当前装备', note: '收入行囊 × ' + (c.id === 'regular' ? 6 : 1) }
  }
  const recipe = match(g, c)?.b
  const hint = recipe ? recipe.name + ' · ' + (c.kind === 'charm'
    ? (recipe.ash === 'default' ? artOf(choiceWeapon(recipe.weapon)) : ashes[recipe.ash].name)
    : charms[recipe.charms.find(k => ownsCharm(g, k)) ?? recipe.charms[0]][0]) : ''
  if (c.kind === 'ash') {
    const a = ashes[c.id]
    return { name: a.name, info: a.info, synergy: hint || '适配' + g.spec.name,
      note: '替换' + artOf(g.weapon) + ' · 专注 ' + skillCost(g, { ...g.weapon, ash: c.id }) }
  }
  if (c.kind === 'charm') {
    const [name, info] = charms[c.id]
    return { name, info, synergy: hint || (c.id === 'hammerSeal' ? '对付举盾骑士' : '可在赐福更换'),
      note: g.path.charms.length < g.slots ? '空栏自动装备' : '收入皮袋 · 赐福换装' }
  }
  const weapon = choiceWeapon(c.id)
  const { name, info } = specOf(weapon)
  return { name, info, synergy: hint || artOf(weapon), note: '立即换装 · 旧武器留在原地' }
}
