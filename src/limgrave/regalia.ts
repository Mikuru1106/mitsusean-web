import * as T from 'three'

// Both the wielder and the pickup use this geometry. In hand the owner
// rotates the local grip about the origin. In flight the wheel rotates
// about its centre instead, so the blades stay on the projectile path.
export const wheelCentre = 0.27
export const gemTip = 1.106
type Point = [number, number, number]
const ink = 0x191524
const gold = [0xf5cf83, 0xe5b267, 0xaf6940, 0x683532, 0x573433, 0x925434, 0xc2894c, 0xffdf99]
const silk = [0x975354, 0x703940, 0x452131, 0x24172a, 0x211624, 0x432638, 0x542237, 0x7e4143]
const wood = [0xbc815f, 0x9e5740, 0x663a3a, 0x352037, 0x251735, 0x41212c, 0x754236, 0xa75a3c]
const dark = [ink, ink, 0x311e30, ink, ink, ink, ink, 0x3b2a40]

class Enamel {
  private xyz: number[] = []
  private rgb: number[] = []
  private indices: number[] = []
  private paint = new T.Color()
  face(a: Point, b: Point, c: Point, d: Point, col: number) {
    const n = this.xyz.length / 3
    this.paint.setHex(col)
    for (const p of [a, b, c, d]) {
      this.xyz.push(...p)
      this.rgb.push(this.paint.r, this.paint.g, this.paint.b)
    }
    this.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  band(prev: Point[], next: Point[], palette: number[], rot = 0) {
    for (let i = 0; i < prev.length; i++) {
      const j = (i + 1) % prev.length
      this.face(prev[i], prev[j], next[j], next[i], palette[(i + rot) % palette.length])
    }
    return next
  }
  mesh() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.indices)
    return new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  }
}

const octagon = (z: number, r: number, x = 0, y = 0, phase = 0) =>
  Array.from({ length: 8 }, (_, i): Point => {
    const theta = ((i - 0.5) * Math.PI) / 4 + phase
    return [x + r * Math.sin(theta), y + r * Math.cos(theta), z]
  })
export function glintstone() {
  const b = new Enamel()
  let rim = octagon(-0.288, 0)
  const band = (z: number, r: number, p: number[], twist = 0, rot = 0) => {
    rim = b.band(rim, octagon(z, r, 0, 0, twist), p, rot)
  }
  const pewter = [0xfff5e0, 0xcac9c4, 0x888391, 0x605964, 0x282135, 0x4b4452, 0x878498, 0xcac9c4]
  const violet = [0xf0edff, 0x9bb4ff, 0x778ce6, 0x6252ac, 0x29214f, 0x534794, 0x7367bb, 0xc3c8ff]
  band(-0.42, 0.038, dark)
  band(-0.415, 0.051, pewter)
  band(-0.366, 0.047, pewter)
  band(-0.356, 0.038, dark)
  band(0.55, 0.039, wood)
  for (let i = 0; i < 6; i++) band(0.575 + i * 0.035, 0.05, i % 2 ? silk : wood, i * 0.21)
  band(0.81, 0.051, wood)
  band(0.835, 0.068, pewter)
  band(0.87, 0.061, dark)
  band(0.917, 0.069, pewter)
  band(0.95, 0.094, violet)
  band(1.026, 0.088, violet, 0.18)
  band(1.083, 0.06, violet, 0.27)
  band(gemTip, 0, violet)
  // Short split ferrule. One wood spur rises slightly above the other.
  for (const s of [-1, 1]) {
    let branch = octagon(0.671, 0.024, 0, s * 0.021)
    branch = b.band(branch, octagon(0.82, 0.028, 0, s * 0.087), wood)
    branch = b.band(branch, octagon(0.915, 0.024, 0, s * 0.117), pewter)
    b.band(branch, octagon(0.995 + s * 0.045, 0, 0, s * 0.084), pewter)
  }
  return b.mesh()
}

