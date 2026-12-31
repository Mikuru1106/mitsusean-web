import { fitted, lining } from './tailor'
import { type Shape, blinkMap, armIndex, pivots, joint } from './rigging'
// A shared ink/shadow/midtone/highlight ladder for the relief meshes.
// Suppress subpixel stippling in the environment while retaining metal edges.
export function reliefTone(r: number, g: number, b: number, scene: boolean) {
  const value = 0.24 * r + 0.6 * g + 0.16 * b
  if (value < 28) return 0x211928
  const stepped = Math.round(value / (scene ? 21 : 17)) * (scene ? 21 : 17)
  const l = value * 0.18 + stepped * 0.82
  const sat = scene ? 0.77 : 0.89
  const cold = Math.max(0, 1 - l / 123)
  const light = Math.max(0, (l - 125) / 130)
  const ch = (v: number, a: number, b: number) =>
    Math.min(255, Math.max(0, Math.round((l + (v - value) * sat + cold * a + light * b) / 6) * 6))
  return (ch(r, 7, 6) << 16) + (ch(g, 2, 1) << 8) + ch(b, 15, -5)
}

export type Sample = {
  id: number
  view: number
  sheet: Shape
  w: number
  h: number
  data: Uint8ClampedArray
  software: boolean
}
export type RawChunk = {
  geo: Surface
  lids?: Surface
  x: number
  y: number
}
type Stamp = {
  map: Uint32Array
  depth: Float32Array
  w: number
  h: number
  x: number
  y: number
  step: number
  z: number
}
type Surface = { stamp: Stamp; points?: Float32Array; tints?: Uint16Array; tri?: Uint16Array | Uint32Array }

// Reuse scratch space across all parts. Values are converted to the same
// linear colors as Three.js. Sixteen-bit vertex tints preserve the dark ramp.
const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const s = i / 255
  return 65535 * (s < 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4))
})
let points = new Float32Array(12 * 8192),
  tints = new Uint16Array(12 * 8192)
