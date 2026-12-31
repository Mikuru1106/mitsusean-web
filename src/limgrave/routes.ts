import { sites, settle, type LocalSite } from './districts.ts'
import { carveFloors, specialBase, specialTypes } from './labyrinth.ts'
import type { Kind } from './arsenal.ts'
import type { PropKind } from '../dungeon/props.ts'

export type Point = { x: number; z: number }
export type Circle = Point & { r: number }
export type Side = 'N' | 'E' | 'S' | 'W'
export type Shape = 'rect' | 'L' | 'T' | 'ring'
export type Role = 'hall' | 'fork' | 'arena' | 'shrine' | 'treasury' | 'boss'
export type Door = Point & { side: Side; to: number }
export type Edge = Point & { side: Side; length: number }
export type Block = Circle & {
  hp: number
  kind: PropKind | 'table' | 'tree' | 'font'
  fixture?: boolean
  tall?: boolean
}
export type Rect = { left: number; right: number; top: number; bottom: number }

export type Terrain = 'keep' | 'meadow' | 'grotto' | 'coast' | 'spire'
export type Room = {
  special?: (typeof specialTypes)[number]
  dormant?: boolean
  terrain: Terrain
  encounter: 'none' | 'wander' | 'den' | 'camp' | 'warden' | 'barrage' | 'ambush' | 'heart'
  id: number
  role: Role
  name: string
  icon: string
  shape: Shape
  seed: number
  col: number
  row: number
  // Half extents from the room centre. Negative Z points north.
  w: number
  h: number
  voids: Rect[]
  edges: Edge[]
  doors: Door[]
  blocks: Block[]
  dressing: Dressing[]
  local?: LocalSite
  scenery?: Point & { w: number; h: number; flip: boolean }
  reward: Kind
  focus: Point
}

export const sides: Side[] = ['N', 'E', 'S', 'W']
export const opposite: Record<Side, Side> = { N: 'S', S: 'N', W: 'E', E: 'W' }
export const normal: Record<Side, Point> = {
  N: { x: 0, z: -1 },
  E: { x: 1, z: 0 },
  S: { x: 0, z: 1 },
  W: { x: -1, z: 0 },
}
export const gateWidth = 3.2
// Fixed footprints are shared with the painted floor and camera-facing
// models. Preserve the lane between the trader, animal and northern door.
export const packDonkey = { x: 4.18, z: -2.24 }
export const leanTo = { x: -3.88, z: -2.98 }
export const woodFire = { x: -2.4, z: -0.66 }
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function dir(x: number, z: number) {
  const d = Math.hypot(x, z) || 1
  return { x: x / d, z: z / d }
}
export const toward = (a: Point, b: Point) => dir(b.x - a.x, b.z - a.z)
export const add = (a: Point, b: Point, s = 1) => ({ x: a.x + b.x * s, z: a.z + b.z * s })
export const dot = (a: Point, b: Point) => a.x * b.x + a.z * b.z
export const turn = (a: Point, t: number) => ({
  x: a.x * Math.cos(t) - a.z * Math.sin(t),
  z: a.z * Math.cos(t) + a.x * Math.sin(t),
})
export const inset = (door: Door, n: number) => add(door, normal[door.side], -n)
export function random(seed: number) {
  let n = seed >>> 0
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let x = Math.imul(n ^ (n >>> 15), 1 | n)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle<T>(items: T[], rand: () => number) {
  const result = items.slice()
  for (let i = result.length - 1; i > 0; i--) {
    const n = Math.floor(rand() * (i + 1))
    ;[result[i], result[n]] = [result[n], result[i]]
  }
  return result
}

export function roomContains(room: Room, x: number, z: number, r = 0) {
  if (Math.abs(x) + r > room.w + 1e-6 || Math.abs(z) + r > room.h + 1e-6) return false
  for (const c of room.voids) {
    const dx = Math.max(0, c.left - x, x - c.right),
      dz = Math.max(0, c.top - z, z - c.bottom)
    if (dx * dx + dz * dz < Math.max(1e-10, r * r - 1e-7)) return false
  }
  return true
}
export function walkable(room: Room, p: Point, r: number) {
  return roomContains(room, p.x, p.z, r) && !room.blocks.some((b) => b.hp > 0 && dist(p, b) < r + b.r - 1e-5)
}
export function move(room: Room, a: Circle, v: Point, length: number) {
  // Do not cross a thin corner on a long roll, lunge or frame stall.
  const steps = Math.ceil(Math.abs(length) / 0.36)
  if (steps > 1) {
    for (let j = 0; j < steps; j++) move(room, a, v, length / steps)
    return
  }
  const ox = a.x,
    oz = a.z
  const test = (x: number, z: number) => {
    if (!roomContains(room, x, z, a.r)) return false
    a.x = x
    a.z = z
    return true
  }
  // Split axes to slide along masonry, then project out of circular furniture.
  test(a.x + v.x * length, a.z)
  test(a.x, a.z + v.z * length)
  for (let i = 0; i < 6; i++) {
    let touched = false
    for (const b of room.blocks) {
      if (b.hp <= 0 || (a.x - b.x) ** 2 + (a.z - b.z) ** 2 >= (b.r + a.r - 1e-6) ** 2) continue
      touched = true
      const d = dist(a, b)
      const n = d ? toward(b, a) : { x: 1, z: 0 }
      const x = b.x + n.x * (a.r + b.r),
        z = b.z + n.z * (a.r + b.r)
      if (!test(x, z)) {
        test(x, a.z)
        test(a.x, z)
      }
    }
    if (!touched && roomContains(room, a.x, a.z, a.r)) return
  }
  // A simultaneous wall/prop constraint has no valid push-out along that
  // normal. Slide along the remaining axis, or keep the last grounded point.
  if (walkable(room, a, a.r)) return
  if (walkable(room, { x: a.x, z: oz }, a.r)) {
    a.z = oz
    return
  }
  if (walkable(room, { x: ox, z: a.z }, a.r)) {
    a.x = ox
    return
  }
  if (walkable(room, { x: ox, z: oz }, a.r)) {
    a.x = ox
    a.z = oz
    return
  }
  // Compatibility with older saves that could stand inside the scenery.
  for (let step = 1; step <= 32; step++)
    for (let n = 0; n < 16; n++) {
      const p = {
        x: ox + Math.cos((n * Math.PI) / 8) * step * 0.095,
        z: oz + Math.sin((n * Math.PI) / 8) * step * 0.095,
      }
      if (walkable(room, p, a.r)) {
        a.x = p.x
        a.z = p.z
        return
      }
    }
}
function segmentDistance(a: Point, b: Point, p: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z)
}
// Ray distance to a permanent obstruction, including the inner sides of
// L/T/ring rooms. The unit vector points away from the wielder. Breakable
// props receive the edge normally. A hit on the near side can't leave a
// ribbon (or a spark) hanging on the far side of a wall.
export type BladeSurface = { hit?: Edge | Block }
export function bladeSpace(
  room: Room, origin: Point, dx: number, dz: number, limit: number, margin = 0.035,
  surface?: BladeSurface,
) {
  let length = limit
  if (surface) surface.hit = undefined
  for (const e of room.edges) {
    const n = normal[e.side]
    const dir = dx * n.x + dz * n.z
    if (dir < 1e-6) continue
    const x = e.x - origin.x,
      z = e.z - origin.z
    const distance = (x * n.x + z * n.z - margin) / dir
    if (distance < 0 || distance >= length) continue
    if (Math.abs(n.x ? z - dz * distance : x - dx * distance) <= e.length * 0.5 + margin) {
      length = distance
      if (surface) surface.hit = e
    }
  }
  for (const o of room.blocks) {
    if (Number.isFinite(o.hp) || o.hp <= 0) continue
    const x = o.x - origin.x,
      z = o.z - origin.z
    const along = dx * x + dz * z
    const radius = o.r + margin
    if (along <= 0 || along >= length + radius) continue
    const lateral = dx * z - dz * x
    const disc = radius * radius - lateral * lateral
    if (disc <= 0) continue
    const distance = Math.max(0, along - Math.sqrt(disc))
    if (distance >= length) continue
    length = distance
    if (surface) surface.hit = o
  }
  return length
}
export function clearPath(room: Room, a: Point, b: Point, r: number, breakable = true) {
  if (room.voids.length) {
    const n = Math.ceil(dist(a, b) * 3)
    for (let i = 1; i < n; i++) {
      const f = i / n
      if (!roomContains(room, a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, r)) return false
    }
  }
  return !room.blocks.some(
    (o) => o.hp > 0 && (breakable || !isFinite(o.hp)) && segmentDistance(a, b, o) < o.r + r - 1e-5,
  )
}

