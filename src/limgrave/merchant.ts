import type { Run } from './game.ts'
import { forge, relicWeapon, type Weapon } from './arsenal.ts'
import { offerCharm, ownsCharm, awardCharm, charms, type Charm } from './covenant.ts'
import { freeArm } from './offerings.ts'
import { titleOf } from './tempering.ts'
import { dist, random, walkable } from './routes.ts'
import { near } from './tale.ts'

// Every caravan carries one lot per row. Reserve the two unique wares on
// first visit. Leave, die, rest or reload without drawing a different hand.
const local = ['bow', 'claymore', 'spear', 'reduvia', 'claws', 'mercy', 'halberd', 'fang'] as const
// Continue to honour wares already shown in older journeys.
const arms = [...local, 'motor', 'pistol', 'rapier'] as const
type StockArm = (typeof arms)[number]
export const goods = ['key', 'regular', 'somber', 'weapon', 'charm'] as const
export type Good = (typeof goods)[number]
export type ShopStock = { arm: StockArm; charm?: Charm; sold: Good[] }

export function unpackStock(raw: ShopStock | undefined): ShopStock | undefined {
  if (!raw || !arms.includes(raw.arm) || !Array.isArray(raw.sold)) return
  return {
    arm: raw.arm,
    charm: raw.charm && Object.hasOwn(charms, raw.charm) ? raw.charm : undefined,
    sold: goods.filter(k => raw.sold.includes(k)),
  }
}

export function stockCaravan(g: Run) {
  if (g.room.special !== 'merchant' || g.room.store) return
  const pool = local.filter(k => freeArm(g, k) && (g.layer >= 2 || (k !== 'mercy' && k !== 'claws')))
  const roll = random(g.room.seed ^ 0x1123a3)
  g.room.store = {
    arm: pool[Math.floor(roll() * pool.length)] ?? 'bow',
    charm: offerCharm(g, 'merchant'),
    sold: pool.length ? [] : ['weapon'],
  }
}

function armament(id: StockArm): Weapon {
  return id === 'motor' || id === 'pistol' || id === 'bow' ? forge(id, false) : relicWeapon(id, false)
}

export function catalogue(g: Run) {
  const shelf = g.room.store!
  const weapon = armament(shelf.arm)
  const rng = random(g.room.seed ^ 0x94e70c1)
  const level = Math.max(1, g.layer)
  // A cheap lot at the smith's current tier, or a premium for accessing
  // a stone that the round table doesn't stock yet. No ancient stones.
  const regular = Math.min(8, Math.max(1, level * 2 - 1) + Number(rng() < 0.45))
  const somber = Math.min(9, level * 2 - 1 + Number(rng() < 0.45))
  const price = {
    key: 8 + Math.floor(5 * rng()),
    regular: regular >= level * 2 ? 7 : 5,
    somber: somber >= level * 2 ? 6 : 3,
    weapon: 15 + 3 * level + Math.floor(6 * rng()),
    charm: 12 + 3 * level + Math.floor(6 * rng()),
  }
  const names = {
    key: '石剑钥匙',
    regular: '锻造石【' + regular + '】×6',
    somber: '失色锻造石【' + somber + '】',
    weapon: titleOf(weapon),
    charm: shelf.charm ? charms[shelf.charm][0] : '护符',
  }
  const status = (k: Good) => {
    if (k === 'key' && !g.specialLayout) return '旧地图无需钥匙'
    if (shelf.sold.includes(k)) return '售罄'
    if (k === 'charm') {
      if (!shelf.charm) return '售罄'
      if (ownsCharm(g, shelf.charm)) return '已持有'
    }
    return ''
  }
  return { price, names, regular, somber, weapon, charm: shelf.charm, status }
}

// The old arm needs a clear landing outside the NPC's conversation radius.
// Try the player's side of the fire first, then either side of the camp.
function landing(g: Run) {
  const p = near(g)!
  const sign = g.player.x >= 0 ? 1 : -1
  return [sign * 2, -sign * 2, 0, 3, -3]
    .map(x => ({ x, z: x === 0 ? 2.84 : 1.37 }))
    .find(q => walkable(g.room, q, 0.59) && dist(q, p) > 2.55 &&
      g.room.loot.every(item => dist(q, item) > 1.85))
}

export function trade(g: Run, action: string) {
  const shelf = g.room.store
  if (!shelf || g.phase !== 'shop' || g.room.special !== 'merchant' || near(g)?.role !== 'shop') return
  if (action === 'stock') {
    g.inspectGood = undefined
    return
  }
  const list = catalogue(g)
  const inspect = goods.find(k => action === 'offer-' + k || action === 'inspect-' + k)
  if (inspect && !list.status(inspect)) {
    g.inspectGood = inspect
    g.sound.fx('select')
    return
  }
  const k = g.inspectGood
  if (!k || action !== 'buy-' + k || list.status(k) || g.coins < list.price[k]) return
  let detail = '已放入行囊'
  switch (k) {
    case 'key':
      g.path.keys++
      detail = '持有 ' + g.path.keys + ' 把'
      break
    case 'regular':
      g.pouch.regular[list.regular - 1] += 6
      break
    case 'somber':
      g.pouch.somber[list.somber - 1]++
      break
    case 'charm':
      if (!list.charm || !awardCharm(g, list.charm)) return
      detail = g.path.charms.includes(list.charm) ? '已装备' : '可在赐福装备'
      break
    case 'weapon': {
      const spot = landing(g)
      if (!spot) {
        g.effect = { name: '附近空间不足', detail: '先移开地上的武器', icon: 'sword' }
        g.inspectGood = undefined
        return
      }
      const from = { x: g.player.x, z: g.player.z }
      g.room.loot.push({ ...spot, from, age: 0, item: g.weapon, reward: false })
      g.gear[0] = list.weapon
      g.resetAction()
      detail = '已装备，旧武器留在营火前'
      break
    }
  }
  shelf.sold.push(k)
  g.coins -= list.price[k]
  g.inspectGood = undefined
  g.effect = { name: list.names[k], detail, icon: 'coin' }
  g.sound.fx(k === 'weapon' ? 'equip' : k === 'charm' ? 'keyItem' : 'coin')
  g.saveRun()
}