// Hollow, banded bronze vessel. The forward hand supports the belly,
// while the muzzle centre stays aligned with the socket in the hand rig.
export function jarCannon() {
  const b = new Enamel()
  const bronze = [0xddad68, 0xa7693d, 0x815336, 0x59302b, 0x36202a, 0x522c2a, 0x805133, 0xb57c4f]
  const patina = [0x986a45, 0x694431, 0x55323a, 0x36222d, 0x231628, 0x38232e, 0x553537, 0x7f5341]
  let edge = octagon(0.11, 0, 0, 0.11)
  function ring(z: number, radius: number, palette: number[]) {
    edge = b.band(edge, octagon(z, radius, 0, 0.11), palette)
  }
  ring(0.06, 0.084, dark)
  ring(0.12, 0.13, patina)
  ring(0.13, 0.148, gold)
  ring(0.16, 0.146, bronze)
  ring(0.17, 0.135, dark)
  ring(0.247, 0.225, bronze)
  ring(0.326, 0.237, patina)
  ring(0.344, 0.245, gold)
  ring(0.384, 0.234, bronze)
  ring(0.398, 0.2, dark)
  ring(0.457, 0.145, bronze)
  ring(0.48, 0.113, patina)
  ring(0.493, 0.127, gold)
  ring(0.531, 0.121, bronze)
  ring(0.54, 0.096, dark)
  ring(0.661, 0.1, bronze)
  ring(0.775, 0.147, bronze)
  ring(0.792, 0.173, gold)
  ring(0.824, 0.173, patina)
  ring(0.84, 0.17, gold)
  ring(0.84, 0.131, bronze)
  ring(0.791, 0.11, patina)
  ring(0.666, 0.077, dark)
  ring(0.618, 0, dark)
  for (const s of [-1, 1]) {
    // A pair of bronze carrying loops with a visible gap.
    const eye = (a: number) =>
      octagon(0, 0.022).map(
        ([x, y]): Point => [
          s * (0.207 + x),
          0.162 + (0.114 + y) * Math.cos(a),
          0.32 + (0.114 + y) * Math.sin(a),
        ],
      )
    let loop = eye(0)
    for (let n = 1; n <= 12; n++) loop = b.band(loop, eye((Math.PI * n) / 6), n % 3 ? bronze : gold)
  }
  // Curved wooden grip and brass trigger bow.
  const cross = (z: number, y: number, r: number) => octagon(z, r).map(([x, h]): Point => [x, y, z + h])
  edge = cross(-0.088, -0.19, 0)
  edge = b.band(edge, cross(-0.088, -0.18, 0.076), dark)
  edge = b.band(edge, cross(-0.079, -0.15, 0.078), gold)
  edge = b.band(edge, cross(-0.063, -0.139, 0.063), dark)
  edge = b.band(edge, cross(-0.006, -0.038, 0.054), wood)
  edge = b.band(edge, cross(0.008, 0.067, 0.077), silk)
  edge = b.band(edge, cross(0.014, 0.125, 0.086), bronze)
  b.band(edge, cross(0.014, 0.151, 0), dark)
  edge = octagon(0.002, 0.059, 0, 0.103)
  edge = b.band(edge, octagon(0.055, 0.09, 0, 0.108), gold)
  b.band(edge, octagon(0.112, 0.108, 0, 0.11), bronze)
  edge = octagon(-0.012, 0.019, 0, -0.1)
  edge = b.band(edge, octagon(0.094, 0.016, 0, -0.123), bronze)
  edge = b.band(edge, octagon(0.158, 0.018, 0, -0.096), gold)
  b.band(edge, octagon(0.184, 0.023, 0, 0.044), bronze)
  // Cast ridges follow the facets of the jar, with tarnish between them.
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * i) / 4
    const stud = (z: number, r: number, w: number) => octagon(z, w, Math.sin(a) * r, 0.11 + Math.cos(a) * r)
    edge = stud(0.173, 0.124, 0.004)
    edge = b.band(edge, stud(0.251, 0.215, 0.021), gold)
    edge = b.band(edge, stud(0.31, 0.228, 0.01), bronze)
    b.band(edge, stud(0.346, 0.231, 0.004), gold)
    edge = stud(0.398, 0.185, 0.018)
    edge = b.band(edge, stud(0.434, 0.156, 0.029), gold)
    b.band(edge, stud(0.513, 0.11, 0.005), bronze)
  }
  return b.mesh()
}

export function windwheel() {
  const b = new Enamel()
  // Wrapped grip crosses the palm. Two hooked blades leave an open centre
  // and a clear gap between their points even at the smallest pickup size.
  const cross = (x: number, r: number) => octagon(x, r).map(([z, y]): Point => [x, y, z])
  for (const s of [-1, 1]) {
    let grip = cross(0, 0.035)
    for (let j = 1; j <= 3; j++) grip = b.band(grip, cross(s * j * 0.033, 0.035), j % 2 ? wood : silk)
    const loop = (a: number) =>
      octagon(0, 0.037).map(
        ([z, y]): Point => [s * (0.146 + z) * Math.sin(a), y, 0.113 - (0.146 + z) * Math.cos(a)],
      )
    b.band(grip, loop(0.78), gold)
    grip = loop(0)
    for (let j = 1; j <= 11; j++) grip = b.band(grip, loop((j * Math.PI) / 11), j % 3 ? gold : wood)
    b.band(loop(1.56), cross(s * 0.256, 0.044), gold)
    const arc = (a: number, r: number, h: number): Point => [
      s * r * Math.sin(a),
      h,
      wheelCentre + r * Math.cos(a),
    ]
    const facet = (a: number, r: number, w: number) => [
      arc(a, r - w, 0),
      arc(a, r - 0.76 * w, w * 0.48),
      arc(a, r - 0.22 * w, w * 0.57),
      arc(a, r + 0.46 * w, w * 0.39),
      arc(a, r + w, 0),
      arc(a, r + 0.46 * w, -w * 0.39),
      arc(a, r - 0.22 * w, -w * 0.57),
      arc(a, r - 0.76 * w, -w * 0.48),
    ]
    const steel = [ink, 0x675061, 0xb1a29c, 0xfff1cb, 0xd8d4cb, 0x928899, 0x4e4356, ink]
    let edge = facet(2.58, 0.324, 0.037)
    edge = b.band(edge, facet(2.35, 0.355, 0.078), gold)
    for (let i = 1; i <= 13; i++) {
      const t = i / 13
      const radius =
        0.355 + (s > 0 ? 0.048 : -0.032) * Math.sin(t * Math.PI) - (s > 0 ? 0.096 : 0.167) * t ** 5
      edge = b.band(
        edge,
        facet(2.35 - (s > 0 ? 2.55 : 1.75) * t, radius, 0.068 * (1 - t ** 4)),
        i === 1 ? gold : steel,
      )
    }
    if (s < 0) continue
    edge = facet(1.97, 0.337, 0.036)
    edge = b.band(edge, facet(1.76, 0.284, 0.042), gold)
    edge = b.band(edge, facet(1.38, 0.231, 0.034), steel)
    b.band(edge, facet(0.87, 0.224, 0), steel)
  }
  return b.mesh()
}