// Eight-way flood with line-of-sight string pulling. Replan only while occluded.
// The goal may be on a doorway or next to a larger actor, so use the closest
// reachable cell if its centre is blocked for the pursuer's radius.
export function pathTo(room: Room, a: Point, b: Point, r: number): Point[] {
  if (clearPath(room, a, b, r) && walkable(room, b, r)) return [b]
  const w = room.w * 2 + 1,
    h = room.h * 2 + 1
  const start = (Math.round(a.z) + room.h) * w + Math.round(a.x) + room.w
  const pos = (i: number) => (i === start ? a : { x: (i % w) - room.w, z: Math.floor(i / w) - room.h })
  const prev = new Int32Array(w * h).fill(-1)
  const open = [start]
  prev[start] = start
  let goal = start,
    best = dist(a, b)
  for (let i = 0; i < open.length; i++) {
    const id = open[i],
      p = pos(id)
    const d = dist(p, b)
    if (d < best) {
      goal = id
      best = d
    }
    if (d < 1.65 && clearPath(room, p, b, r)) {
      goal = id
      break
    }
    for (const delta of [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]) {
      const j = id + delta
      if (prev[j] !== -1) continue
      const q = pos(j)
      if (!walkable(room, q, r) || !clearPath(room, p, q, r)) continue
      open.push(j)
      prev[j] = id
    }
  }
  // Large enemies cannot stand on every tile a player can occupy.
  // In a dead end the nearest cell may be on the wrong side of a column.
  // Prefer a reachable position with sight of the target in this case.
  if (!clearPath(room, pos(goal), b, 0.16, false)) {
    let visible = Infinity
    for (const i of open) {
      const p = pos(i),
        score = dist(p, b) + 0.18 * dist(a, p)
      if (score < visible && clearPath(room, p, b, 0.16, false)) {
        visible = score
        goal = i
      }
    }
  }
  const result: Point[] = []
  for (let i = goal; i !== start; i = prev[i]) result.push(pos(i))
  result.reverse()
  if (walkable(room, b, r) && clearPath(room, pos(goal), b, r)) result.push(b)
  while (result.length > 1 && clearPath(room, a, result[1], r)) result.shift()
  return result
}

