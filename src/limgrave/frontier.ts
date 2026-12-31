import { place, random } from './routes.ts'
import { freeArm } from './offerings.ts'
import { specialFloor } from './labyrinth.ts'
import { prisoner } from './gaol.ts'
import { forge, relicWeapon, type Relic, type Weapon } from './arsenal.ts'
import type { Run } from './game.ts'

// Room IDs are stable addresses for saves and scene art. They are not level
// numbers. Each row describes a single connected, independently seeded floor.
export const stages = [
  {
    boss: '大树守卫',
    room: place.moor,
    entry: place.start,
    zone: '宁姆格福',
    tip: '艾雷教堂有赐福，清理引导之始北侧营地可得一把石剑钥匙。',
    rooms: [22, 23, 24, 25, 14, 2, 3, 1],
  },
  {
    boss: '葛瑞克骑士',
    room: place.camp,
    entry: place.gate,
    zone: '关卡前废墟',
    tip: '寻找本层精锐，夺取玛尔基特的囚具。军旗残垣通往骑士。',
    rooms: [26, 27, 28, 29, 30, 31, 32, 4],
  },
  {
    boss: '「恶兆妖鬼」玛尔基特',
    room: place.bridge,
    entry: place.shack,
    zone: '风暴山丘',
    tip: '过山崖或断桥，在通城隧道整备。囚具只在前半场有效。',
    rooms: [15, 33, 34, 35, 36, 37, 38, 5, 6],
  },
  {
    boss: '地下树灵',
    room: place.depths,
    entry: place.split,
    zone: '史东薇尔城下层',
    tip: '从正门闯过弩炮或走断崖侧路。沿地下水路追踪树灵。',
    rooms: [7, 8, 9, 16, 18, 19, 39, 40, 41],
  },
  {
    boss: '「接肢」葛瑞克',
    room: place.lens,
    entry: place.stairs,
    zone: '史东薇尔王庭',
    tip: '穿过中庭，沿教堂或储藏室前进。在深处小房间打开升降梯。',
    rooms: [42, 43, 44, 45, 46, 10, 11, 12, 13, 17, 20],
  },
] as const
const area = new Map<number, number>()
stages.forEach((s, i) => s.rooms.forEach((id) => area.set(id, i + 1)))
export const stageOf = (id: number) => area.get(id) ?? specialFloor(id)
export const stageLabel = (id: number) => (stageOf(id) ? '1-' + stageOf(id) : '')
export const completed = (g: Run, i: number) => !!g.rooms[stages[i].room].cleared
export const currentStage = (g: Run) => (g.canAdvance ? -1 : (stageOf(g.floor) || g.reached) - 1)
export const chief = (g: Run) =>
  g.boss || g.enemies.find((e) => e.hp > 0 && (e.kind === 'sentry' || e.captain || g.gaolActive))
export const bossTitle = (g: Run) => g.gaolActive ? prisoner(g).name : stages[stageOf(g.floor) - 1]?.boss || ''
export function barrier(g: Run, to: number) {
  if (g.floor === place.yard && to === place.court && !g.shortcut) return '升降梯 · 从内侧开启'
  if (g.floor === place.court && to === place.yard && !g.shortcut) return '升降梯 · 需扳手'
  return ''
}
export const treasureRooms: number[] = [place.vault, place.wagon, place.prison, place.shrine]
export const combatChests: number[] = [place.fire, place.cave, place.rooftop]
// Each cache belongs to a particular district. The gate and the keep
// draw from different stores. The axe is a Remembrance exchange only.
type Find = Exclude<Relic, 'axe'> | 'motor' | 'pistol' | 'bow'
const supplies: Partial<Record<number, readonly Find[]>> = {
  [place.fire]: ['motor', 'claymore', 'reduvia', 'fang'],
  [place.cave]: ['reduvia', 'fang', 'motor'],
  [place.wagon]: ['motor', 'pistol', 'claymore', 'halberd', 'fang'],
  [place.shrine]: ['rapier', 'pistol', 'fang', 'reduvia', 'claymore'],
  [place.prison]: ['mercy', 'claws', 'claymore'],
  [place.rooftop]: ['claws', 'rapier', 'mercy', 'motor'],
  [place.vault]: ['rapier', 'mercy', 'claws', 'halberd'],
}
export function treasure(g: Run): Weapon {
  const r = g.room
  const roll = random(r.seed ^ 0xc5ea7)
  const cache: readonly Find[] = g.layer < 2
    ? ['claymore', 'spear', 'reduvia', 'fang', 'bow']
    : ['claymore', 'spear', 'reduvia', 'fang', 'claws', 'mercy', 'halberd', 'bow']
  const pool = r.special === 'vault' ? cache : supplies[r.id]
  if (!pool) throw Error('No treasure in ' + r.name)
  const held = (id: Find) => g.gear.some((w) => (w.relic ?? w.kind) === id)
  const fresh = pool.filter((id) => freeArm(g, id))
  const spare = pool.filter((id) => !held(id) && !g.rooms.some(o =>
    (o.store?.arm === id && !o.store.sold.includes('weapon')) || (o.chest?.prize === id && !o.chest.blessed)))
  const choices = fresh.length ? fresh : spare.length ? spare : pool
  const item = choices[Math.floor(roll() * choices.length)]
  return item === 'motor' || item === 'pistol' || item === 'bow' ? forge(item) : relicWeapon(item)
}
