import * as T from 'three'
import { paper, stamp, pigment, type Region } from './paint'
import { gateWidth, normal, type Edge, type Door, type Room } from './routes'
import { axis } from './silk'

export type Style = 'cave' | 'keep' | 'cloister' | 'hill'
const lips: Record<Style, Region> = {
  hill: ['verges', 0.001, 0.016, 0.999, 0.263],
  cave: ['verges', 0.004, 0.513, 0.996, 0.745],
  keep: ['verges', 0.004, 0.269, 0.996, 0.498],
  cloister: ['verges', 0.002, 0.749, 0.998, 0.976],
}
const caps = new Map<string, T.MeshBasicMaterial>()
function material(tag: string, paint: () => CanvasRenderingContext2D) {
  let mat = caps.get(tag)
  if (!mat) {
    mat = new T.MeshBasicMaterial({ map: pigment(paint().canvas), side: T.DoubleSide, alphaTest: 0.5 })
    caps.set(tag, mat)
  }
  return mat
}

function plane(group: T.Group, mat: T.MeshBasicMaterial, w: number, h: number, x: number, y: number, z: number, flat = true) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat)
  mesh.userData.cast = 'stone'
  mesh.position.set(x, y, z)
  if (flat) mesh.rotation.x = -Math.PI / 2
  group.add(mesh)
  return mesh
}

// The front lip meets the ground inside its solid stone course. At the
// rear the irregular roots overlap an apron of shaded earth in grounds.ts.
function lintel(style: Style, back: boolean, length: number, tall: boolean, section: number) {
  const span = Math.min(24, Math.max(4, Math.round(length / 2) * 2))
  if (span >= 18) section = 0
  return material([style, back, span, tall, section].join('-'), () => {
    const w = span * 38, h = 110
    const a = paper(w, h)
    const [file, l, t, r, b] = lips[style]
    const part = Math.min(1, span / 18)
    // Adjacent banks either side of a stair sample different sections of
    // the upright painting. Keep the whole sheet for long unbroken walls.
    const start = l + (1 - part) * (r - l) * (0.5 + 0.404 * section)
    stamp(a, [file, start, t, start + part * (r - l), b], 0, 0, w, h)
    a.globalCompositeOperation = 'destination-over'
    if (!back) {
      a.fillStyle = '#302538'
      a.fillRect(0, h * 0.4, w, h * 0.26)
    }
    a.globalCompositeOperation = 'source-atop'
    const fade = a.createLinearGradient(0, 0, 0, h)
    fade.addColorStop(0, back && tall ? '#1913281b' : '#120e204f')
    fade.addColorStop(0.36, '#13112441')
    fade.addColorStop(0.71, back ? '#100d2354' : '#100c1c98')
    fade.addColorStop(1, back ? '#110b1f97' : '#0c0917e9')
    a.fillStyle = fade
    a.fillRect(0, 0, w, h)
    // Step the end cuts along fractures instead of exposing a rectangular
    // UV boundary when the last block protrudes from a corner or arch.
    for (let y = 0; y < h; y += 3) {
      const bevel = Math.abs(0.56 - y / h) * 0.86
      const trim = (s: number) => Math.floor(38 * (bevel + 0.044 * Math.sin(s + y * 0.29)))
      a.clearRect(0, y, trim(0), 3)
      a.clearRect(w - trim(2), y, 24, 3)
    }
    return a
  })
}

