import type { Room } from './routes.ts'

// These addresses form a separate bank after the original 47 landmarks.
// Empty slots are not connected or revealed. Saves keep their room indices
// even when other types fail their independent roll on the same floor.
export const specialBase = 47
export const specialTypes = ['vault', 'merchant', 'gaol'] as const
const chance = { vault: 0.65, merchant: 0.4, gaol: 0.25 }
export const specialFloor = (id: number) =>
  id >= specialBase && id < specialBase + 5 * specialTypes.length
    ? 1 + Math.floor((id - specialBase) / specialTypes.length)
    : 0

// A floor is a self-avoiding orthogonal walk. Landmarks are saved by ID,
// never by grid cell. The search grows off free sockets, backs out of dead
// ends, then offers loops only between physically adjacent rooms.
type Cell = [number, number]
type Step = [child: number, parents: number[], direction?: number]
type Rand = () => number
const steps: Cell[] = [
  [0, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
]
const distance = ([x, y]: Cell, [a, b]: Cell) => Math.abs(x - a) + Math.abs(y - b)
function mix<T>(rand: Rand, list: T[]) {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
type Link = (a: Room, b: Room) => void
export function carveFloors(r: Room[], link: Link, random: (seed: number) => Rand, seed: number) {
  // Keep the entrance to the Roundtable and its library.
  for (const room of r) if (room.id !== 0 && room.id !== 21) room.doors = room.doors.filter((d) => d.to === 0)
  // A nearby lift gives two short wings and a pair of lateral caches.
  // A distant lift makes the king's road a longer loop around a shaft.
  const shortCastle = random(seed ^ 0x715a1427)() < 0.53
  const lowerDetour = random(seed ^ 0x53876a99)() < 0.39
  const plan = (
    floor: number,
    entry: number,
    exit: number,
    chief: number,
    layout: (rand: Rand) => Step[],
    reserved: Cell[] = [],
    special?: (cells: Map<number, Cell>, edges: Cell[], rand: Rand) => void,
  ) => {
    const rand = random(seed ^ Math.imul(floor, 0x5fe619a5))
    const order = layout(rand)
    const cells = new Map<number, Cell>([[entry, [0, 0]]])
    const edges: Cell[] = []
    const used = (q: Cell) =>
      reserved.some((t) => !distance(q, t)) || [...cells.values()].some((t) => !distance(q, t))
    const add = (n: number): boolean => {
      if (n === order.length)
        return (
          floor !== 2 || [...cells.keys()].some((k) => edges.filter((pair) => pair.includes(k)).length >= 3)
        )
      const [id, choices, dir] = order[n]
      for (const parent of mix(rand, choices)) {
        if (edges.filter((e) => e.includes(parent)).length >= (parent === entry && floor === 1 ? 3 : 4))
          continue
        const [x, y] = cells.get(parent)!
        for (const k of dir === undefined ? mix(rand, [0, 1, 2, 3]) : [dir]) {
          const pos: Cell = [x + steps[k][0], y + steps[k][1]]
          if (used(pos) || pos[1] > 1 || Math.abs(pos[0]) > 4) continue
          if (id === exit && floor !== 4 && distance(pos, [0, 0]) < 2) continue
          if (id === chief && pos[1] > -2) continue
          if (id === chief && Math.abs(pos[0]) > 3) continue
          // The gate, the court and the two castle lift shafts have a
          // designated access lane, independent of the random side rooms.
          if (floor === 5 && id === 12 && (pos[0] !== 0 || pos[1] !== (shortCastle ? -2 : -3))) continue
          if (floor === 5 && !shortCastle && pos[0] === 0 && pos[1] === -2) continue
          if (floor === 5 && id === 11 && distance(pos, cells.get(12)!) !== 1) continue
          if (floor === 4 && id === 9 && distance(pos, cells.get(39)!) !== 1) continue
          if (floor === 3 && id === 38 && distance(pos, cells.get(5)!) !== 1) continue
          cells.set(id, pos)
          edges.push([parent, id])
          if (add(n + 1)) return true
          edges.pop()
          cells.delete(id)
        }
      }
      return false
    }
    if (!add(0)) throw Error('No floor plan ' + floor + ' #' + seed)
    special?.(cells, edges, rand)
    const ids = [...cells.keys()]
    const choices: Cell[] = []
    const degree = (n: number) => edges.filter((pair) => pair.includes(n)).length
    for (const i of ids)
      for (const j of ids) {
        if (i >= j || [chief, 20, 8].includes(i) || [chief, 20, 8].includes(j)) continue
        if (distance(cells.get(i)!, cells.get(j)!) !== 1 || edges.some((e) => e.includes(i) && e.includes(j)))
          continue
        if (floor === 1 && [i, j].includes(3) && [i, j].includes(22)) continue
        if (floor === 4 && (i === 7 || j === 7)) continue
        if (floor === 5 && (i === 42 || j === 42)) continue
        if (floor === 5 && (i === 12 || j === 12) && degree(12) >= 4) continue
        choices.push([i, j])
      }
    // A branch off a cleared route should sometimes lead back, sometimes
    // end at the merchant/cache. Dead ends and cycles are both intentional.
    let extra = rand() < 0.38 ? 2 : 1
    for (const [a, b] of mix(rand, choices)) {
      if (!extra) break
      if (degree(a) > 2 || degree(b) > 2) continue
      if (edges.length >= ids.length && rand() < 0.54) continue
      edges.push([a, b])
      extra--
    }
    if (r.length > specialBase) {
      // Place special rooms AFTER every loop has been linked. Each has a
      // single doorway. No key or optional fight can block either boss route.
      const roll = random(seed ^ Math.imul(floor, 0x4af623d9))
      const sockets = random(seed ^ Math.imul(floor, 0x2acf712b))
      const taken = new Set<number>()
      for (const [index, kind] of specialTypes.entries()) {
        const id = specialBase + (floor - 1) * specialTypes.length + index
        if (roll() >= chance[kind]) {
          r[id].dormant = true
          continue
        }
        const options: [number, Cell, number][] = []
        for (const n of ids) {
          if (n === chief || n === 20 || n === 8 || n === 12 || n === 43 || n === 7) continue
          const [x, y] = cells.get(n)!
          for (const [dx, dy] of steps) {
            const spot: Cell = [x + dx, y + dy]
            if (used(spot) || (floor === 5 && spot[0] === 0 && spot[1] === -2)) continue
            const score =
              (taken.has(n) ? 24 : 0) +
              (r[n].role === 'arena' ? 0 : 8) +
              (n === entry ? 8 : 0) +
              (Math.abs(spot[0]) > 4 || spot[1] > 1 ? 5 : 0) +
              degree(n) + sockets() * 3
            options.push([n, spot, score])
          }
        }
        options.sort((a, b) => a[2] - b[2])
        const [parent, spot] = options[0]
        r[id].special = kind
        taken.add(parent)
        cells.set(id, spot)
        edges.push([parent, id])
      }
    }
    for (const [id, [x, y]] of cells) {
      r[id].col = x
      r[id].row = y
    }
    for (const [a, b] of edges) link(r[a], r[b])
  }
  plan(
    1,
    22,
    24,
    1,
    (rand) => {
      const side = rand() < 0.5 ? 1 : 2
      const long = rand() < 0.42
      return [
        [23, [22], 0],
        [14, [22], side],
        [25, long ? [23] : [14, 23]],
        [24, long ? [25] : [23]],
        [1, [24], 0],
        [2, [25, 23, 24]],
        [3, [2]],
      ]
    },
    [
      [0, 1],
      [-1, 1],
    ],
  )
  plan(2, 26, 29, 4, (rand) => {
    const [a, b] = mix(rand, [27, 30])
    const long = rand() < 0.48
    return [
      [a, [26]],
      [b, [26]],
      [28, [a]],
      [31, long ? [28] : [a, b, 28]],
      [29, long ? [31] : [28]],
      [4, [29], 0],
      [32, [b, 27, 31, 28]],
    ]
  })
  // Two approaches to the tunnel, one holding the hidden sanctuary.
  plan(
    3,
    15,
    5,
    6,
    (rand) => {
      const [a, b] = mix(rand, [33, 36])
      const [c, d] = mix(rand, [34, 37])
      return [
        [a, [15]],
        [c, [a]],
        [35, [c]],
        [5, [35]],
        [6, [5], 0],
        [b, [15]],
        [d, [b]],
        [38, [d]],
      ]
    },
    [],
    (_m, e) => e.push([38, 5]),
  )
  // Siege weapons need a northbound running lane. Both approaches meet
  // before the boss. Treasure rooms attach to different flanks each run.
  plan(
    4,
    7,
    39,
    18,
    (rand) => {
      const dir = rand() < 0.5 ? 1 : 2
      if (lowerDetour)
        return [
          [8, [7], dir],
          [19, [8], 0],
          [40, [19]],
          [39, [40]],
          [18, [39], 0],
          [16, [7], 3 - dir],
          [41, [16]],
          [9, [41]],
        ]
      return [
        [8, [7], dir],
        [19, [8], 0],
        [39, [19], 3 - dir],
        [18, [39], 0],
        [16, [7], 3 - dir],
        [9, [16], 0],
        [40, [19, 16, 9, 39]],
        [41, [9, 19, 16]],
      ]
    },
    [],
    (_m, e) => e.push([9, 39]),
  )
  plan(
    5,
    42,
    12,
    13,
    (rand) => {
      const [a, b] = mix(rand, [44, 10])
      const [c, d] = mix(rand, [17, 45])
      if (shortCastle)
        return [
          [43, [42], 0],
          [a, [43]],
          [46, [a]],
          [12, [46]],
          [13, [12], 0],
          [20, [13], 0],
          [c, [43]],
          [11, [c]],
          [b, [46, a]],
          [d, [11, c]],
        ]
      return [
        [43, [42], 0],
        [a, [43]],
        [b, [a]],
        [46, [b]],
        [12, [46]],
        [13, [12], 0],
        [20, [13], 0],
        [c, [43]],
        [d, [c]],
        [11, [d]],
      ]
    },
    [],
    (_m, e) => e.push([11, 12], [43, 12]),
  )
}
