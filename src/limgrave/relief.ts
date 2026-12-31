import * as T from 'three'
import { Spine } from './spine'
import { castReady, frame, direction, sheetDecoded } from './turnaround'
import { buildSurface, shapePixels, type Sample, type RawChunk } from './surface'
import Artisan from './artisan.worker.ts?worker&inline'

const normal = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const warmUp = normal.clone(),
  flash = normal.clone(),
  shade = normal.clone()
flash.color.setRGB(2.38, 1.78, 1.51)
warmUp.color.setRGB(1.38, 0.92, 0.79)
shade.color.setRGB(0.57, 0.54, 0.61)
export type Firelight = { intensity: number; fromLight: number }
const firelit = Array.from({ length: 13 }, (_, n) => {
  const f = n / 12,
    material = normal.clone()
  material.color.setRGB(0.929 + 0.454 * f, 0.917 + 0.146 * f, 0.994 - 0.179 * f)
  return material
})
const paints = [normal, warmUp, flash, shade]
type Chunk = { geo: T.BufferGeometry; lids?: T.BufferGeometry; x: number; y: number }
const cache = new Map<number, Chunk[]>()

let software = false
function sample(id: number, view: number): Sample {
  const { source, ...sheet } = frame(id, view),
    [sx, sy, ex, ey] = sheet.box
  const scene = id >= 13 && id <= 21
  const boss = id === 9 || id === 10
  const steel = id === 11 || id === 31 || id === 32
  const size =
    id === 7 || id === 37 || id === 38
      ? 168
      : boss
        ? 196
        : scene
          ? id === 19 || id === 16
            ? 162
            : 132
          : steel
            ? 116
            : id === 5 || id === 12 || id === 36
              ? 138
              : id === 1
                ? 126
                : 107
  const h = size,
    w = Math.round((h * (ex - sx)) / (ey - sy))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, sx, sy, ex - sx, ey - sy, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  return { id, view, sheet, w, h, data, software }
}
function make(m: RawChunk['geo']) {
  const geo = new T.BufferGeometry()
  geo.userData.stamp = m.stamp
  if (m.points && m.tints && m.tri) {
    geo.setAttribute('position', new T.BufferAttribute(m.points, 3))
    geo.setAttribute('color', new T.BufferAttribute(m.tints, 3, true))
    geo.setIndex(new T.BufferAttribute(m.tri, 1))
    // The entire limb lies within two body lengths of its pivot.
    geo.boundingSphere = new T.Sphere(new T.Vector3(), 2.1)
  }
  return geo
}
export function leafMesh(map: Uint32Array, depth: Float32Array, size: number) {
  return make(buildSurface(map, depth, size, size, size * 0.5, size * 0.5, 0, software))
}
function accept(index: number, raw: RawChunk[]) {
  const loaded = cache.get(index)
  if (loaded) return loaded

  const parts = raw.map((p) => ({
    x: p.x,
    y: p.y,
    geo: make(p.geo),
    lids: p.lids ? make(p.lids) : undefined,
  }))
  cache.set(index, parts)
  return parts
}
function bake(id: number, view: number) {
  return accept(id * 5 + view, shapePixels(sample(id, view)))
}
let priming: Promise<void> | undefined
// The renderer starts painting immediately. The inline worker prepares other
// directions in the background without external URLs in the offline game.
// A browser that disallows blob workers still has synchronous on-demand baking.
export function primeActors(cpu: boolean) {
  if (priming) return priming
  software = cpu
  priming = castReady.then(
    () =>
      new Promise<void>((resolve) => {
        if (typeof Worker === 'undefined') {
          resolve()
          return
        }
        const queue: number[] = []
        for (const id of [0, 1, 5, 8, 24, 23, 2, 22, 10, 9, 12, 6, 3, 4, 7]) {
          for (const v of [0, 3, 1, 4, 2]) queue.push(id * 5 + v)
        }
        for (const id of [11, 31, 32, 16, 25, 34, 35, 36, 37, 38]) queue.push(id * 5)
        queue.push(38 * 5 + 1, 38 * 5 + 2)
        let worker: Worker
        const done = () => {
          worker?.terminate()
          resolve()
        }
        const next = () => {
          while (queue.length) {
            const key = queue.shift()!
            if (cache.has(key)) continue
            const f = sample(Math.floor(key / 5), key % 5)
            worker.postMessage(f, [f.data.buffer])
            return
          }
          done()
        }
        try {
          worker = new Artisan()
          worker.onmessage = (message: MessageEvent<{ key: number; data: RawChunk[] }>) => {
            accept(message.data.key, message.data.data)
            next()
          }
          worker.onerror = (e) => {
            e.preventDefault()
            done()
          }
          next()
        } catch {
          done()
        }
      }),
  )
  return priming
}