// Trace every exposed unit edge (including inner courtyards), then merge
// collinear runs. The same footprint drives tiles, walls, navigation and map.
function perimeter(room: Room) {
  const edges: Edge[] = []
  for (const side of sides) {
    const n = normal[side],
      vertical = n.x !== 0
    const limit = vertical ? room.w : room.h
    const span = vertical ? room.h : room.w
    for (let j = -limit; j <= limit; j++) {
      let start = -span
      for (let i = -span; i <= span; i++) {
        const x = vertical ? j : i + 0.5,
          z = vertical ? i + 0.5 : j
        if (
          i < span &&
          roomContains(room, x - n.x / 2, z - n.z / 2) &&
          !roomContains(room, x + n.x / 2, z + n.z / 2)
        )
          continue
        if (i > start)
          edges.push({
            side,
            x: vertical ? j : (i + start) / 2,
            z: vertical ? (i + start) / 2 : j,
            length: i - start,
          })
        start = i + 1
      }
    }
  }
  return edges
}
function door(room: Room, to: number, side: Side) {
  const n = normal[side]
  const edge = room.edges
    .filter((e) => e.side === side && dot(n, e) === (n.x ? room.w : room.h))
    .sort((a, b) => b.length - a.length)[0]
  room.doors.push({ side, to, x: edge.x, z: edge.z })
}

// The spine and all important landmarks stay connected in every world.
// Side routes and the interior plans are seeded independently of combat.
export const place = {
  home: 0,
  moor: 1,
  cave: 2,
  pier: 3,
  camp: 4,
  spring: 5,
  bridge: 6,
  split: 7,
  siege: 8,
  archive: 9,
  vault: 10,
  rescue: 11,
  court: 12,
  lens: 13,
  elleh: 14,
  shack: 15,
  cliff: 16,
  chapel: 17,
  depths: 18,
  lane: 19,
  tower: 20,
  study: 21,
  start: 22,
  fire: 23,
  tomb: 24,
  woods: 25,
  gate: 26,
  guard: 27,
  carriage: 28,
  wall: 29,
  lake: 30,
  cellar: 31,
  wagon: 32,
  mill: 33,
  wolves: 34,
  pen: 35,
  ford: 36,
  pass: 37,
  shrine: 38,
  sewer: 39,
  prison: 40,
  rooftop: 41,
  stairs: 42,
  yard: 43,
  dining: 44,
  chapelRoad: 45,
  granary: 46,
} as const