function grow() {
  const p = new Float32Array(points.length * 2),
    q = new Uint16Array(tints.length * 2)
  p.set(points)
  q.set(tints)
  points = p
  tints = q
}
// Merge horizontal runs with the same paint and depth. No wire edges or
// interior cube faces. This also stores the depth field and albedo for the
// canvas software path so it uses exactly the same art and hierarchy.
export function buildSurface(
  map: Uint32Array,
  depth: Float32Array,
  w: number,
  h: number,
  px: number,
  py: number,
  layer: number,
  software: boolean,
): Surface {
  const s = 1 / h
  const start = -px * s,
    top = py * s
  const stamp = { map, w, h, x: start, y: top, step: s, depth, z: layer }
  if (software) return { stamp }
  let count = 0,
    r = 0,
    g = 0,
    b = 0
  function paint(c: number, l = 1) {
    r = Math.round(linear[(c >>> 16) & 255] * l)
    g = Math.round(linear[(c >>> 8) & 255] * l)
    b = Math.round(linear[c & 255] * l)
  }
  function point(x: number, y: number, z: number) {
    points[count] = x
    tints[count++] = r
    points[count] = y
    tints[count++] = g
    points[count] = z
    tints[count++] = b
  }
  function face(a: number, b: number, z: number, d: number, e: number, f: number, rx = 0, ry = 0) {
    if (count === points.length) grow()
    point(a, b, z)
    point(d, e, z)
    point(d + rx, e + ry, f)
    point(a + rx, b + ry, f)
  }
  for (let i = 0; i < h; i++) {
    const y = top - i * s
    let end = 0
    for (let j = 0; j < w; j++) {
      const k = j + i * w
      if (!map[k]) continue
      const x = start + j * s,
        z = depth[k] + layer
      if (j >= end) {
        end = j + 1
        while (end < w && map[i * w + end] === map[k] && depth[i * w + end] === depth[k]) end++
        paint(map[k])
        face(x, y, z, start + end * s, y, z, 0, -s)
      }
      for (let side = 0; side < 4; side++) {
        const next =
          side === 0 ? (j ? k - 1 : -1) : side === 1 ? (j < w - 1 ? k + 1 : -1) : side === 2 ? k - w : k + w
        const nz = layer + (map[next] ? depth[next] : -0.017)
        if (z <= nz + 0.0001) continue
        paint(map[k], side === 2 ? 0.77 : 0.49)
        if (side < 2) face(x + s * side, y, z, x + s * side, y - s, nz)
        else face(x, y - s * (side - 2), z, x + s, y - s * (side - 2), nz)
      }
    }
  }
  const tri = count / 3 > 65535 ? new Uint32Array(count / 2) : new Uint16Array(count / 2)
  for (let i = 0, j = 0; i < tri.length; i += 6, j += 4) {
    tri[i] = j
    tri[i + 1] = j + 1
    tri[i + 2] = j + 2
    tri[i + 3] = j
    tri[i + 4] = j + 2
    tri[i + 5] = j + 3
  }
  return { stamp, points: points.slice(0, count), tints: tints.slice(0, count), tri }
}
export function shapePixels({ id, view, sheet, w, h, data, software }: Sample) {
  const [sx, sy, ex, ey] = sheet.box,
    scene = id >= 13 && id <= 21
  const mask = new Uint8Array(w * h)
  const solid = (i: number) => data[4 * i + 3] > 129
  // Distance from the edge controls the volume. No fixed thickness cutouts.
  for (let k = 0; k < w * h; k++) {
    if (solid(k)) mask[k] = 1 + Math.min(mask[k - 1] || 0, mask[k - w] || 0, mask[k - w - 1] || 0)
  }
  for (let k = w * h - 1; k >= 0; k--)
    if (mask[k])
      mask[k] = Math.min(mask[k], 1 + Math.min(mask[k + 1] || 0, mask[k + w] || 0, mask[k + w + 1] || 0))
  let bottom = h - 1
  while (bottom > 0 && !mask.subarray(w * bottom, w * (bottom + 1)).some(Boolean)) bottom--
  const depth = new Float32Array(w * h),
    pieces = new Uint8Array(w * h)
  const parts = new Map<number, Uint32Array>()
  const get = (i: number) => {
    let part = parts.get(i)
    if (!part) {
      part = new Uint32Array(w * h)
      parts.set(i, part)
    }
    return part
  }
  const body = get(0)
  const arm = armIndex(id)
  const tailored = fitted(id)
  for (let k = 0; k < w * h; k++) {
    const rim = mask[k]
    if (!rim) continue
    const u = ((k % w) + 0.5) / w,
      v = (Math.floor(k / w) + 0.5) / h
    const p = (pieces[k] = joint(id, view, sheet, u, v))
    // Side light on the seated player's fur and fretboard. Preserve the dark
    // folds below the brim and let the cooler edge fall away from the hearth.
    const ember = id === 25 ? (0.12 + 0.27 * (1 - u)) * Math.min(1, data[k * 4] / 82) : 0
    const color = reliefTone(
      data[k * 4] * (1 + ember), data[k * 4 + 1] * (1 + ember * 0.89),
      data[k * 4 + 2] * (1 + ember * 0.76), scene,
    )
    const edge = scene ? 0x251e2f : 0x211629
    get(p)[k] = rim === 1 ? edge : color || edge
    // Cut stones and fabric have different envelopes. Actual z offsets keep
    // the raised parts and rim shading visible when the body changes angle.
    const relief = scene
      ? (id === 21 && u > 0.26 && u < 0.74 ? 0.038 : 0) +
        (id === 13 || id === 15 || id === 17 ? (0.5 - Math.abs(u - 0.5)) * 0.062 : 0)
      : 0
    depth[k] =
      Math.round(
        (Math.sqrt(rim) * (0.012 + (sheet.head && sy + v * (ey - sy) < sheet.head[2] ? 0.004 : 0)) +
          relief) *
          132,
      ) / 132
  }
  // Cover shoulder sockets and overlapping cloth with neighbouring base
  // material. Split limbs move freely without leaving transparent slots.
  const strideBehind = sheet.boots && view === 1 && id !== 5
  for (let k = 0; k < w * h; k++) {
    const p = pieces[k]
    if (!p || !mask[k]) continue
    const x = k % w,
      y = Math.floor(k / w)
    const color = get(p)[k]
    if (p <= 2 && id !== 6) {
      if (p === 1 && strideBehind) get(2)[k] = (color & 0xfefefe) >>> 1 || 0x241827
      if (pieces[k - w] !== p)
        for (let j = 1; j <= Math.floor(h * 0.094); j++) {
          if (!mask[k - w * j]) break
          get(p)[k - w * j] ||= (color & 0xfefefe) >>> 1 || 0x211829
          if (strideBehind) get(2)[k - w * j] ||= get(p)[k - w * j]
        }
      continue
    }
    const sleeve = p === arm || p === arm + 1
    if (tailored && sleeve) {
      const X = (sx + ((x + 0.5) * (ex - sx)) / w - sheet.centre) / (ey - sy)
      const Y = 1 - (y + 0.5) / h
      body[k] = lining(id, view, X, Y)
      depth[k] = id === 9 || id === 10 ? 0.015 : 0.039
      continue
    }
    if (id !== 7 || mask[k] < 2) continue
    const inward = x < w * 0.5 ? 1 : -1
    const reach = view === 1 ? 0.204 : 0.14
    let other = 0
    for (let d = 1; d < w * reach; d++) {
      const j = k + inward * d
      if (!mask[j]) break
      if (pieces[j] === 0 && body[j]) {
        other = body[j]
        break
      }
    }
    if (other && ((x > 0.197 * w && x < 0.803 * w) || view === 1))
      body[k] = (other & 0xfefefe) >>> 1 || 0x352035
  }
  if (tailored) {
    // Trim the few stray contour pixels left just beyond a painted cuff.
    // A boot, collar or billowing mantle isn't part of that contour.
    const base = body.slice()
    const narrow = [1, 4, 8, 23, 24].includes(id)
    const reach = Math.ceil(h * (id === 1 ? 0.062 : 0.039))
    for (let k = 0; k < base.length; k++) {
      if (!base[k] || pieces[k] !== 0) continue
      const x = k % w,
        y = Math.floor(k / w)
      const X = (sx + ((x + 0.5) * (ex - sx)) / w - sheet.centre) / (ey - sy)
      const Y = 1 - (y + 0.5) / h
      if (!narrow || Y < (id === 1 ? 0.104 : 0.171) || Y > (id === 1 ? 0.536 : 0.454)) continue
      if (lining(id, view, X, Y)) continue
      let trim = false
      for (let j = -reach; j <= reach; j++) {
        if (x + j < 0 || x + j >= w) continue
        if (pieces[k + j] === arm || pieces[k + j] === arm + 1) {
          trim = true
          break
        }
      }
      if (trim && mask[k] < (id === 1 ? 6 : 4)) body[k] = 0
    }
    // Small, disconnected flecks should never be left floating around the actor.
    const seen = new Uint8Array(body.length)
    const queue: number[] = []
    for (let k = 0; k < body.length; k++) {
      if (seen[k] || !body[k]) continue
      seen[k] = 1
      queue.push(k)
      for (let i = 0; i < queue.length; i++) {
        const p = queue[i]
        for (let yp = -w; yp <= w; yp += w) {
          for (let xp = -1; xp < 2; xp++) {
            const j = p + yp + xp
            if (!seen[j] && body[j]) {
              seen[j] = 1
              queue.push(j)
            }
          }
        }
      }
      if (queue.length < h * 0.235) for (const p of queue) body[p] = 0
      queue.length = 0
    }
  }
  const pins = pivots(id, view, sheet),
    out: RawChunk[] = []
  for (const [i, map] of parts) {
    if (tailored && (i === arm || i === arm + 1)) continue
    const [u, v] = pins[i] ?? pins[0]
    const px = (w * (u - sx)) / (ex - sx),
      py = (h * (v - sy)) / (ey - sy)
    const layer =
      i === 0
        ? 0
        : i === 8
          ? id === 22 && view !== 2 && view !== 4
            ? -0.033
            : 0.043
          : i === 9
            ? 0.067
            : i < 3
              ? id === 6
                ? -0.029
                : i === 2 && strideBehind
                  ? -0.058
                  : -0.032
              : i === 3 && id === 10
                ? view === 2 || view === 4
                  ? 0.059
                  : -0.039
                : id === 9 && i < 5
                  ? -0.036
                  : i === arm
                    ? 0.084
                    : 0.064
    const chunk: RawChunk = {
      x: (px - (w * (sheet.centre - sx)) / (ex - sx)) / h,
      y: (bottom + 1 - py) / h,
      geo: buildSurface(map, depth, w, h, px, py, layer, software),
    }
    const closed = i === 0 && sheet.head ? blinkMap(id, view, sheet, map, w, h) : undefined
    if (closed) chunk.lids = buildSurface(closed, depth, w, h, px, py, layer, software)
    out[i] = chunk
  }
  return out
}
