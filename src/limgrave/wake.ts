import * as T from 'three'
import { bladeSpace, type Point, type Room } from './routes.ts'
import type { StoneContact } from './stance.ts'

// A fan on the free side of the struck surface. The edge carries sparks
// along its tangent, whereas a thrust kicks them directly back. Draw the
// short streaks on the simulation clock so they freeze during hit-stop.
export function stoneFlecks(
  stone: StoneContact | undefined,
  put: (x: number, y: number, z: number, size: number, color: number) => void,
  axis: { y: number; z: number },
  room: Room,
) {
  if (!stone || stone.age >= 0.21) return
  const { at, normal: n, tangent, age, power } = stone
  const u = age / 0.21
  const count = Math.round(5 + 6 * power)
  for (let k = 0; k < count; k++) {
    const angle = tangent * 0.66 + 0.74 * Math.sin(2.4 * k)
    const c = Math.cos(angle), s = Math.sin(angle)
    const x = n.x * c - n.z * s, z = n.z * c + n.x * s
    const length = (0.07 + (k % 4) * 0.042 + u * (0.57 + (k % 5) * 0.165)) * power
    const r = bladeSpace(room, at, x, z, length, 0.012)
    const size = (0.036 + 0.033 * power) * (1 - u)
    for (let j = 0; j < 3; j++) {
      const d = r * (1 - j * 0.118)
      const h = 0.93 + (0.21 + 0.74 * Math.cos(k * 2.84)) * d - 7 * age * age
      put(
        at.x + d * x,
        Math.max(0.06, h) + axis.y * 6,
        at.z + d * z + axis.z * 6,
        size * (1 - j * 0.21),
        j === 0 ? 0xfff4cd : k % 3 === 0 ? 0xff8b36 : 0xffca6b,
      )
    }
  }
}

// Single tapered trace shared by all blades. A light rim leads a broad,
// translucent wake which vanishes at both ends, well before recovery ends.
const n = 29,
  bands = [0, 0.61, 0.88, 1]
export class Sweep {
  private buf = new T.BufferGeometry()
  private pos = new T.BufferAttribute(new Float32Array((n + 1) * 4 * 3), 3)
  private colors = new T.BufferAttribute(new Float32Array((n + 1) * 4 * 4), 4)
  private wash = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  mesh = new T.Mesh(this.buf, this.wash)
  private pigment = new T.Color()
  constructor() {
    const index: number[] = []
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 3; i++) {
        const k = 4 * j + i
        index.push(k, k + 1, k + 4, k + 4, k + 1, k + 5)
      }
    this.buf.setAttribute('position', this.pos.setUsage(T.DynamicDrawUsage))
    this.buf.setAttribute('color', this.colors.setUsage(T.DynamicDrawUsage))
    this.buf.setIndex(index)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.mesh.renderOrder = 3
    this.mesh.userData.transient = true
  }
  hide() {
    this.mesh.visible = false
  }
  trace(
    angle: number,
    span: number,
    t: number,
    reach: number,
    height: number,
    color: number,
    warm: number,
    alpha = 1,
    tilt = 0.22,
    thrust = false,
    scale = 1,
    room?: Room,
    origin?: Point,
  ) {
    if (t <= 0.01 || t > 1.36 || alpha < 0.03) {
      this.hide()
      return
    }
    this.mesh.visible = true
    const tip = Math.min(t, 1)
    const tail = Math.max(0, t - (thrust ? 0.79 : 0.57))
    const fading = 1 - T.MathUtils.smoothstep(t, 0.88, 1.36)
    const width = (thrust ? 0.11 : 0.18 * reach) * scale
    for (let j = 0; j <= n; j++) {
      const u = j / n
      const v = tail + (tip - tail) * u
      const a = angle + span * (2 * v - 1)
      const dx = Math.sin(a),
        dz = Math.cos(a)
      const space =
        room && origin ? bladeSpace(room, origin, dx, dz, reach, thrust ? width + 0.018 : 0.041) : reach
      const exposure = T.MathUtils.smoothstep(space / reach, 0.1, 0.75)
      const curve = Math.max(0, Math.sin(u ** 1.51 * Math.PI)) ** 0.72
      const h = height + (1 - v) * tilt
      const weight = Math.min(1, Math.sin(u * Math.PI) ** 0.52 * 1.45)
      for (const [i, b] of bands.entries()) {
        const r = space - (1 - b) * Math.min(width, space * 0.52) * curve
        const rad = thrust ? Math.min(space, reach * (0.22 + 0.78 * v)) : r
        const shift = thrust ? (2 * b - 1) * width * curve : 0
        const p = 4 * j + i
        this.pos.setXYZ(p, dx * rad + dz * shift, h + 0.036 * b, dz * rad - dx * shift)
        const c = this.pigment.setHex(i < 2 ? color : warm)
        const opacity =
          alpha * weight * fading * exposure * (i === 0 ? 0 : i === 1 ? 0.23 : i === 2 ? 0.87 : 0.94)
        this.colors.setXYZW(p, c.r, c.g, c.b, opacity)
      }
    }
    this.pos.needsUpdate = this.colors.needsUpdate = true
  }
}