export function generate(seed: number, classic = false, regional = !classic, specialLayout = regional && !classic) {
  const rng = random(seed)
  const rooms: Room[] = []
  const river = rng() < 0.5 ? -1 : 1
  const road = rng() < 0.5 ? -1 : 1
  // Independent compass and branch choices keep one floor from disclosing
  // the direction of the next. Geometry and loot retain their own seeds.
  const layout = random(seed ^ 0x492539f6)
  const flip = () => (layout() < 0.5 ? -1 : 1)
  const ridge = flip(),
    fort = flip(),
    courtWing = flip(),
    roofBelow = layout() < 0.46,
    earlyVault = layout() < 0.39,
    earlyCrypt = layout() < 0.4
  const pool = shuffle<Kind>(['disc', 'bow', 'scatter'], rng)
  const make = (
    id: number,
    role: Role,
    name: string,
    col: number,
    row: number,
    w: number,
    h: number,
    terrain: Terrain,
    encounter: Room['encounter'] = 'none',
    shape: Shape = 'rect',
    reward: Kind = 'motor',
  ) => {
    const room: Room = {
      id,
      role,
      name,
      icon: name[0],
      shape,
      seed: Math.floor(rng() * 0x100000000),
      col,
      row,
      w,
      h,
      terrain,
      encounter,
      voids: [],
      edges: [],
      doors: [],
      blocks: [],
      dressing: [],
      reward,
      focus: { x: 0, z: 0 },
    }
    const cut = (left: number, top: number, right: number, bottom: number) =>
      room.voids.push({ left, top, right, bottom })
    if (shape === 'T') {
      cut(-w, 0, -4, h)
      cut(4, 0, w, h)
    }
    if (shape === 'L') {
      const s = rng() < 0.5,
        t = rng() < 0.5
      cut(s ? -w : 4, t ? -h : 3, s ? -4 : w, t ? -3 : h)
    }
    if (shape === 'ring') {
      cut(7 - w, 6 - h, w - 7, h - 6)
      room.focus.z = h - 3
    }
    room.edges = perimeter(room)
    rooms.push(room)
    return room
  }
  const link = (a: Room, b: Room) => {
    const s = sides.find(
      (s) => normal[s].x === Math.sign(b.col - a.col) && normal[s].z === Math.sign(b.row - a.row),
    )!
    door(a, b.id, s)
    door(b, a.id, opposite[s])
  }
  const placeBlock = (room: Room, kind: Block['kind'], x: number, z: number, r: number, hp = Infinity) =>
    room.blocks.push({ kind, x, z, r, hp })
  const height = () => 9 + Math.floor(rng() * 3)
  const hall = make(0, 'hall', '圆桌厅堂', 0, 1, 11, 7, 'keep')
  const moor = make(1, 'boss', '宁姆格福 · 黄金树坡', 0, -3, 15, 11, 'meadow', 'wander')
  const cave = make(
    2,
    'arena',
    '蒙流洞窟',
    river,
    -1,
    12,
    height(),
    'grotto',
    'den',
    rng() < 0.45 ? 'ring' : 'L',
    pool[0],
  )
  const pier = make(3, 'treasury', '蒙流洞窟 · 营火', river, -2, 9, 6, 'grotto')
  const camp = make(4, 'boss', '关卡前废墟', road, -3, 13, 9, 'meadow', 'camp')
  const spring = make(5, 'shrine', '通城隧道', 0, -2, 9, 7, 'grotto')
  const bridge = make(6, 'boss', '通城隧道 · 城前长桥', 0, -3, 10, 8, 'coast', 'warden')
  const split = make(7, 'shrine', '史东薇尔城 · 城门', 0, 0, 11, 7, 'keep', 'none', 'T')
  const siege = make(8, 'arena', '史东薇尔正门', fort, 0, 10, 14, 'keep', 'barrage')
  const archive = make(
    9,
    'arena',
    '城墙塔 · 战鹰栖处',
    -fort,
    -1,
    13,
    height(),
    'coast',
    'ambush',
    'ring',
    pool[1],
  )
  const vault = make(10, 'treasury', '城内储藏室', courtWing, -2, 9, 6, 'keep', 'none', 'rect', pool[2])
  const rescue = make(11, 'treasury', '涅斐丽的小屋', -courtWing, -3, 9, 6, 'keep')
  const court = make(12, 'shrine', '深处小房间', 0, -3, 11, 7, 'keep')
  const lens = make(13, 'boss', '史东薇尔城 · 王庭', 0, -4, 12, 8, 'spire', 'heart')
  const elleh = make(14, 'shrine', '艾雷教堂', -river, 0, 10, 7, 'meadow')
  const shack = make(15, 'fork', '风暴山丘的破屋', 0, 0, 12, 9, 'meadow')
  const cliff = make(16, 'arena', '断崖侧路', -fort, 0, 10, 10, 'coast', 'den', 'L', 'bow')
  const chapel = make(17, 'treasury', '城内教堂', -courtWing, -1, 10, 7, 'keep')
  const depths = make(18, 'boss', '史东薇尔地下', 0, -2, 11, 8, 'grotto', 'den')
  const lane = make(
    19,
    'arena',
    '石墙夹道',
    fort,
    -1,
    11,
    10,
    'keep',
    'den',
    rng() < 0.5 ? 'L' : 'T',
    'scatter',
  )
  const tower = make(20, 'shrine', '宁姆格福神授塔', 0, -5, 9, 7, 'spire')
  const study = make(21, 'treasury', '圆桌厅堂 · 书房', -1, 1, 9, 6, 'keep')

  // Each floor owns a local coordinate frame. No physical door crosses the
  // boundary to another floor. Only using the stair opens a descent.
  const roadRoom = (
    id: number,
    name: string,
    col: number,
    row: number,
    biome: Terrain,
    role: Role = 'arena',
  ) => {
    if (role !== 'arena')
      return make(
        id,
        role,
        name,
        col,
        row,
        10,
        7,
        biome,
        'none',
        'rect',
        pool[id === place.wagon ? 0 : id === place.shrine ? 1 : id === place.prison ? 2 : id % 3],
      )
    const shape = (['L', 'T', 'ring', 'rect'] as const)[Math.floor(rng() * 4)]
    return make(
      id,
      role,
      name,
      col,
      row,
      11 + Math.floor(rng() * 3),
      height(),
      biome,
      'den',
      shape,
      pool[id % 3],
    )
  }
  const start = roadRoom(22, '引导之始', 0, 0, 'meadow', 'fork')
  const fire = roadRoom(23, '废营篝火', 0, -1, 'meadow')
  const tomb = roadRoom(24, '王道墓地', 0, -2, 'meadow')
  const woods = roadRoom(25, '林间小径', -river, -1, 'meadow')
  const gate = roadRoom(26, '亚基尔湖北方', 0, 0, 'meadow', 'shrine')
  const guard = roadRoom(27, '哨兵营地', 0, -1, 'meadow')
  const carriage = roadRoom(28, '荒废车队', road, -1, 'meadow')
  const wall = roadRoom(29, '军旗残垣', road, -2, 'keep')
  const lake = roadRoom(30, '浅滩暗道', road, 0, 'grotto')
  const cellar = roadRoom(31, '地下石室', 0, -2, 'grotto')
  const wagon = roadRoom(32, '辎重库', -road, -1, 'keep', 'treasury')
  const mill = roadRoom(33, '风车遗址', 0, -1, 'meadow')
  const wolves = roadRoom(34, '群狼坡', -ridge, -1, 'meadow')
  const pen = roadRoom(35, '山崖墓窟', -ridge, -2, 'grotto')
  const ford = roadRoom(36, '风暴断桥', ridge, 0, 'coast')
  const pass = roadRoom(37, '悬崖栈道', ridge, -1, 'coast')
  const shrine = roadRoom(38, '隐秘石窟', ridge, -2, 'grotto', 'treasury')
  const sewer = roadRoom(39, '地下水道', 0, -1, 'grotto')
  const prison = roadRoom(40, '囚室', 2 * fort, -1, 'keep', 'treasury')
  const rooftop = roadRoom(41, '鹰巢屋顶', -2 * fort, roofBelow ? 0 : -1, 'coast')
  const stairs = roadRoom(42, '升降机旁', 0, 0, 'keep', 'fork')
  const yard = roadRoom(43, '城堡中庭', 0, -1, 'keep')
  const dining = roadRoom(44, '接客大厅', courtWing, -1, 'keep')
  const chapelRoad = roadRoom(45, '庭院墓道', -courtWing, -2, 'spire')
  const granary = roadRoom(46, '王庭外廊', courtWing, -3, 'keep')
  const path = (...path: Room[]) => path.slice(1).forEach((b, i) => link(path[i], b))
  path(study, hall, start, fire, tomb, moor)
  path(start, elleh, woods, fire, cave, pier)
  // A loop behind the merchant sometimes makes the return trip shorter.
  if (rng() < 0.5) link(pier, tomb)
  path(gate, guard, carriage, wall, camp)
  path(gate, lake, carriage)
  path(wagon, guard, cellar)
  if (rng() < 0.67) link(cellar, wall)
  path(shack, mill, wolves, pen, spring, bridge)
  path(shack, ford, pass, shrine, spring)
  if (rng() < 0.5) link(mill, pass)
  path(split, siege, lane, sewer, depths)
  path(split, cliff, archive, sewer)
  link(lane, prison)
  link(roofBelow ? cliff : archive, rooftop)
  if (earlyVault) {
    vault.row = -1
    dining.row = -2
  }
  if (earlyCrypt) {
    chapelRoad.row = -1
    chapel.row = -2
  }
  path(
    stairs,
    yard,
    ...(earlyCrypt ? [chapelRoad, chapel] : [chapel, chapelRoad]),
    rescue,
    court,
    lens,
    tower,
  )
  path(yard, ...(earlyVault ? [vault, dining] : [dining, vault]), granary, court)
  link(yard, court) // the return lift only operates once opened from the inside
  if (specialLayout) {
    // Existing map IDs stay stable for landmarks, key items and saves.
    // Former static cache rooms are now local patrols, never bonus chests.
    for (const r of [pier, wagon, shrine, prison, vault]) {
      r.role = 'arena'
      r.encounter = 'den'
    }
    pier.name = '蒙流洞窟 · 守卫营地'
    for (let i = 0; i < 5; i++) {
      const region = ['宁姆', '关卡', '风暴', '城下', '王庭'][i]
      const base = specialBase + i * specialTypes.length
      make(base, 'treasury', region + '封印宝库', 0, 0, 9, 7, i < 3 ? 'grotto' : 'keep')
      make(base + 1, 'fork', '流浪商人', 0, 0, 10, 7, i < 3 ? 'meadow' : 'keep')
      make(base + 2, 'arena', region + '封印监牢', 0, 0, 12, 10, i < 3 ? 'coast' : 'spire')
    }
  } else pier.special = 'merchant'
  if (!classic) carveFloors(rooms, link, random, seed)
  if (regional) settle(rooms, seed, random)
  // The table is the hub's central landmark. Wide clear lanes go around both sides.
  placeBlock(hall, 'table', 0, -0.72, 2.74)
  const fixture = footprint
  for (const s of [-1, 1]) {
    for (const z of [-4.42, 4.55]) placeBlock(hall, 'pillar', s * 9.42, z, 0.69)
    placeBlock(moor, 'tree', s * 10.68, s * 6.5, 1.15)
    placeBlock(moor, 'pillar', s * 6.6, -s * 4.36, 0.81)
    placeBlock(bridge, 'pillar', s * 8.34, s * 5.44, 0.67)
    placeBlock(split, 'pillar', s * 5.72, -5.33, 0.77)
    placeBlock(siege, 'pillar', s * 4.78, -3.42, 0.88)
    placeBlock(siege, 'crate', s * 4.15, 0.87, 0.63, 3)
    placeBlock(siege, 'barrel', s * 5.6, 1.73, 0.55, 2)
    placeBlock(vault, 'crate', s * 5, 3.22, 0.65, 3)
    // Leave a full dodge lane between the rear tombs and the living tree.
    // The cypress itself now takes the blow instead of hiding a second pillar.
    if (classic) placeBlock(lens, 'pillar', s * 9.77, -4.73, 0.7)
    else placeBlock(lens, 'tree', s * 10.55, -4.06, 0.76, 54)
    placeBlock(lens, 'pillar', s * 9.77, 4.91, 0.7, classic ? Infinity : 54)
    placeBlock(elleh, 'pillar', s * 6.86, -3.08, 0.82)
    placeBlock(elleh, 'pillar', s * 4.5, 3.86, 0.82)
    placeBlock(shack, 'tree', s * 8, s * 5.93, 0.97)
    placeBlock(chapel, 'pillar', s * 6.37, -2.43, 0.75)
    placeBlock(study, 'pillar', s * 6.22, -3.56, 0.68)
  }
  fixture(hall, -6.93, -3.71, 1.07)
  fixture(hall, 6.66, -4.63, 1.01, true)
  // The fireplace is built into the wall. Seal the chimney breast up to
  // the masonry, including the shallow gaps between the footstones.
  for (const dx of [-1.241, 0, 1.241]) fixture(hall, 6.66 + dx, -6.105, 0.853, true)
  // Keep feet clear of the outer stones as well as the centre of the hearth.
  for (const s of [-1, 1]) {
    fixture(hall, 6.66 + 1.276 * s, -4.94, 0.731, true)
    fixture(hall, -7.04 + 1.02 * s, -3.83, 0.507)
  }
  // The vertical ground axis is shorter on screen. Keep a little more
  // room along it for conversation, while leaving the side aisles clear.
  const resident = (r: Room, x: number, z: number, radius: number) => {
    fixture(r, x, z, radius)
    const depth = 1.51 - radius
    for (const s of [-1, 1]) fixture(r, x, z + s * depth, radius - 0.055)
  }
  resident(hall, -6.04, -2.33, 1.09)
  fixture(hall, -5.15, -1.84, 0.52) // the anvil
  resident(hall, 5.42, -3.04, 0.896)
  for (const room of [spring, court, elleh, tower, gate, split])
    placeBlock(room, 'font', room === tower ? 0 : -2.36, room === tower ? -1.12 : -0.45, 0.91)
  fixture(court, 3.2, 3.62, 0.63)
  // The fallen dragon blocks a shot and provides real cover during the second phase.
  for (const x of [6.66, 8.42]) fixture(lens, x, -4.03, 1.12, true)
  fixture(shack, 4.4, -4.57, 1.43)
  fixture(shack, 2.25, -4.58, 1.15)
  const traders = rooms.filter((r) => r.special === 'merchant')
  for (const room of [...traders, chapel, rescue]) resident(room, 0, -1.12, 0.9)
  fixture(study, 0, -1.12, 0.65)
  resident(elleh, 1.13, -0.76, 0.89)
  resident(shack, 2.45, -1.9, 0.89)
  for (const r of [rescue, vault])
    for (const side of [-1, 1]) for (const dx of [-0.76, 0, 0.76]) fixture(r, 3.92 * side + dx, -2.38, 0.67)
  for (const r of traders) {
    for (const dx of [-1.14, 0, 1.14]) fixture(r, leanTo.x + dx, leanTo.z, 0.82)
    for (const dx of [-0.86, 0, 0.86]) fixture(r, packDonkey.x + dx, packDonkey.z, 0.67)
    fixture(r, woodFire.x, woodFire.z, 0.7)
  }
  placeBlock(siege, 'pillar', 1.4, 4.12, 0.89)
  placeBlock(siege, 'pillar', -1.4, -7.94, 0.91)
  // Shuffle cover independently from the attack patterns. Preserve large clear
  // spaces at thresholds, rewards and the inner turns of narrow passages.
  for (const room of [
    camp,
    cave,
    archive,
    cliff,
    lane,
    ...rooms.filter((r) => r.id >= 22 && r.id < specialBase && r.role === 'arena'),
  ]) {
    const scatter = random(room.seed)
    for (const kind of ['pillar', 'pillar', 'crate', 'barrel', 'crate', 'urn', 'barrel', 'crate'] as const) {
      const r = kind === 'pillar' ? 0.79 : 0.6
      for (let k = 0; k < 60; k++) {
        const x = Math.round((scatter() * 2 - 1) * (room.w - 1.5) * 2) * 0.5
        const z = Math.round((scatter() * 2 - 1) * (room.h - 1.5) * 2) * 0.5
        const p = { x, z }
        if (
          !walkable(room, p, r + 1.06) ||
          dist(p, room.focus) < 3.54 ||
          room.doors.some((d) => dist(d, p) < 3.85) ||
          Math.abs(x) < 1.4 ||
          Math.abs(z) < 1.3
        )
          continue
        placeBlock(room, kind, x, z, r, kind === 'pillar' ? Infinity : kind === 'crate' ? 3 : 2)
        break
      }
    }
  }
  for (const r of rooms) if (!r.dormant) furnish(r, classic)
  return rooms
}

