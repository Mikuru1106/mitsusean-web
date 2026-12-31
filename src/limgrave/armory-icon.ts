import * as T from 'three'
import { armament } from './guns'
import { specOf, type Weapon } from './arsenal'

// An orthographic thumbnail of the actual held model, cached by shape.
// Scan convert into a small depth buffer so open guards, moving strings
// and thin polished edges also work on the software renderer.
const icons = new Map<string, string>()
const size = 80
type V = [number, number, number]
export function armoryIcon(w: Pick<Weapon, 'kind' | 'relic'>) {
  const key = w.relic || w.kind
  const previous = icons.get(key)
  if (previous) return previous
  const model = armament(w.kind, w.relic)
  const roll =
    key === 'disc'
      ? -1.48
      : key === 'motor' || key === 'bow'
        ? -1.03
        : key === 'scatter'
          ? -0.55
          : key === 'claws'
            ? 0.64
            : 0.08
  const c = Math.cos(roll),
    s = Math.sin(roll)
  const triangles: [V, V, V, number][] = []
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  const color = new T.Color(),
    pt = new T.Vector3()
  model.updateMatrixWorld(true)
  model.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh)) return
    const geo = obj.geometry,
      p = geo.attributes.position,
      col = geo.attributes.color
    const index = (i: number) => (geo.index ? geo.index.getX(i) : i)
    const project = (i: number): V => {
      pt.fromBufferAttribute(p, index(i)).applyMatrix4(obj.matrixWorld)
      const y = pt.y * c + pt.x * s
      const u = pt.z - y,
        v = -pt.z - y
      left = Math.min(u, left)
      right = Math.max(u, right)
      top = Math.min(v, top)
      bottom = Math.max(v, bottom)
      return [u, v, pt.x * c - pt.y * s]
    }
    for (let i = 0; i < (geo.index?.count ?? p.count); i += 3) {
      const tone = col ? color.fromBufferAttribute(col, index(i)).getHex() : obj.material.color.getHex()
      triangles.push([project(i), project(i + 1), project(i + 2), tone])
    }
  })
  const scale = (size - 6) / Math.max(right - left, bottom - top)
  const buf = new Int32Array(size * size).fill(-1)
  const depth = new Float32Array(size * size).fill(-Infinity)
  for (const [a, b, d, tone] of triangles) {
    for (const p of [a, b, d]) {
      p[0] = (p[0] - (left + right) * 0.5) * scale + (size - 1) * 0.5
      p[1] = (p[1] - (top + bottom) * 0.5) * scale + (size - 1) * 0.5
    }
    const bx = b[0] - a[0],
      by = b[1] - a[1],
      dx = d[0] - a[0],
      dy = d[1] - a[1],
      det = bx * dy - by * dx
    if (Math.abs(det) < 1e-6) continue
    for (let y = Math.ceil(Math.min(a[1], b[1], d[1])); y <= Math.max(a[1], b[1], d[1]); y++) {
      for (let x = Math.ceil(Math.min(a[0], b[0], d[0])); x <= Math.max(a[0], b[0], d[0]); x++) {
        const u = ((x - a[0]) * dy - (y - a[1]) * dx) / det,
          v = ((y - a[1]) * bx - (x - a[0]) * by) / det
        if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue
        const z = a[2] * (1 - u - v) + u * b[2] + v * d[2],
          n = y * size + x
        if (depth[n] <= z + 0.000001) {
          depth[n] = z
          buf[n] = tone
        }
      }
    }
  }
  const paths = new Map<number, string>()
  const at = (i: number) =>
    buf[i] !== -1
      ? buf[i]
      : buf[i + 1] >= 0 || buf[i - 1] >= 0 || buf[i + size] >= 0 || buf[i - size] >= 0
        ? 0x18131e
        : -1
  for (let i = 0; i < buf.length; ) {
    const t = at(i),
      start = i++
    if (t === -1) continue
    while (i < buf.length && at(i) === t) i++
    paths.set(
      t,
      (paths.get(t) || '') +
        'M' +
        (start % size) +
        ' ' +
        Math.floor(start / size) +
        'h' +
        (i - start) +
        'v1h-' +
        (i - start) +
        'z',
    )
  }
  const out =
    '<svg class="relic-token" style="background:none" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '" shape-rendering="crispEdges" aria-label="' +
    specOf(w).name +
    '" role="img">' +
    [...paths]
      .map(([t, path]) => '<path fill="#' + t.toString(16).padStart(6, '0') + '" d="' + path + '"/>')
      .join('') +
    '</svg>'
  icons.set(key, out)
  return out
}
