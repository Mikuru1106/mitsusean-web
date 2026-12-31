import * as T from 'three'
import { place, random, normal, dist, type Point, type Room } from './routes'
import { rim, type Style } from './banks'
import { interior } from './grounds'
import { relief, type Piece } from './paint'

type Fire = Point & { height: number }

export function enclosure(r: Room) {
  const group = new T.Group(),
    torches: Fire[] = []
  const rng = random(r.seed + 125)
  const meadow = r.terrain === 'meadow',
    tower = r.id === place.tower
  const outside = meadow || r.terrain === 'coast' || tower
  const style: Style = meadow ? 'hill' : interior(r) ? 'cloister' : r.terrain === 'grotto' ? 'cave' : 'keep'
  function add(id: Piece, x: number, z: number, w: number, h: number, rev = false) {
    const m = relief(id, w, h, rev)
    m.position.x += x
    m.position.z += z
    group.add(m)
    return m
  }
  for (const e of r.edges) {
    const vert = e.side === 'W' || e.side === 'E'
    const n = normal[e.side]
    const door = r.doors.find((d) => d.side === e.side && d.x === e.x && d.z === e.z)
    const back = e.side === 'N',
      front = e.side === 'S'
    const perimeter = e.z === -r.h || e.z === r.h || Math.abs(e.x) === r.w
    if (back && perimeter && (!outside || r.id === place.bridge) && style !== 'hill') {
      // Interior returns use a low parapet rather than shrinking the entire
      // castle facade down to the height of the player's boots.
      const height = Math.min(5.17, Math.max(3.44, e.length * 0.224))
      const width = e.length + 1.57
      add(style, e.x, e.z - 0.035, width, height)
      const places =
        style === 'cave'
          ? [0.101, 0.877]
          : style === 'keep'
            ? [0.176, 0.709]
            : [0.032, 0.327, 0.711, 0.975]
      for (const u of places) {
        const x = e.x + (u - 0.5) * width,
          z = e.z + 0.047
        if (door && Math.abs(x - door.x) < 2.21) continue
        const y = height * (style === 'cave' ? 0.764 : style === 'keep' ? 0.42 : 0.297)
        torches.push({ x, z, height: y + 0.4 })
      }
    } else {
      rim(group, r, style, e, door, perimeter)
    }
    if (front) continue
    // Both sides are already fully painted banks. Independent, upright props
    // at the same depth floated across their silhouettes, especially near an
    // east/west threshold. Keep relief pieces on the broad north shelf.
    if (vert) continue
    const count = Math.max(1, Math.round(e.length / (meadow ? 3.7 : 5.16)))
    for (let k = 0; k < count; k++) {
      const u = ((k + 0.43 + rng() * 0.14) / count - 0.5) * e.length
      const x = e.x + u,
        z = e.z + n.z * 0.65
      if (r.doors.some(d => dist(d, { x, z }) < 3.19)) continue
      if (meadow) {
        const margin = e.length * 0.5 - Math.abs(u)
        if (perimeter && margin >= 2.38 && (r.id === place.elleh || r.id === place.camp) && k % 3 !== 1)
          add('ruins', x, z + 0.71, 5.6, 4.55, x > 0)
        else if (perimeter && margin >= 1.25 && k % 3 === 0) add('sapling', x, e.z + 0.22, 3.32, 3.78, k % 2 === 0)
      } else if (tower && k % 2 === 0) add('rampart', x, z + 0.92, 3.66, 1.84, k % 2 === 1)
    }
  }
  for (const d of r.doors) {
    if (d.side !== 'N') continue
    const arch = style === 'cloister' ? 'atrium' : style === 'cave' ? 'gallery' : 'gateway'
    const h = r.id === place.home ? 3.49 : arch === 'gallery' ? 3.31 : r.id === place.lens ? 4.54 : 4.04
    add(arch, d.x, d.z + 0.084, arch === 'atrium' ? 4.18 : arch === 'gallery' ? 4.92 : 4.73, h)
    if (arch !== 'atrium')
      for (const s of [-1, 1])
        torches.push({
          x: d.x + s * (arch === 'gateway' ? 1.52 : 1.31),
          z: d.z + 0.42,
          height: h * (arch === 'gateway' ? 0.6 : 0.56) + 0.43,
        })
  }
  return { group, torches, gates: r.doors }
}
