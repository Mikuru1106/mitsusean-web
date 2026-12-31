import { stageOf } from './frontier.ts'
import { specialBase } from './labyrinth.ts'
import { isShrine } from './covenant.ts'
import { Run } from './game.ts'
import { unpackStock } from './merchant.ts'
import { forge, weapons, relics, traits, type Weapon, type Kind } from './arsenal.ts'
import { compatible } from './ashes.ts'
import { validEquipment, drawEquipment } from './offerings.ts'
import { place, walkable, footprint } from './routes.ts'
const keys = [
  'seed',
  'floor',
  'previous',
  'checkpoint',
  'elapsed',
  'coins',
  'deaths',
  'hp',
  'focus',
  'flasks',
  'manaFlasks',
  'allotment',
  'reached',
  'kills',
  'perfect',
  'executions',
  'ashEarned',
] as const
const scores = ['dodges', 'ripostes', 'wounds', 'peak', 'strikes', 'boltCount'] as const
const battleScores = [
  'lightCount',
  'heavyCount',
  'chargeCount',
  'blocked',
  'shieldBreaks',
  'backstabs',
  'sips',
] as const
const switches = [
  'recruited',
  'shortcut',
  'nail',
  'charm',
  'manaSelected',
  'melina',
  'redHood',
  'sorcery',
  'victorious',
  'heritage',
  'towerLit',
] as const
export function encode(g: Run) {
  const rooms = g.rooms.map((r) => ({
    unsealed: r.unsealed,
    seen: r.seen,
    lit: r.lit,
    found: r.found,
    revive: r.revive,
    store: r.store,
    cleared: r.cleared,
    chest: r.chest,
    reward: r.reward,
    loot: r.loot,
    drops: r.drops,
    smashed: r.blocks.filter((b) => Number.isFinite(b.hp)).map((b) => [b.x, b.z, b.hp]),
  }))
  const position = { x: g.player.x, z: g.player.z }
  // Commit the lever as soon as it's pulled, even if the player closes mid-spin.
  const pending =
    g.phase === 'spin' && g.selected
      ? { kind: 'spin', index: g.room.loot.indexOf(g.selected), ...position }
      : g.phase === 'choose'
        ? { kind: g.cache ? 'cache' : 'choose', choices: g.choices, cost: g.rerollCost, ...position }
        : undefined
  return JSON.stringify(
    {
      revision: 7,
      regional: g.regional,
      specialLayout: g.specialLayout,
      classic: g.classicLayout,
      path: g.path,
      award: g.inVictory,
      directBossLoot: true,
      lastBlow: g.lastBlow,
      combat: {
        gaol: g.gaolActive,
        stamina: g.stamina,
        dodge: g.dodgeCD,
        blast: g.blastCD,
        drink: g.drinkCD,
        nails: g.nails,
        ally: !!g.ally && g.ally.life > 0,
        allyLife: g.ally?.life,
      },
      pouch: g.pouch,
      position,
      settled: g.phase === 'passage' || g.phase === 'won',
      battle: Object.fromEntries(battleScores.map((k) => [k, g.duel[k]])),
      journey: Object.fromEntries(scores.map((k) => [k, g.finesse[k]])),
      rooms,
      gear: [g.weapon],
      grave: g.grave,
      pending,
      values: Object.fromEntries([...keys, ...switches].map((k) => [k, g[k]])),
    },
    (_k, v) => (v === Infinity ? 'max' : v),
  )
}
function weapon(raw: Weapon) {
  if (!Object.hasOwn(weapons, raw.kind)) throw Error('Unknown weapon')
  const w = forge(raw.kind as Kind)
  if (w.kind === 'blade' && raw.relic && Object.hasOwn(relics, raw.relic)) w.relic = raw.relic
  for (const k of ['level', 'stock', 'ammo', 'strikes', 'drain', 'leech'] as const)
    if (typeof raw[k] === 'number' && raw[k] >= 0) w[k] = raw[k]
  if (raw.ash && compatible(w, raw.ash)) w.ash = raw.ash
  if (raw.uncocked && weapons[w.kind].clip) w.uncocked = true
  w.sealed = !!raw.sealed
  w.traits = raw.traits.filter((k) => Object.hasOwn(traits, k))
  return w
}
export function resume(g: Run, serialized: string) {
  const a = JSON.parse(serialized, (k, value) => (k === 'stock' && value === 'max' ? Infinity : value))
  if (
    ![3, 4, 5, 6, 7].includes(a.revision) ||
    !Array.isArray(a.rooms) ||
    a.values.seed !== g.seed ||
    !Array.isArray(a.gear) ||
    ![1, 2].includes(a.gear.length)
  )
    throw Error('Invalid journey')
  // The two hub rooms have stable entrances and furnishings. A save that has
  // never left the hub can adopt the new floors without moving any discoveries.
  const hub = (id: number) => id === place.home || id === place.study
  const upgrade =
    a.rooms.length === specialBase &&
    hub(a.values.floor) &&
    a.values.reached === 1 &&
    !a.grave &&
    !a.rooms.some((r: { seen: boolean }, i: number) => !hub(i) && r.seen)
  const classic = !upgrade && (a.revision < 5 || !!a.classic)
  const regional = upgrade || (a.revision >= 6 && !!a.regional && !classic)
  const specialLayout = upgrade || (regional && a.specialLayout === true)
  if (classic !== g.classicLayout || regional !== g.regional || specialLayout !== g.specialLayout)
    g.restoreLayout(classic, regional, specialLayout)
  if (!upgrade && a.rooms.length !== g.rooms.length) throw Error('Invalid layout')
  for (const k of keys) if (Number.isFinite(a.values[k])) g[k] = a.values[k]
  for (const k of switches) g[k] = !!a.values[k]
  for (const type of ['regular', 'somber'] as const) {
    g.pouch[type] = g.pouch[type].map((n, i) => {
      const v = a.pouch?.[type]?.[i]
      return Number.isSafeInteger(v) && v >= 0 ? v : n
    })
  }
  if (
    !g.rooms[g.floor] ||
    g.rooms[g.floor].dormant ||
    !Number.isInteger(g.reached) ||
    g.reached < 1 ||
    g.reached > 5 ||
    !g.rooms[g.checkpoint] ||
    (a.gear.length === 2 && ![0, 1].includes(a.values.slot ?? 0))
  )
    throw Error('Invalid location')
  if (a.battle)
    for (const k of battleScores) {
      if (Number.isSafeInteger(a.battle[k]) && a.battle[k] >= 0) g.duel[k] = a.battle[k]
    }
  if (a.journey) {
    for (const k of scores)
      if (Number.isSafeInteger(a.journey[k]) && a.journey[k] >= 0) g.finesse[k] = a.journey[k]
  }
  for (const r of g.rooms) {
    if (upgrade && !hub(r.id)) continue
    const saved = a.rooms[r.id]
    if (r.special === 'vault') r.unsealed = !!saved.unsealed
    r.seen = !!saved.seen
    if (r.special === 'merchant') r.store = unpackStock(saved.store)
    r.lit = r.role === 'hall' || (isShrine(r) && (a.revision === 3 ? r.seen : !!saved.lit))
    r.found = !!saved.found
    r.revive = !!saved.revive && r.role === 'arena' && !!saved.cleared
    r.cleared = !!saved.cleared
    r.chest = r.role === 'boss' ? undefined : saved.chest
    if (r.chest?.cacheWeapon) r.chest.cacheWeapon = weapon(r.chest.cacheWeapon)
    if (r.chest) footprint(r, r.chest.x, r.chest.z, 0.694)
    if (Object.hasOwn(weapons, saved.reward)) r.reward = saved.reward
    r.loot = saved.loot
    r.drops = saved.drops
    for (const o of r.loot) {
      o.item = weapon(o.item)
      // Preserve items already on the ground in older games as ordinary pickups.
      if (r.role === 'boss') o.reward = false
    }
    const blocks = saved.smashed as number[][]
    r.blocks = r.blocks.filter((b) => {
      if (!Number.isFinite(b.hp)) return true
      const found = blocks.find(([x, z]) => b.x === x && b.z === z)
      if (!found) return false
      b.hp = found[2]
      return b.hp > 0
    })
  }
  if (a.grave) {
    if (!Number.isInteger(a.grave.floor) || !g.rooms[a.grave.floor] || !Number.isSafeInteger(a.grave.coins) ||
      !Number.isFinite(a.grave.x) || !Number.isFinite(a.grave.z)) throw Error('Invalid rune marker')
    g.placeRunes(a.grave.floor, a.grave.coins, a.grave)
  }
  // Old saves had a second hand. Keep the weapon in use and leave the
  // other one within reach at the round table, including its forge level.
  const active = a.gear.length === 2 ? a.values.slot ?? 0 : 0
  g.gear = [weapon(a.gear[active])]
  if (a.gear.length === 2) {
    const hall = g.rooms[place.home]
    const item = weapon(a.gear[1 - active])
    item.sealed = true
    const spot = [-3.25, 3.25, -5.5, 5.5]
      .map((x) => ({ x, z: 3.3 }))
      .find((p) => walkable(hall, p, 0.51) && hall.loot.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 1.8))
      ?? { x: -3.25, z: 5.35 }
    hall.loot.push({ ...spot, from: spot, age: 0.62, item, reward: false })
  }
  if (a.revision === 3) {
    // Retain points the legacy game already granted. Old seeds live in
    // Profile.ash and continue to pay the exact same permanent upgrades.
    if (g.melina) g.path.vigor = 1
    if (g.charm) g.path.charms = ['tree']
    if (g.redHood) g.path.strength = 1
    if (g.towerLit) g.path.arcs++
    g.path.memories = Number(!!a.rooms[place.lens].chest?.open)
  } else g.path.load(a.path ?? {}, g)
  // A technique belongs to this run. Dropped arms remember their individual
  // settings, but an old or corrupt save cannot introduce an unearned ash.
  for (const w of [g.weapon, ...g.rooms.flatMap(r => r.loot.map(o => o.item))])
    if (w.ash && !g.path.ashes.includes(w.ash)) delete w.ash
  if (!a.directBossLoot) {
    // Old journeys granted the Remembrance on opening Godrick's chest.
    // An opened chest means it was already awarded, possibly even spent.
    if (g.victorious && g.rooms[place.lens].cleared && !a.rooms[place.lens].chest?.open) {
      g.path.memories++
      g.path.exchanged = false
    }
    // Keep all previously earned seeds and flask upgrades. Picking from
    // any of the old saplings counts as this journey's one find.
    if ([place.woods, place.wagon, place.prison, place.chapelRoad, place.rooftop].some(id => a.rooms[id].found))
      g.rooms[place.ford].found = true
  }
  // Retired sites in earlier saves resolve to the nearest previously lit
  // floor. Never silently discover a new grace or discard the run.
  if (!g.rooms[g.checkpoint].lit) {
    const layer = stageOf(g.checkpoint)
    g.checkpoint = g.rooms.filter(r => r.lit && stageOf(r.id) <= layer)
      .sort((a, b) => stageOf(b.id) - stageOf(a.id))[0]?.id ?? place.home
  }
  g.allotment = Math.min(g.path.total, Math.max(0, g.allotment))
  g.hp = Math.min(g.hp, g.max)
  g.focus = Math.min(g.focus, g.maxFocus)
  g.lastBlow = typeof a.lastBlow === 'string' ? a.lastBlow : ''
  if (g.hp <= 0) {
    g.phase = 'lost'
    g.path.active = false
  } else {
    const floor = g.floor
    if (floor === place.lens && a.combat?.ally && g.recruited) g.path.sign = true
    g.travelTo(floor, g.previous, true)
    if (a.combat?.gaol) g.enterGaol(true)
    g.finishInterruptedVictory(a.award === true)
    // Restart only the enemy formation at the entrance. Reopening the page
    // never simulates a rest, kills the player or changes their checkpoint.
    const battle = a.combat
    if (battle) {
      for (const [k, v, limit] of [
        ['stamina', battle.stamina, g.maxStamina],
        ['dodgeCD', battle.dodge, 2],
        ['drinkCD', battle.drink, 5],
        ['blastCD', battle.blast, 8],
        ['nails', battle.nails, g.nails],
      ] as const)
        if (Number.isFinite(v)) g[k] = Math.min(limit, Math.max(0, v))
      if (g.ally && Number.isFinite(battle.allyLife)) g.ally.life = Math.min(g.ally.life, battle.allyLife)
    }
    if (g.hot) {
      g.safe = 1.34
      g.say('回到交战入口 · 消耗与失落的卢恩均已保留', 2.86)
      return
    }
    if (
      a.position &&
      Number.isFinite(a.position.x) &&
      Number.isFinite(a.position.z) &&
      walkable(g.room, a.position, g.player.r)
    ) {
      g.player.x = a.position.x
      g.player.z = a.position.z
    }
    if (!walkable(g.room, g.player, g.player.r)) throw Error('Invalid checkpoint')
    if (a.settled && g.room.role === 'boss' && g.room.cleared && !g.inVictory) {
      if (g.canDescend) g.phase = 'passage'
      else if (g.victorious) g.phase = 'won'
      return
    }
    g.say('继续旅程 · ' + g.room.name, 2.36)
    const p = a.pending
    if (!p || g.hot) return
    if (p.kind === 'cache' && g.cache) {
      g.phase = 'choose'
      return
    }
    if (Number.isFinite(p.x) && Number.isFinite(p.z) && walkable(g.room, p, g.player.r)) {
      g.player.x = p.x
      g.player.z = p.z
    }
    if (p.kind === 'spin' && Number.isInteger(p.index)) {
      const picked = g.room.loot[p.index]
      if (picked && !picked.item.sealed) {
        g.selected = picked
        g.phase = 'pickup'
        // A room's reward and seed uniquely determine its result. Only the animation repeats.
        g.spin()
      }
    } else if (
      p.kind === 'choose' &&
      ((g.specialLayout && g.room.local?.target && g.room.cleared) ||
        (!g.specialLayout && g.room.chest?.open && !g.room.chest.blessed)) &&
      Number.isSafeInteger(p.cost) &&
      p.cost >= 6 &&
      (p.cost - 6) % 4 === 0
    ) {
      // Migrate an unfinished pre-4.6 draw for free. Never reactivate the
      // retired passives. A current draw must survive reload in the same order.
      g.rerollCost = p.cost
      g.choices = validEquipment(g, p.choices) ? p.choices : drawEquipment(g)
      if (g.choices.length) g.phase = 'choose'
    }
  }
}