// Keep the rocks and grass upright. Short runs use one section of a
// painting with chipped ends instead of squeezing a whole bank to fit.
function bank(style: Style, length: number, variant: number) {
  const size = T.MathUtils.clamp(Math.round(length), 2, 30)
  const col = style === 'hill' ? variant : style === 'cave' ? 3 : 2
  return material('bank-' + col + '-' + size, () => {
    const w = 80, h = Math.round(size * axis.y * 39)
    const a = paper(w, h)
    const draw = (column: number, y: number, height: number) => {
      const from = column * 0.25 + 0.032
      const to = (column + 1) * 0.25 - 0.032
      const part = Math.min(1, height / 321)
      const top = (1 - part) * ((size * 29 + column * 17) % 83) / 83
      stamp(a, ['banks', from, top, to, top + part], 0, y, w, height)
    }
    const count = Math.ceil(size / 16)
    const stride = h / count
    for (let i = 0; i < count; i++) {
      const shift = i === 0 ? 0 : 28
      draw(col === 0 && i ? 1 : col, i * stride - shift, stride + shift)
    }
    // Low rubble binds the narrowest parts of the silhouette to the floor.
    a.globalCompositeOperation = 'destination-over'
    a.fillStyle = '#241b31'
    a.fillRect(w * 0.30, 0.08 * h, w * 0.4, h * 0.84)
    const fade = a.createLinearGradient(0, 0, w, 0)
    fade.addColorStop(0, '#0e091bca')
    fade.addColorStop(0.33, '#140e2479')
    fade.addColorStop(0.79, '#15112749')
    fade.addColorStop(1, '#100c2178')
    a.globalCompositeOperation = 'source-atop'
    a.fillStyle = fade
    a.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 3) {
      const taper = Math.abs(x - w / 2) * 0.39
      a.clearRect(x, 0, 3, taper + 2 * Math.sin(x * 0.39))
      a.clearRect(x, h - taper - 2 * Math.sin(x * 0.47), 3, 30)
    }
    return a
  })
}

function landing(group: T.Group, style: Style, door: Door) {
  const south = door.side === 'S'
  const field = style === 'hill'
  const mat = material('step-' + south + '-' + field, () => {
    const region: Region = south
      ? field ? ['crossings', 0.55, 0.078, 0.93, 0.44] : ['crossings', 0.55, 0.556, 0.93, 0.923]
      : field ? ['crossings', 0.024, 0.125, 0.495, 0.367] : ['crossings', 0.024, 0.608, 0.495, 0.85]
    const w = 148, h = south ? 111 : 90
    const a = paper(w, h)
    stamp(a, region, 0, 0, w, h)
    const shade = a.createLinearGradient(0, 0, south ? 0 : w, south ? h : 0)
    shade.addColorStop(0, '#19102a5a')
    shade.addColorStop(0.36, '#17122a69')
    shade.addColorStop(0.81, '#130f23c2')
    shade.addColorStop(1, '#0a0a1af5')
    a.globalCompositeOperation = 'source-atop'
    a.fillStyle = shade
    a.fillRect(0, 0, w, h)
    return a
  })
  const n = normal[door.side]
  const slab = plane(group, mat, south ? gateWidth + 1.42 : 4.14, south ? 4.45 : gateWidth + 2.23,
    door.x + n.x * 0.72, 0.032, door.z + n.z * 1.02)
  if (n.x < 0) slab.scale.x = -1
}

export function rim(group: T.Group, room: Room, style: Style, edge: Edge, door: Door | undefined, perimeter: boolean) {
  const n = normal[edge.side]
  const vertical = !!n.x, back = edge.side === 'N'
  const opening = door && !back ? door : undefined
  if (opening) landing(group, style, opening)
  const half = edge.length * 0.5
  const runs = opening ? [[-half, -gateWidth / 2], [gateWidth / 2, half]] : [[-half, half]]
  for (const [lo, hi] of runs) {
    if (hi <= lo) continue
    if (vertical) {
      const start = edge.z + lo, end = edge.z + hi
      const top = lo === -half
      const reachesNorth = top && room.edges.some(e => e.side === 'N' && e.z === start &&
        Math.abs(edge.x - e.x) === e.length * 0.5)
      const a = start - (reachesNorth ? 1.62 : top ? 0.39 : 0)
      const b = end + (hi === half ? 0.21 : 0)
      const variant = Math.abs(Math.round(room.seed + edge.x + start)) % 3 === 1 ? 0 : 1
      const stone = plane(group, bank(style, b - a, variant), 2.24, b - a,
        edge.x + n.x * 0.29, 0.019, (b + a) / 2)
      if (n.x > 0) stone.scale.x = -1
    } else {
      const l = edge.x + lo - (lo === -half ? 0.55 : 0)
      const r = edge.x + hi + (hi === half ? 0.55 : 0)
      const h = back ? (perimeter ? 2.91 : 1.61) : style === 'cloister' ? 2.19 : 2.48
      const section = opening ? Math.sign(lo + hi) : perimeter ? 0 : back ? 1 : -1
      plane(group, lintel(style, back, r - l, perimeter, section), r - l, h / axis.z,
        (l + r) / 2, (back ? 0.475 : -0.024) * h / axis.z, edge.z + 0.012, false)
    }
  }
}