// Precompute the set dressing once, next to the collision map. It must not
// move when destructible props disappear or the room is revisited.
type Dressing = Point & {
  type:
    | 'shelf'
    | 'urn'
    | 'bones'
    | 'books'
    | 'crystals'
    | 'mushrooms'
    | 'tree'
    | 'case'
    | 'bowl'
    | 'grave'
  size: number
  width?: number
  flip?: boolean
}
export function footprint(room: Room, x: number, z: number, r: number, tall = false) {
  room.blocks.push({ x, z, r, kind: 'crate', hp: Infinity, fixture: true, tall })
}
function furnish(r: Room, classic: boolean) {
  const rng = random(r.seed + 52)
  const solid = (x: number, z: number, n: number, tall = false) => footprint(r, x, z, n, tall)
  const decorate = (type: Dressing['type'], x: number, z: number, size: number) => {
    r.dressing.push({ type, x, z, size })
    switch (type) {
      case 'bowl':
        solid(x, z, 0.49)
        break
      case 'case':
        for (const k of [-0.304, 0, 0.304]) solid(x + size * k, z, size * 0.191, true)
        break
      case 'tree':
        solid(x, z, 0.76, true)
        break
      case 'shelf':
        for (const k of [-0.79, 0, 0.79]) solid(x + size * k, z, 0.52 * size)
        break
      case 'urn':
        solid(x, z, 0.56 * size)
        break
      case 'crystals':
        solid(x, z, 0.48 * size)
        break
    }
  }
  const id = r.id
  const grave = (x: number, z: number, size: number, width = 1, flip = false) => {
    r.dressing.push({ type: 'grave', x, z, size, width, flip })
    // Clustered stones are wider than their front-to-back footprint.
    const w = width * size
    for (const k of [-0.338, 0, 0.338]) solid(x + k * w, z - 0.038, w * 0.231)
  }
  if (id === place.lens)
    for (const s of [-1, 1]) {
      grave(s * (s > 0 ? 3.68 : 6.119), classic ? -6.674 : -7.46, s > 0 ? 1.54 : 1.67, 0.96, s < 0)
      grave(s * (s > 0 ? 8.51 : 10.19), classic ? -6.766 : -7.5, 1.24, 1.146, s > 0)
      // Leave enough room between the cypress and headstones for a full dodge.
      for (const z of [-1.72, 1.14, 5.21])
        grave(
          s * (r.w - 0.36 - 0.08 * Math.sin(z)),
          z,
          1.37 + 0.243 * Math.sin(z * 3 + s),
          0.99 + 0.13 * Math.cos(z),
          z * s > 0,
        )
    }
  if (id === place.bridge) for (const s of [-1, 1]) grave(s * 8.32, -4.9, 1.36)
  if (id === place.split) for (const s of [-1, 1]) grave(s * 8.24, -5.86, 1.62, 1.11, s < 0)
  // Give each wing an identifiable silhouette. A landmark can move along a
  // wall, but never into a doorway, the landing, cover or the treasure space.
  const clearSite = (x: number, z: number, w: number) => {
    const p = { x, z }
    return (
      roomContains(r, x, z, Math.min(0.78, w)) &&
      roomContains(r, x - w, z, 0.3) &&
      roomContains(r, x + w, z, 0.3) &&
      r.doors.every((d) => dist(d, p) > 3.1 + w && dist(inset(d, 2.25), p) > 2.27 + w) &&
      dist(p, r.focus) > w + 3.1 &&
      r.blocks.every((b) => b.hp <= 0 || dist(b, p) > b.r + w + 1.03)
    )
  }
  const local = r.local
  if (local) {
    const [width, height] = sites[local.art]
    const direction = r.seed & 1 ? 1 : -1
    // Place against a far wall or return. Three joined feet follow the
    // prop's width. Keep the approach lanes and both door reveals clear.
    for (const scale of [1, 0.84, 0.72]) {
      const w = width * scale,
        h = height * scale
      const z0 = -r.h + 1.22
      const locations: [number, number][] = []
      for (const [x, z] of [
        [r.w * 0.48, z0],
        [r.w - 0.89 - w * 0.5, z0 + 0.46],
        [r.w * 0.28, z0],
        [r.w - 0.9 - w * 0.5, -r.h * 0.44],
        [r.w - 0.94 - w * 0.5, r.h * 0.42],
        [r.w * 0.5, -r.h * 0.62],
        [r.w * 0.6, r.h - 0.99],
      ]) {
        for (const sign of [direction, -direction]) locations.push([x * sign, z])
      }
      if (scale === 0.72) {
        // Narrow wings occasionally put exits opposite the usual sockets.
        // Search the perimeter keeping the same clearance rules.
        for (let i = 0; i < 19; i++) {
          const t = (2 * i) / 18 - 1
          for (const sign of [direction, -direction]) {
            locations.push([t * (r.w - 0.87 - w * 0.5), sign * (r.h - 1.06)])
            locations.push([sign * (r.w - 0.94 - w * 0.5), t * (r.h - 1.22)])
          }
        }
        // Return walls of a T, an L or a ring can still have a free bay
        // even when the four exterior walls are taken up by entrances.
        for (const bay of r.voids) {
          for (let i = 0; i <= 18; i++) {
            const t = i / 18
            const x = bay.left + t * (bay.right - bay.left)
            const z = bay.top + t * (bay.bottom - bay.top)
            locations.push([x, bay.top - 0.87], [x, bay.bottom + 1.04])
            locations.push([bay.left - w * 0.5 - 0.6, z], [bay.right + w * 0.5 + 0.6, z])
          }
        }
      }
      for (const [x, z] of locations) {
        if (!clearSite(x, z, w * 0.49)) continue
        r.scenery = { x, z, w, h, flip: x > 0 }
        for (const k of [-0.294, 0, 0.294]) solid(x + w * k, z, w * 0.19, h > 2)
        break
      }
      if (r.scenery) break
    }
  }
  const settings: Partial<Record<number, Dressing['type'][]>> = {
    [place.start]: ['grave', 'tree'],
    [place.fire]: ['bowl', 'bowl'],
    [place.tomb]: ['grave', 'urn', 'grave', 'grave', 'grave', 'grave'],
    [place.woods]: ['tree', 'tree', 'tree', 'tree'],
    [place.gate]: ['bowl', 'bowl', 'grave', 'grave'],
    [place.guard]: ['bowl', 'urn', 'urn', 'bowl'],
    [place.wall]: ['urn', 'urn', 'bowl', 'bowl'],
    [place.carriage]: ['urn', 'urn', 'bowl', 'urn'],
    [place.lake]: ['crystals', 'crystals', 'crystals', 'crystals'],
    [place.cellar]: ['case', 'case', 'urn', 'urn'],
    [place.wagon]: ['case', 'case', 'shelf', 'shelf'],
    [place.mill]: ['tree', 'grave', 'bowl'],
    [place.wolves]: ['tree', 'tree', 'grave', 'grave'],
    [place.pen]: ['grave', 'grave', 'grave', 'grave'],
    [place.ford]: ['grave', 'tree', 'grave', 'tree'],
    [place.pass]: ['tree', 'bowl', 'bowl'],
    [place.shrine]: ['crystals', 'crystals', 'bowl', 'bowl'],
    [place.sewer]: ['crystals', 'crystals', 'bowl', 'bowl'],
    [place.prison]: ['grave', 'grave', 'urn', 'urn'],
    [place.rooftop]: ['grave', 'tree', 'tree', 'grave'],
    [place.stairs]: ['urn', 'urn', 'case', 'case'],
    [place.yard]: ['urn', 'bowl', 'bowl'],
    [place.dining]: ['case', 'case', 'bowl', 'bowl'],
    [place.chapelRoad]: ['grave', 'urn', 'grave', 'grave', 'grave', 'grave'],
    [place.granary]: ['case', 'urn', 'shelf', 'urn'],
  }
  const furnishings: Dressing['type'][] = r.special === 'vault'
    ? ['bowl', 'bowl', 'case', 'case', 'crystals', 'crystals']
    : r.special === 'gaol'
      ? ['grave', 'grave', 'grave', 'grave', 'bowl', 'bowl']
      : settings[id] ?? []
  const assorted = r.scenery ? furnishings.slice(0, r.local?.art === 'elder' ? 2 : 1) : furnishings
  for (const [j, type] of assorted.entries()) {
    const side = j % 2 ? 1 : -1
    const tall = type === 'tree' || type === 'case'
    const width =
      type === 'case' || type === 'tree'
        ? 1.47
        : type === 'shelf' || type === 'grave'
          ? 1.1
          : tall
            ? 0.94
            : 0.56
    const sizes = {
      tree: 3.73,
      case: 2.49,
      shelf: 0.8,
      grave: 1.56,
      crystals: 1.09,
      urn: 1,
      bowl: 1,
      bones: 1,
      books: 1,
      mushrooms: 1,
    }
    const positions = [
      [r.w * 0.54, -r.h + 1.32],
      [r.w - 0.56 - width, -r.h + 1.67],
      [r.w * 0.37, -r.h + 1.25],
      [r.w - 0.46 - width, -r.h * 0.43],
      [r.w - 0.46 - width, -r.h * 0.17],
      [r.w - 0.49 - width, r.h * 0.37],
      [r.w - 0.42 - width, r.h * 0.62],
      [r.w * 0.54, r.h - 1.27],
    ]
    for (const [n, [u, z]] of positions.entries()) {
      const x = side * u
      if ((tall && n > 4) || !clearSite(x, z, width)) continue
      if (type === 'grave') grave(x, z, 1.38 + rng() * 0.36, 1.07, side < 0)
      else decorate(type, x, z, sizes[type])
      break
    }
  }
  if (id === place.study) {
    for (const x of [-7.22, -4.37, -1.48, 1.48, 4.37, 7.22]) decorate('case', x, -5.53, 3.01)
    for (const z of [-2.77, 0.1, 2.88]) decorate('case', -7.54, z, 2.41)
    // Connect the aisle units along their solid backboards. The gap around
    // the east doorway must also fit a standing character in projection.
    for (let i = 0; i < 10; i++)
      for (const x of [-8.271, -7.54, -6.809]) solid(x, -5.48 + i * 0.838, 0.459, true)
    decorate('case', 7.54, -2.953, 2.36)
    decorate('case', 7.54, 4.121, 2.26)
  }
  if (id === place.home) {
    decorate('case', -4.34, -5.98, 2.82)
    decorate('case', -8.07, -6.18, 2.95)
  }
  for (const s of [-1, 1]) {
    if (id === place.tower) decorate('bowl', s * 6.86, -4.88, 1.52)
    if (id === place.pier && !r.doors.some((d) => Math.hypot(d.x - s * 5.48, d.z + 5.3) < 2.5)) {
      decorate(s < 0 ? 'crystals' : 'mushrooms', s * 5.48, -5.3, s < 0 ? 1.22 : 0.93)
    }
    if (id === place.vault) decorate('case', s * 5.63, -5.46, 2.88)
    if (id === place.chapel || (id === place.elleh && s < 0)) decorate('bowl', s * 3.83, -5.6, 1.52)
    if (id === place.lens && classic) decorate('tree', s * (r.w - 1.7), -5.25, 4.11)
    if (id === place.bridge) decorate('tree', s * 7.62, -6.65, 4.11)
    if (r.terrain === 'meadow')
      for (const z of [-0.8, 0.57]) {
        const x = s * (r.w - 0.95),
          v = z * r.h
        if (
          roomContains(r, x, v, 0.25) &&
          r.doors.every((d) => dist(d, { x, z: v }) > 4.2) &&
          r.blocks.every((b) => dist(b, { x, z: v }) > b.r + (b.kind === 'tree' ? 2.94 : 1.45))
        )
          decorate('tree', x, v, 3.78 + 0.532 * Math.cos(x + v))
      }
    if (
      [
        place.home,
        place.split,
        place.court,
        place.spring,
        place.chapel,
        place.vault,
        place.study,
        place.stairs,
        place.wagon,
        place.prison,
      ].some((n) => id === n)
    ) {
      const x = s * (id === place.home ? 3.07 : 3.36),
        z = -r.h + 1.14
      if (r.blocks.every((b) => dist(b, { x, z }) > 0.32 + b.r)) decorate('bowl', x, z, 1)
    }
  }
  if ((r.terrain === 'keep' && r.id !== 0 && r.id !== 21) || r.terrain === 'grotto') {
    for (const e of r.edges) {
      const n = Math.floor(e.length / (r.local ? 6.9 : 4))
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.48) * e.length) / n - e.length * 0.5
        const v = 0.5 + rng() * 0.27
        const x = e.x + (e.side === 'E' ? -v : e.side === 'W' ? v : u)
        const z = e.z + (e.side === 'N' ? v : e.side === 'S' ? -v : u)
        const p = { x, z }
        if (
          r.doors.some((d) => dist(d, p) < 2.25) ||
          r.blocks.some((b) => dist(b, p) < b.r + 1.1) ||
          !roomContains(r, x, z, 0.36)
        )
          continue
        if (r.special === 'merchant') {
          // Keep the skyline above the awning and the panniers clear. The
          // merchant has swept the loose remains and crystals off his floor.
          if (Math.abs(x) > r.w - 1 && Math.abs(z) > 3.5 && rng() < 0.6)
            decorate('urn', x, z, 0.68 + 0.26 * rng())
          continue
        }
        if (r.local && rng() < 0.27) continue
        const choices =
          r.local && r.terrain === 'keep'
            ? (['bones', 'urn', 'books'] as const)
            : r.id === place.pier
              ? (['urn', 'mushrooms', 'crystals', 'mushrooms'] as const)
              : r.terrain === 'grotto'
                ? (['bones', 'urn', 'crystals', 'mushrooms'] as const)
                : r.id === place.vault || r.id === place.archive
                  ? (['urn', 'books', 'crystals', 'books'] as const)
                  : (['bones', 'urn', 'crystals', 'mushrooms'] as const)
        const kind = choices[Math.floor(rng() * choices.length)]
        if (r.terrain !== 'grotto' && r.shape === 'L' && e.side === 'N' && j % 2 === 0)
          decorate('shelf', x, z - 0.2, 0.7)
        else {
          const size = 0.54 + 0.31 * rng()
          // Loose objects have no collider. Keep their entire base on the
          // visible floor, clear of the crest on a near-facing parapet.
          if (kind === 'bones' || kind === 'books' || kind === 'mushrooms') {
            const step = e.side === 'S' ? 1.19 : 0.57
            const q = { x: x - normal[e.side].x * step, z: z - normal[e.side].z * step }
            if (roomContains(r, q.x, q.z, 0.6) && !r.blocks.some(b => dist(q, b) < b.r + 0.54) &&
                !r.doors.some(d => dist(d, q) < 2.44)) decorate(kind, q.x, q.z, size)
          } else decorate(kind, x, z, size)
        }
      }
    }
  }
}
