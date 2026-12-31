import * as T from 'three'
import { pitch, pixels } from './silk'
import type { Run } from './game'
import { deathDuration } from './stance'
import { flameEdge, flameStart } from './enemies'

// Some embedded browsers expose Canvas but disable WebGL altogether.
// Keep the simulation, orthographic camera, joints, depth test and attack
// meshes identical. Only the last step (projecting to pixels) changes.
export function display() {
  if (new URLSearchParams(location.search).get('renderer') !== 'cpu') {
    const canvas = document.createElement('canvas')
    const options = { antialias: false, powerPreference: 'high-performance' as const }
    const context = canvas.getContext('webgl2', { ...options, alpha: true })
    if (context) return new T.WebGLRenderer({ canvas, context, ...options })
  }
  return new SoftwareRenderer()
}

const sin = Math.sin(pitch),
  cos = Math.cos(pitch)
const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v | 0)
const rgb = (r: number, g: number, b: number) =>
  (0xff000000 | (clamp(b) << 16) | (clamp(g) << 8) | clamp(r)) >>> 0
const convert = (v: number) => (0xff000000 | ((v >> 16) & 255) | (v & 65280) | ((v & 255) << 16)) >>> 0
function mix(a: number, b: number, t: number) {
  if (t >= 0.999) return b
  const k = 1 - t
  return rgb(
    (a & 255) * k + (b & 255) * t,
    ((a >> 8) & 255) * k + ((b >> 8) & 255) * t,
    ((a >> 16) & 255) * k + ((b >> 16) & 255) * t,
  )
}
function easeBand(lo: number, hi: number, x: number) {
  const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)))
  return u * u * (3 - 2 * u)
}
function grain(x: number, y: number) {
  let d = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  d = Math.imul(d ^ (d >>> 13), 1274126177)
  return ((d ^ (d >>> 16)) >>> 0) / 4294967296
}
const gamma = new Uint8Array(4097)
function displayByte(l: number) {
  return gamma[Math.min(4096, Math.max(0, (l * 4096 + 0.5) | 0))]
}
const ramp = new Uint32Array(32 * 32 * 32)
function tone(c: number) {
  return ramp[((c & 248) >> 3) | ((c & 63488) >> 6) | ((c & 0xf80000) >> 9)]
}
function init() {
  if (gamma[4096]) return
  for (let i = 0; i < gamma.length; i++) {
    const v = i / 4096
    gamma[i] = Math.round((v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255)
  }
  for (let k = 0; k < ramp.length; k++) {
    const r = (k & 31) * 8 + 4,
      g = ((k >> 5) & 31) * 8 + 4,
      b = ((k >> 10) & 31) * 8 + 4
    const l = r * 0.24 + g * 0.63 + b * 0.13
    const cool = Math.max(0, Math.min(1, (b - r) / 61))
    const leaf = Math.max(0, Math.min(1, (g - r) / 66))
    const desat = 0.16 + 0.159 * cool + 0.189 * leaf
    const lift = Math.min(1, Math.max(0, (l - 29) / 147))
    const v = l * desat + (l - 85) * 0.035
    const q = 1 - desat
    ramp[k] = rgb(
      r * q + v + 5 * cool + 6 * leaf + 9 * lift,
      g * q + v - 6 * leaf - 2,
      b * q + v + 7 - 13 * lift - 3 * cool,
    )
  }
}
type Renderable = T.Sprite | T.Mesh
type Prop = T.Mesh<T.BufferGeometry, T.Material>
type Skin = {
  map: Uint32Array
  w: number
  h: number
  x: number
  y: number
  step: number
  z: number
  piece?: number
  depth?: Float32Array
}
type Frame = { w: number; h: number; color: Uint32Array; z: Float32Array }
const emptyDepth = -10000
function plane(w: number, h: number, rgba?: Uint8ClampedArray): Frame {
  const z = new Float32Array(w * h)
  z.fill(emptyDepth)
  return { w, h, color: rgba ? new Uint32Array(rgba.buffer) : new Uint32Array(w * h), z }
}
const table = new WeakMap<T.Texture, Uint32Array>()
function texture(map: T.Texture) {
  let c = table.get(map)
  if (!c) {
    const image = map.image as HTMLCanvasElement
    c = new Uint32Array(image.getContext('2d')!.getImageData(0, 0, image.width, image.height).data.buffer)
    for (let i = 0; i < c.length; i++) c[i] = c[i] >>> 24 < 128 ? 0 : tone(c[i])
    table.set(map, c)
  }
  return c
}
export class SoftwareRenderer {
  readonly domElement = document.createElement('canvas')
  private ctx = this.domElement.getContext('2d', { alpha: false })!
  private image = new ImageData(1, 1)
  private frame = plane(1, 1)
  private screen = this.frame
  private world = this.frame
  private bare = this.frame
  private solidSky = false
  private seen = new WeakMap<Prop, { matrix: T.Matrix4; paint: T.Material; ticks: number }>()
  private cached = new Set<Prop>()
  private still = new Set<Prop>()
  private lightTable = new Uint32Array(256)
  private sky = new Uint32Array(1)
  private room?: T.Object3D
  private px = 48
  private zoom = 1
  private coordinates = new T.Matrix4()
  private instance = new T.Matrix4()
  private trans = new T.Matrix4()
  private shade = new T.Color()
  private opaque: Renderable[] = []
  private blended: Renderable[] = []
  private projected = new Float32Array(16384)
  private mask = new Uint8Array(1)
  // Only pixels hidden by world geometry need the second depth value.
  // The mask is reset each frame, so these buffers need no full clear.
  private hiddenColor = new Uint32Array(1)
  private hiddenDepth = new Float32Array(1)
  private focusX = 0
  private focusY = 0
  private heroRim = false
  private playerPass = false
  private actor: Renderable[] = []
  constructor() {
    init()
    this.domElement.dataset.renderer = 'cpu'
  }
  setSize(w: number, h: number, _css: boolean) {
    this.px = Math.min(52, Math.max(30, Math.floor(64 * Math.sqrt(835000 / (w * h)))))
    const sw = Math.max(2, Math.round((w * this.px) / pixels)),
      sh = Math.max(2, Math.round((h * this.px) / pixels))
    if (sw === this.image.width && sh === this.image.height) return
    this.domElement.width = sw
    this.domElement.height = sh
    this.image = new ImageData(sw, sh)
    this.screen = plane(sw, sh, this.image.data)
    this.sky = new Uint32Array(sw * sh)
    this.mask = new Uint8Array(sw * sh)
    this.hiddenColor = new Uint32Array(sw * sh)
    this.hiddenDepth = new Float32Array(sw * sh)
    this.room = undefined
  }
  private project(s: number, x: number, y: number) {
    this.coordinates.set(s, 0, 0, x, 0, -cos * s, sin * s, y, 0, sin, cos, 0, 0, 0, 0, 1)
  }
  private base(g: Run, scene: T.Scene, shell: T.Group, map: T.Mesh) {
    const sky = scene.background
    const { w, h } = this.screen
    if (sky instanceof T.Texture) {
      const c = texture(sky)
      const data = sky.image as HTMLCanvasElement
      for (let j = 0; j < h; j++) {
        const row = Math.floor((j * data.height) / h) * data.width
        for (let i = 0; i < w; i++) this.sky[j * w + i] = c[row + Math.floor((i * data.width) / w)]
      }
    } else this.sky.fill(tone(convert(sky instanceof T.Color ? sky.getHex() : 0x100f25)))
    // The camera never orbits, so cache static geometry and depth once per
    // room. Scrolling and combat close-ups sample the same world pixels.
    const mx = Math.ceil((g.room.w + 3.6) * this.px)
    const my = Math.ceil((g.room.h * sin + 6.5) * this.px)
    this.world = plane(mx * 2, my * 2)
    this.frame = this.world
    this.cached.clear()
    this.still.clear()
    this.solidSky = !(sky instanceof T.Texture)
    if (this.solidSky) this.world.color.fill(this.sky[0])
    this.project(this.px, mx, my)
    this.drawNode(map)
    shell.traverseVisible((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) this.drawNode(o)
    })
    this.room = shell
    this.bare = { ...this.world, z: this.world.z.slice(), color: this.world.color.slice() }
  }
  // Cache fixed scenery. Moving pieces such as lids and breakable objects
  // rejoin the live pass as soon as their material or transform changes.
  private resting(m: Prop) {
    const found = this.seen.get(m)
    if (!found) {
      this.seen.set(m, { matrix: m.matrixWorld.clone(), paint: m.material, ticks: 0 })
      return false
    }
    if (found.paint !== m.material || !found.matrix.equals(m.matrixWorld)) {
      found.matrix.copy(m.matrixWorld)
      found.paint = m.material
      found.ticks = 0
      return false
    }
    if (++found.ticks < 3) return false
    this.still.add(m)
    return true
  }
  private compose() {
    const now = this.still,
      last = this.cached
    let dirty = now.size !== last.size
    if (!dirty)
      for (const m of now)
        if (!last.has(m)) {
          dirty = true
          break
        }
    if (!dirty) return
    this.frame = this.world
    this.world.z.set(this.bare.z)
    this.world.color.set(this.bare.color)
    this.zoom = 1
    this.project(this.px, this.world.w * 0.5, this.world.h * 0.5)
    for (const m of now) if (!m.material.transparent) this.drawNode(m)
    for (const m of now) if (m.material.transparent) this.drawNode(m)
    this.cached = now
    this.still = last
  }
  private pan(x: number, y: number) {
    const t = this.screen,
      src = this.world
    const w = t.w,
      h = t.h,
      s = src.w,
      inv = 1 / this.zoom
    const sx = s * 0.5 - x * inv,
      sy = src.h * 0.5 - y * inv
    const dst = t.color,
      z = t.z,
      srcZ = src.z,
      col = src.color
    if (sx < 0 || sy < 0 || sx + w * inv > s || sy + h * inv > src.h || inv !== 1) {
      dst.set(this.sky)
      z.fill(emptyDepth)
    }
    const min = Math.max(0, Math.ceil(-sx / inv)),
      max = Math.min(w, Math.ceil((s - sx) / inv))
    if (min >= max) return
    const left = Math.round(sx),
      top = Math.round(sy)
    if (inv === 1) {
      const a = Math.max(0, -left),
        b = Math.min(w, s - left)
      for (let j = Math.max(0, -top); j < Math.min(h, src.h - top); j++) {
        const q = j * w,
          p = (top + j) * s + left
        dst.set(col.subarray(p + a, p + b), q + a)
        z.set(srcZ.subarray(p + a, p + b), q + a)
        if (!this.solidSky) for (let i = q + a; i < q + b; i++) if (!dst[i]) dst[i] = this.sky[i]
      }
    } else
      for (let j = 0; j < h; j++) {
        const yy = Math.floor(sy + j * inv)
        if (yy < 0 || yy >= src.h) continue
        const q = j * w,
          p = yy * s
        for (let i = min; i < max; i++) {
          const k = p + Math.floor(sx + i * inv)
          if (col[k]) {
            dst[q + i] = col[k]
            z[q + i] = srcZ[k]
          }
        }
      }
  }
  draw(g: Run, scene: T.Scene, cam: T.OrthographicCamera, shell: T.Group, map: T.Mesh) {
    scene.updateMatrixWorld()
    if (this.room !== shell) this.base(g, scene, shell, map)
    this.still.clear()
    const solid = this.opaque,
      trans = this.blended
    this.actor.length = solid.length = trans.length = 0
    for (const o of scene.children)
      if (o !== map && o !== shell)
        o.traverseVisible((m) => {
          if (
            !(m instanceof T.Mesh || m instanceof T.Sprite) ||
            !m.material.visible ||
            m.material.opacity < 0.005
          )
            return
          if (
            o.userData.scenery &&
            m instanceof T.Mesh &&
            !(m instanceof T.InstancedMesh) &&
            (!m.material.transparent || m.renderOrder === -5) &&
            this.resting(m)
          )
            return
          if (m.material.transparent) trans.push(m)
          else if (o.userData.player) this.actor.push(m)
          else solid.push(m)
        })
    this.compose()
    const f = (this.frame = this.screen)
    this.zoom = cam.zoom
    const s = this.px * cam.zoom
    const x = f.w * 0.5 - cam.position.x * s,
      y = f.h * 0.5 - (cam.position.z - 28) * s * sin
    this.pan(x, y)
    this.project(s, x, y)
    this.focusX = Math.round(x + g.player.x * s)
    this.focusY = Math.round(y + (g.player.z * sin - 1.39) * s)
    for (const o of solid) this.drawNode(o)
    // Draw the heroine against the final world depth. Mask values distinguish
    // covered samples (2) from visible samples (1). No prop ever fades away.
    const remains = g.hp > 0 ? 1 : 1 - T.MathUtils.smoothstep(deathDuration-g.collapse,.61,1.68)
    this.heroRim = g.hot || !!g.collapse
    this.playerPass = remains > 0 && this.actor.length > 0
    if (this.playerPass) this.mask.fill(0)
    for (const o of this.actor) this.drawNode(o)
    const hadActor = this.playerPass
    this.playerPass = false
    trans.sort((a, b) => a.renderOrder - b.renderOrder)
    for (const o of trans) this.drawNode(o)
    if (hadActor) this.outline(s,remains)
    const death = g.hp <= 0 ? T.MathUtils.smoothstep(deathDuration - g.collapse, 0.06, 1.56) : 0
    this.domElement.style.filter =
      death > 0 ? 'grayscale(' + death + ') brightness(' + (1 - 0.48 * death) + ')' : ''
    this.ctx.putImageData(this.image, 0, 0)
  }
  private outline(s: number, remains: number) {
    const f = this.frame,
      w = f.w
    // Only strong occlusion of the eyes needs a locator. A vase across
    // the toes should never look translucent, even during combat.
    const j = this.focusX + w * (this.focusY - Math.round(0.29 * s))
    const half = Math.max(1, Math.round(0.244 * s))
    let samples = 0
    for (let k = -1; k <= 1; k++)
      for (let i = -1; i <= 1; i++) if (this.mask[j + k * w * half + i * half] === 2) samples++
    const face = T.MathUtils.smoothstep(samples, 0, 5)
    const fill = 0.8 * T.MathUtils.smoothstep(samples, 1, 7)
    if (!this.heroRim && !samples) return
    const dx = Math.ceil(s * 3.15),
      dy = Math.ceil(s * 3.08)
    const minX = Math.max(1, this.focusX - dx),
      maxX = Math.min(w - 1, this.focusX + dx)
    const minY = Math.max(1, this.focusY - dy),
      maxY = Math.min(f.h - 1, this.focusY + dy)
    const m = this.mask
    for (let j = minY; j < maxY; j++) {
      const aboveKnee = T.MathUtils.smoothstep((this.focusY - j + 0.29 * s) / (0.244 * s), -5.6, -3.25)
      const amount = (this.heroRim ? Math.max(face, aboveKnee) : face) * remains
      const strength = this.heroRim ? Math.max(fill*remains, 0.86 * amount) : fill*remains
      for (let i = j * w + minX; i < j * w + maxX; i++) {
        if (m[i] === 2) {
          const edge = !m[i - w] || !m[i + w] || !m[i - 1] || !m[i + 1]
          if (!amount) continue
          const inner = !m[i - 2 * w] || !m[i + 2 * w] || !m[i - 2] || !m[i + 2]
          if (edge) f.color[i] = mix(f.color[i], 0xff98ebff, amount)
          else if (inner) f.color[i] = mix(f.color[i], 0xff281629, 0.92 * amount)
          else if (strength > 0) {
            // Deep aubergine shadow and a warm reflected light. Keep the
            // player's face and the true angle of the weapon inside the line.
            const c = this.hiddenColor[i]
            const lit = rgb(
              15 + (c & 255) * 1.08,
              10 + ((c >>> 8) & 255) * 0.96,
              24 + ((c >>> 16) & 255) * 0.84,
            )
            f.color[i] = mix(f.color[i], lit, strength)
          }
        } else if (this.heroRim && remains === 1) {
          if (amount && !m[i] && (m[i - 1] === 2 || m[i + 1] === 2 || m[i + w] === 2 || m[i - w] === 2))
            f.color[i] = 0xff150d1f
          else if (!m[i] && (m[i - 1] === 1 || m[i + 1] === 1 || m[i + w] === 1 || m[i - w] === 1))
            f.color[i] = 0xff201226
          else if (m[i] === 1 && !m[i - w]) f.color[i] = mix(f.color[i], 0xff8ecfff, 0.44)
        }
      }
    }
  }
  private drawNode(o: Renderable) {
    if (o instanceof T.Sprite) {
      const m = o.matrixWorld.elements
      const width = Math.hypot(m[0], m[1], m[2]) * this.px * this.zoom
      const t = this.trans.multiplyMatrices(this.coordinates, o.matrixWorld).elements
      const height = Math.hypot(m[4], m[5], m[6]) * this.px * this.zoom
      this.halo(t[12], t[13], t[14], width * 0.5, height * 0.5, o.material.color, o.material.opacity, true)
      return
    }
    if (o instanceof T.InstancedMesh) {
      for (let k = 0; k < o.count; k++) {
        o.getMatrixAt(k, this.instance)
        this.instance.premultiply(o.matrixWorld)
        if (o.instanceColor) o.getColorAt(k, this.shade)
        else this.shade.setHex(0xffffff)
        this.mesh(o, this.instance, this.shade)
      }
    } else this.mesh(o, o.matrixWorld)
  }
  private mesh(o: T.Mesh, world: T.Matrix4, tint?: T.Color) {
    const m = this.trans.multiplyMatrices(this.coordinates, world).elements
    const mat = o.material as T.MeshBasicMaterial
    const geo = o.geometry
    if (geo.userData.stamp) return this.relief(geo.userData.stamp, mat, m)
    if (o.material instanceof T.ShaderMaterial) return this.effect(o, o.material, m, tint)
    if (mat.map && geo instanceof T.PlaneGeometry) {
      if (mat.transparent) {
        this.halo(
          m[12],
          m[13],
          m[14],
          Math.hypot(m[0], m[4]) * 0.5,
          Math.hypot(m[1], m[5]) * 0.5,
          mat.color,
          mat.opacity,
          false,
        )
        return
      }
      this.textureQuad(geo, mat.map, m)
      return
    }
    this.triangles(geo, mat, m, tint)
  }
  // Relief pieces are authored as sampled colour and depth before they become
  // individual faces. Inverse mapping each joint keeps the pixels watertight
  // during rotation and costs only one sample per covered screen pixel.
  private relief(q: Skin, mat: T.MeshBasicMaterial, m: number[]) {
    const { w, h, color, z } = this.frame
    const det = m[0] * m[5] - m[1] * m[4]
    if (Math.abs(det) < 1e-8) return
    const skin = mat.userData.cloth
    const ash = skin?.ashes.value ?? mat.userData.fade?.value ?? 0
    if (ash >= 1) return
    const vl = skin?.light
    const dr = vl ? Math.sqrt(vl.x) : Math.sqrt(mat.color.r),
      dg = vl ? Math.sqrt(vl.y) : Math.sqrt(mat.color.g),
      db = vl ? Math.sqrt(vl.z) : Math.sqrt(mat.color.b)
    const dx = q.x + q.w * q.step * 0.5,
      dy = q.y - q.h * q.step * 0.5
    const off = q.z + (q.depth ? 0.026 : 0)
    const spine: Float64Array | undefined = mat.userData.spine?.projection(m, off)
    const campRig = spine?.[12]
    const pad = spine ? (campRig === 36 ? 0.16 : 0.1) * (Math.abs(m[0]) + Math.abs(m[5])) : 0
    const cx = m[12] + m[8] * off,
      cy = m[13] + m[9] * off
    const centerX = cx + m[0] * dx + m[4] * dy,
      centerY = cy + m[1] * dx + m[5] * dy
    const halfW = 1 + pad + q.step * 0.5 * (Math.abs(m[0]) * q.w + Math.abs(m[4]) * q.h)
    const halfH = 1 + pad + q.step * 0.5 * (Math.abs(m[1]) * q.w + Math.abs(m[5]) * q.h)
    const x0 = Math.max(0, Math.floor(centerX - halfW)),
      x1 = Math.min(w, Math.ceil(centerX + halfW))
    const y0 = Math.max(0, Math.floor(centerY - halfH)),
      y1 = Math.min(h, Math.ceil(centerY + halfH))
    if (x1 <= x0 || y1 <= y0) return
    const ix = m[5] / det,
      iy = -m[4] / det,
      jx = -m[1] / det,
      jy = m[0] / det
    const store = mat.depthWrite,
      alpha = mat.opacity
    const fill = this.playerPass
    const map = q.map
    const step = 1 / q.step
    const cloth = skin?.cloth
    const tip = skin?.glow
    const power = tip?.y || 0
    for (let y = y0; y < y1; y++) {
      const v = y + 0.5 - cy
      let u = (x0 + 0.5 - cx) * ix + v * iy
      let r = (x0 + 0.5 - cx) * jx + v * jy
      for (let x = x0; x < x1; x++, u += ix, r += jx) {
        let px = u,
          py = r,
          extra = 0
        // Invert the local motion around the grip/tuft before the broader
        // neck transform. Weights match Spine's shader on GPU.
        if (spine && campRig === 25 && r < 0.46) {
          for (let pass = 0; pass < 3; pass++) {
            const xx = (px + 0.036) / 0.164, yy = (py - 0.29) / 0.117
            const w = 1 - easeBand(0.21, 1, Math.sqrt(xx * xx + yy * yy))
            px = u - w * spine[13]
            py = r - w * spine[14]
            if (!w || w === 1) break
          }
        } else if (spine && campRig === 36 && u > 0.38) {
          const tuft = easeBand(0.406, 0.455, u) * (1 - easeBand(0.125, 0.56, r))
          px -= spine[13] * tuft
        }
        if (spine && u * spine[10] + r * spine[11] > spine[9] - 0.07) {
          // Invert the same smooth neck weights as the vertex shader. Only
          // the collar needs a second pass to settle on its source height.
          let mix = 0
          for (let pass = 0; pass < 2; pass++) {
            const f = Math.min(1, Math.max(0, (px * spine[10] + py * spine[11] - spine[9]) / 0.29))
            mix = f * f * (3 - 2 * f)
            let shift = 0
            if (campRig === 25) mix *= easeBand(-0.191, -0.123, px)
            if (campRig === 36) {
              mix *= (1 - easeBand(0.53, 0.665, py)) *
                (1 - easeBand(-0.444, -0.371, px) * (1 - easeBand(0.37, 0.54, py)))
              shift = spine[14] * (1 - easeBand(-0.567, -0.49, px)) * easeBand(0.331, 0.48, py)
            }
            const a = 1 + mix * spine[0],
              b = mix * spine[1],
              c = mix * spine[3],
              d = 1 + mix * spine[4]
            const du = u - mix * spine[2] - shift,
              dv = r - mix * spine[5]
            const denom = a * d - b * c
            px = (d * du - b * dv) / denom
            py = (a * dv - c * du) / denom
            if (mix === 0 || (mix === 1 && px * spine[10] + py * spine[11] >= spine[9] + 0.29)) break
          }
          extra = mix * (spine[6] * px + spine[7] * py + spine[8])
        }
        if (spine && campRig === 36 && r < 0.364 && (spine[15] || spine[16])) {
          const legX = px, legY = py
          for (let pass = 0; pass < 3; pass++) {
            const lift = px < 0
              ? spine[15] * easeBand(-0.31, -0.27, px) * (1 - easeBand(-0.2, -0.162, px))
              : spine[16] * easeBand(0.289, 0.344, px) * (1 - easeBand(0.407, 0.45, px))
            if (!lift) break
            const leg = 1 - easeBand(0.055, 0.363, py)
            const toe = 1 - easeBand(0.075, 0.225, py)
            px = legX - (0.024 * leg - 0.053 * toe) * lift
            py = legY - 0.034 * leg * lift
          }
        }
        const a = (px - q.x) * step,
          b = (q.y - py) * step
        let ax = a,
          by = b
        if (cloth) {
          if (q.piece === 1 && b > 121) {
            const bend = Math.min(1, (b - 121) / 32)
            ax -= bend * cloth.x
            by += bend * cloth.w * (0.32 + Math.abs(u) * 0.035)
          } else if (q.piece === 2) by += Math.min(1, Math.abs(u) / 25) * cloth.z
          else if (q.piece === 0)
            ax -=
              cloth.y *
              Math.max(0, Math.min(1, (20 - b) / 17, 1), Math.min(1, (b - 67) / 42, (Math.abs(u) - 24) / 25))
        }
        if (ax < 0 || ax >= q.w || by < 0 || by >= q.h) continue
        const index = (by | 0) * q.w + (ax | 0)
        const p = map[index]
        if (!p) continue
        const i = y * w + x
        const distance =
          extra + m[14] + m[2] * px + m[6] * py + m[10] * (q.z + (q.depth ? q.depth[index] : 0))
        const behind = distance < z[i]
        if (
          behind &&
          (!fill || this.mask[i] === 1 || (this.mask[i] === 2 && this.hiddenDepth[i] >= distance))
        )
          continue
        let ember = false
        if (ash > 0) {
          const t = grain(x >> 1, y >> 1)
          if (t < ash) continue
          ember = t < ash + 0.075
        }
        let hot = 0
        if (skin) {
          const k = Math.min(1, 0.1 + Math.abs(u) * 0.0162)
          hot = k * k * k * (vl.w * 180 + power * 53 * (0.6 + Math.sign(u) * tip.x * 0.4))
        }
        const c = ember
          ? 0xff74bdf9
          : tone(
              rgb(
                ((p >> 16) & 255) * dr + hot,
                ((p >> 8) & 255) * dg + 0.62 * hot,
                (p & 255) * db + 0.27 * hot,
              ),
            )
        if (behind) {
          this.mask[i] = 2
          this.hiddenColor[i] = c
          this.hiddenDepth[i] = distance
          continue
        }
        color[i] = alpha === 1 ? c : mix(color[i], c, alpha)
        if (store) z[i] = distance
        if (fill) this.mask[i] = 1
      }
    }
  }
  private textureQuad(geo: T.PlaneGeometry, map: T.Texture, m: number[]) {
    const c = texture(map),
      image = map.image as HTMLCanvasElement
    const { w, h, z, color } = this.frame
    const rise: Float32Array | undefined = geo.userData.rise
    const scale = rise ? (sin * m[6] + cos * m[10]) * geo.parameters.height * cos : 0
    const a = m[0] * geo.parameters.width,
      b = m[5] * geo.parameters.height
    if (!a || !b) return
    const x0 = Math.max(0, Math.floor(m[12] - Math.abs(a) * 0.5)),
      x1 = Math.min(w, Math.ceil(m[12] + Math.abs(a) * 0.5))
    const y0 = Math.max(0, Math.floor(m[13] - Math.abs(b) * 0.5)),
      y1 = Math.min(h, Math.ceil(m[13] + Math.abs(b) * 0.5))
    for (let y = y0; y < y1; y++) {
      const v = 0.5 - (y + 0.5 - m[13]) / b
      if (v < 0 || v >= 1) continue
      const row = Math.floor(v * image.height) * image.width
      const depth = m[14] + (0.5 - v) * geo.parameters.height * m[6]
      for (let x = x0; x < x1; x++) {
        const u = (x + 0.5 - m[12]) / a + 0.5
        if (u < 0 || u >= 1) continue
        const i = y * w + x
        const sample = row + Math.floor(u * image.width)
        const col = c[sample]
        const at = rise ? depth + rise[sample] * scale : depth
        if (col && at >= z[i]) {
          color[i] = col
          z[i] = at
        }
      }
    }
  }
  private halo(
    cx: number,
    cy: number,
    depth: number,
    rx: number,
    ry: number,
    c: T.Color,
    strength: number,
    glow: boolean,
  ) {
    if (rx < 0.5 || ry < 0.5 || strength < 0.002) return
    const { w, h, z, color } = this.frame
    const left = Math.max(0, Math.floor(cx - rx)),
      right = Math.min(w, Math.ceil(cx + rx))
    const top = Math.max(0, Math.floor(cy - ry)),
      bottom = Math.min(h, Math.ceil(cy + ry))
    const r = displayByte(c.r),
      g = displayByte(c.g),
      b = displayByte(c.b)
    const shade = rgb(r, g, b)
    const lut = this.lightTable
    if (glow)
      for (let i = 0; i < 256; i++) {
        const alpha = (i / 255) ** 4 * strength
        lut[i] = clamp(r * alpha * 0.82) | (clamp(g * alpha * 0.76) << 8) | (clamp(b * alpha * 0.76) << 16)
      }
    const inv = 1 / rx
    for (let y = top; y < bottom; y++) {
      const v = 1 - ((y + 0.5 - cy) / ry) ** 2
      if (v <= 0.155) continue
      const d = depth + (glow ? 0 : ((y + 0.5 - cy) * cos) / (sin * this.px * this.zoom)) + 0.024
      const span = Math.sqrt(v - 0.155) * rx
      const start = Math.max(left, Math.ceil(cx - 0.5 - span)),
        end = Math.min(right, Math.ceil(cx - 0.5 + span))
      const row = y * w
      let u = (start + 0.5 - cx) * inv
      for (let x = start; x < end; x++, u += inv) {
        const i = row + x
        if (d < z[i]) continue
        const t = v - u * u
        const old = color[i]
        // Blank world pixels are windows to the scrolling backdrop. A soft
        // shadow needs a receiver. Never bake it or a glow onto empty RGBA.
        if (!old || (!glow && z[i] === emptyDepth)) continue
        if (glow) {
          // Saturating RGB addition. Detect the carry out of each byte
          // before it spills into the next channel.
          const add = lut[(t * 255) | 0]
          const sum = (old & 0xffffff) + add
          const carry = (sum ^ (old & 0xffffff) ^ add) & 0x1010100
          color[i] = 0xff000000 | (sum - carry) | (carry - (carry >>> 8))
        } else color[i] = mix(old, shade, strength * t * t * t * t)
      }
    }
  }
  // Plane effects that normally use fragment shaders. Match the wave radius,
  // flame seed, breath length and wind-up clock from the live GPU uniforms.
  private effect(o: T.Mesh, mat: T.ShaderMaterial, m: number[], tint?: T.Color) {
    const { w, h, z, color } = this.frame
    const det = m[0] * m[5] - m[1] * m[4]
    if (Math.abs(det) < 0.01) return
    const xx = Math.abs(m[0]) + Math.abs(m[4]),
      yy = Math.abs(m[1]) + Math.abs(m[5])
    const x0 = Math.max(0, Math.floor(m[12] - xx * 0.5)),
      x1 = Math.min(w, Math.ceil(m[12] + xx * 0.5))
    const y0 = Math.max(0, Math.floor(m[13] - yy * 0.5)),
      y1 = Math.min(h, Math.ceil(m[13] + yy * 0.5))
    if (x0 >= x1 || y0 >= y1) return
    const s = mat.uniforms
    const type = o.userData.projection
    const jet = type === 'jet' ? mat.uniforms.current.value.image : undefined
    const texels = jet ? new Uint32Array(jet.data.buffer) : undefined
    const t = s.clock?.value ?? s.age?.value ?? 0,
      size = s.width?.value ?? 1,
      power = s.phase?.value ?? 1
    const ix = m[5] / det,
      iy = -m[4] / det,
      jx = -m[1] / det,
      jy = m[0] / det
    const turn = tint ? Math.floor(tint.g * 13) : 0
    const radius = t / size
    const lo = Math.max(0, radius - 0.54 / size) ** 2,
      hi = (radius + 0.28 / size) ** 2
    for (let y = y0; y < y1; y++) {
      const dy = y + 0.5 - m[13]
      let a = (x0 + 0.5 - m[12]) * ix + dy * iy,
        b = (x0 + 0.5 - m[12]) * jx + dy * jy
      for (let x = x0; x < x1; x++, a += ix, b += jx) {
        if (Math.abs(a) > 0.5 || Math.abs(b) > 0.5) continue
        const i = y * w + x,
          d = m[14] + m[2] * a + m[6] * b
        if (d < z[i]) continue
        const u = a * 2,
          v = b * 2
        let c = 0,
          alpha = 1
        if (tint) {
          const noise = grain((x >> 2) + turn, y >> 2)
          const l = (v + 0.92) * 0.5
          const curve = Math.abs(u + (0.47 * noise - 0.22) * l) + l * l * 0.97 + Math.max(0, -v - 0.54) * 0.87
          if (v < -0.76 - 0.14 * noise || curve > 0.924 + noise * 0.23) continue
          const heat = 0.72 - 0.68 * curve + 0.34 * tint.r + 0.2 * noise
          c =
            heat < 0.25
              ? 0xff0d2599
              : heat < 0.44
                ? 0xff1244d8
                : heat < 0.63
                  ? 0xff1974f7
                  : heat < 0.84
                    ? 0xff44b5ff
                    : 0xffabebff
        } else if (texels) {
          const column = Math.min(jet.width - 1, ((a + 0.5) * jet.width) | 0)
          const row = Math.min(jet.height - 1, ((b + 0.5) * jet.height) | 0)
          c = texels[row * jet.width + column]
          if (!c) continue
        } else if (type === 'tide') {
          const q = u * u + v * v
          if (q < lo || q > hi) continue
          const gap = Math.sqrt(q) * size - t + grain(x >> 2, y >> 2) * 0.16 - 0.08
          if (gap > 0.148) continue
          c = gap > 0.038 ? 0xff3168ad : gap > -0.068 ? 0xff61cfff : 0xff18142c
          alpha = gap < -0.068 ? 0.44 : 0.93
        } else if (type === 'scorch') {
          const q = u * u + v * v + 0.21 * grain(x >> 2, y >> 2)
          if (q > 1) continue
          c = q > 0.73 ? 0xff1939b6 : 0xff13142a
          alpha = 0.82 * Math.min(1, power * 6)
        } else if (type === 'breath') {
          const off = (Math.abs(u) * 1.43) / flameEdge(flameStart + (1 - v) * 0.5 * size)
          if (off > 1) continue
          c = off > 0.86 ? 0xff1345bc : 0xff268bfd
          alpha = 0.13 + power * 0.44
        } else {
          const edge = Math.abs(u)
          const arch = 1 - 0.32 * u * u - 0.09 * edge ** 6 - (v + 1) * 0.5
          const distance = Math.min(1 - edge, 1.5 * (1 + v), 3.2 * arch)
          if (distance <= 0) continue
          const curl = Math.sin(4 * v + t) * 0.12 + grain(x >> 3, (y + Math.floor(24 * t)) >> 3) * 0.11
          const f = 0.3 + 0.31 * Math.sin((u + curl) * 25) + 0.23 * grain(x >> 1, y >> 2) + 0.12 * (1 - v)
          c = f > 0.94 ? 0xffadf3ff : f > 0.59 ? 0xff40c1f9 : f > 0.34 ? 0xff1a7bd7 : 0xff0d4496
          const parted = 1 - (s.part?.value ?? 0) * (1 - T.MathUtils.smoothstep(edge, 0.43, 0.97)) * 0.93
          alpha = T.MathUtils.smoothstep(distance + (f - 0.5) * 0.08, 0, 0.29) * parted * (0.38 + 0.54 * f)
        }
        if (mat.depthWrite) z[i] = d
        color[i] = mix(color[i], c, alpha)
      }
    }
  }
  private triangles(geo: T.BufferGeometry, mat: T.MeshBasicMaterial, m: number[], tint?: T.Color) {
    const p = geo.attributes.position
    if (!p?.count) return
    const pos = p.array,
      cols = geo.attributes.color,
      indices = geo.index?.array
    const vc = mat.vertexColors && cols ? cols.array : undefined
    const ash = mat.userData.fade?.value ?? 0
    if (ash >= 1) return
    const fade = vc && cols.itemSize === 4
    const normals = geo.attributes.normal?.array
    const stone = geo.attributes.chisels?.array
    const light = !!normals && !mat.isMeshBasicMaterial
    const lamp = mat instanceof T.MeshLambertMaterial ? mat.emissive : undefined
    const cn = tint ?? mat.color
    const { w, h, z, color } = this.frame
    const store = mat.depthWrite,
      test = mat.depthTest
    const alpha = mat.opacity
    const flat = tone(rgb(displayByte(cn.r), displayByte(cn.g), displayByte(cn.b)))
    if (this.projected.length < pos.length) this.projected = new Float32Array((pos.length * 1.15) | 0)
    const a = this.projected
    for (let i = 0; i < pos.length; i += 3) {
      const u = pos[i],
        v = pos[i + 1],
        l = pos[i + 2]
      a[i] = m[0] * u + m[4] * v + m[8] * l + m[12] - 0.5
      a[i + 1] = m[1] * u + m[5] * v + m[9] * l + m[13] - 0.5
      a[i + 2] = m[2] * u + m[6] * v + m[10] * l + m[14]
    }
    const n = indices?.length ?? p.count
    const front = mat.side === T.FrontSide
    const orientation =
      m[0] * (m[5] * m[10] - m[6] * m[9]) +
      m[4] * (m[6] * m[8] - m[2] * m[10]) +
      m[8] * (m[2] * m[9] - m[1] * m[10])
    const winding = orientation < 0 ? 1 : -1
    for (let k = 0; k < n; k += 3) {
      const ia = indices ? indices[k] : k,
        ib = indices ? indices[k + 1] : k + 1,
        ic = indices ? indices[k + 2] : k + 2
      const l = ia * 3,
        f = ib * 3,
        o = ic * 3
      const x0 = a[l],
        y0 = a[l + 1],
        x1 = a[f],
        y1 = a[f + 1],
        x2 = a[o],
        y2 = a[o + 1]
      const dx = x1 - x0,
        dy = y1 - y0,
        sx = x2 - x0,
        sy = y2 - y0
      const det = dx * sy - dy * sx
      if (Math.abs(det) < 0.00001 || (front && det * winding > 0)) continue
      const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
        right = Math.min(w - 1, Math.floor(Math.max(x0, x1, x2)))
      if (left > right) continue
      const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
        bottom = Math.min(h - 1, Math.floor(Math.max(y0, y1, y2)))
      if (top > bottom) continue
      const id = 1 / det,
        ix = sy * id,
        iy = -sx * id,
        jx = -dy * id,
        jy = dx * id
      const depth = a[l + 2],
        du = a[f + 2] - depth,
        dv = a[o + 2] - depth
      let pigment = flat,
        opacity = alpha,
        a1 = 0,
        a2 = 0
      if (vc || light) {
        let gain = 1
        if (light && normals) {
          const nx = normals[l],
            ny = normals[l + 1],
            nz = normals[l + 2]
          gain =
            0.495 +
            0.571 * Math.max(0, -0.41 * nx + 0.815 * ny + 0.41 * nz) +
            0.289 * Math.max(0, 0.27 * nx + 0.52 * ny - 0.833 * nz)
        }
        const j = fade ? ia * 4 : l
        if (fade && vc) {
          opacity = vc[j + 3] * alpha
          a1 = vc[ib * 4 + 3] * alpha - opacity
          a2 = vc[ic * 4 + 3] * alpha - opacity
        }
        const red = displayByte(cn.r * (vc ? vc[j] : 1) * gain + (lamp?.r ?? 0))
        const green = displayByte(cn.g * (vc ? vc[j + 1] : 1) * gain + (lamp?.g ?? 0))
        const blue = displayByte(cn.b * (vc ? vc[j + 2] : 1) * gain + (lamp?.b ?? 0))
        pigment = tone(rgb(red, green, blue))
      }
      const textured = stone && stone[ia * 4 + 2] > 0
      for (let row = top; row <= bottom; row++) {
        let u = (left - x0) * ix + (row - y0) * iy,
          v = (left - x0) * jx + (row - y0) * jy
        for (let x = left; x <= right; x++, u += ix, v += jx) {
          if (u < -0.000002 || v < -0.000002 || u + v > 1.000002) continue
          const i = row * w + x,
            d = depth + u * du + v * dv
          const behind = test && d < z[i] - 0.00001
          if (
            behind &&
            (!this.playerPass || this.mask[i] === 1 || (this.mask[i] === 2 && this.hiddenDepth[i] >= d))
          )
            continue
          let c = pigment
          if (textured && stone) {
            const q = ia * 4,
              r = ib * 4,
              s = ic * 4
            const x0 = stone[q] * (1 - u - v) + stone[r] * u + stone[s] * v
            const y0 = stone[q + 1] * (1 - u - v) + stone[r + 1] * u + stone[s + 1] * v
            const shadow = stone[q + 2] - x0 < 1 || stone[q + 3] - y0 < 1
            const lit = x0 < 1 || y0 < 1
            const flake = grain(x >> 2, row >> 2)
            const value = (lit ? 1.1 : shadow ? 0.68 : 1) * (0.849 + 0.19 * flake + 0.117 * grain(x, row))
            const warm = lit && flake > 0.22 ? 17 : 0
            c = rgb(
              (c & 255) * value + warm,
              ((c >> 8) & 255) * value + warm * 0.78,
              ((c >> 16) & 255) * value + warm * 0.51,
            )
          }
          if (ash > 0) {
            const t = grain(x >> 1, row >> 1)
            if (t < ash) continue
            if (t < ash + 0.075) c = rgb(237, 189, 129)
          }
          const blend = fade ? opacity + u * a1 + v * a2 : opacity
          if (blend <= 0.001) continue
          if (behind) {
            this.mask[i] = 2
            this.hiddenColor[i] = c
            this.hiddenDepth[i] = d
            continue
          }
          if (this.playerPass) this.mask[i] = 1
          if (store) z[i] = d
          color[i] = blend >= 0.999 ? c : mix(color[i], c, blend)
        }
      }
    }
  }
}