type Part = T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
export function sculpted(id: number, height: number) {
  const root = new T.Group(),
    local = new T.Group()
  const joints: Part[] = [],
    poses: (Part[] | undefined)[] = []
  local.scale.setScalar(height)
  root.add(local)
  let base: Chunk[] = []
  let spine: Spine | undefined
  let current = -1,
    pending = 0
  function select(view: number) {
    pending = view
    if (current === view || !sheetDecoded(frame(id, view).source)) return
    base = cache.get(id * 5 + view) ?? bake(id, view)
    const art = frame(id, view)
    if (art.head) {
      spine ??= new Spine(id)
      const [x, y] = art.head
      const length = art.box[3] - art.box[1]
      spine.setOrigin((x - art.centre) / length, (art.box[3] - y) / length)
    }
    let pieces = poses[view]
    if (!pieces) {
      pieces = base.map(({ geo, x, y }) => {
        const m = new T.Mesh(geo, normal)
        m.position.set(x, y, 0)
        return m
      })
      poses[view] = pieces
    }
    local.clear()
    joints.length = 0 // the change of view reuses the same neck controller
    pieces.forEach((part, i) => {
      joints[i] = part
      local.add(part)
    })
    current = view
  }
  select(0)
  if (current < 0) void castReady.then(() => select(pending))
  function update(stride: number, t: number, mood = 0, light?: Firelight, face = 1) {
    const side = current === 1,
      diagonal = current >= 3,
      beat = Math.sin(t * 2.73 + id * 4.08)
    joints.forEach((m, i) => {
      const p = base[i]
      // Each limb takes its own share of warm bounce. A shielded side keeps
      // its cool fill. All materials are shared, including the software path.
      if (light && !mood) {
        const amount = light.intensity * (0.83 + light.fromLight * face * p.x * 1.32 + 0.11 * p.y)
        m.material = firelit[Math.min(12, Math.max(0, Math.round(amount * 12)))]
      } else m.material = paints[mood]
      m.rotation.set(0, 0, 0)
      m.position.set(p.x, p.y, 0)
      m.scale.set(1, 1, 1)
      if (i === 0) {
        if (spine && frame(id, current).head) {
          spine.skin.color.copy(m.material.color)
          m.userData.disposable = true
          m.material = spine.skin
          spine.pose(stride, beat, t * 2.37 + id)
          spine.head.rotation.y = 0.041 * Math.sin(t * 1.47 + id)
          if (id === 36) {
            // Keep the bags stationary while the tips respond to flies.
            const swish = (0.5 + 0.5 * Math.cos(1.31 * t)) ** 9
            const twitch = (0.5 + 0.5 * Math.sin(2.09 * t + 1)) ** 11
            spine.secondary.set(
              0.009 * Math.sin(2.72 * t) + 0.066 * swish * Math.sin(6.55 * t + 1.3),
              0.024 * twitch * Math.cos(15.1 * t),
            )
          }
          if (p.lids) {
            const first = (t + 1.6 * id + 0.53) % (4.18 + 0.32 * id)
            const second = (t + 0.8 * id + 4.37) % 10.71
            m.geometry = first < 0.154 || second < 0.124 ? p.lids : p.geo
          }
        }
        return
      }
      const sign = i === 1 ? -1 : 1
      if (id === 6) {
        const wing = i === 1 ? -1 : 1
        m.rotation.y = wing * Math.sin(t * 11.2) * 0.57
        m.rotation.z = wing * Math.cos(t * 11.2) * 0.396
        m.rotation.x = 0.094 * Math.sin(t * 11.2 + 1.3)
      } else if (i < 3) {
        const a = stride * sign
        m.position.y += Math.max(0, a) * 0.047
        m.rotation.x = a * (side ? 0.19 : diagonal ? 0.29 : 0.38)
        m.rotation.z = a * (side ? 0.56 : diagonal ? 0.371 : 0.138)
        if (side || diagonal) m.position.x += a * (side ? 0.049 : 0.028)
      } else if (id === 10 && i === 3) {
        m.rotation.z = 0.119 * Math.sin(t * 3.68 + i * 2.47)
        m.rotation.y = 0.171 * Math.cos(t * 2.69 + i * 1.66)
      }
    })
  }
  return {
    root,
    local,
    joints,
    get secondary() {
      return spine?.secondary
    },
    get hoofLift() {
      return spine?.step
    },
    get neck() {
      return current >= 0 && frame(id, current).head ? spine?.head : undefined
    },
    select,
    update,
    face(x: number, z: number) {
      select(direction(x, z, current))
    },
    get view() {
      return current
    },
  }
}
