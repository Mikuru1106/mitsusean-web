import * as T from 'three'

// The upper arm, sleeve and vambrace are one continuous surface. Stations
// straddle the elbow, transported by the bend plane of a two-link arm. No
// image or captured patch is used as a moving joint. Distances are in the
// actor's local camera basis (+Y towards crown, +Z towards observer).
type Ramp = T.Color[]
type Ring = [number, number, Ramp, number?]
const ink = new T.Color(0x211528)
const ramp = (...colors: number[]): Ramp => colors.map((x) => new T.Color(x))
const seam = [ink, ink, ink, ink, ink]
const black = ramp(0x201526, 0x302232, 0x413643, 0x594e5b, 0x786973)
const lace = ramp(0x603c50, 0xb593a2, 0xe1c6ca, 0xfff1e9, 0xfffbed)
const skin = ramp(0x843f44, 0xc97d70, 0xf5ad9b, 0xffd3bc, 0xffecd5)
const iron = ramp(0x3b293b, 0x5d404f, 0x937074, 0xd8a28c, 0xffebc9)
const steel = ramp(0x2e1e31, 0x473043, 0x745164, 0xb08483, 0xf4c3a4)
const gold = ramp(0x6d3340, 0xa15437, 0xd78b43, 0xffc368, 0xffedb3)
const hide = ramp(0x361f2a, 0x573039, 0x7d4545, 0xb86b51, 0xd89970)
const gauze = ramp(0x533140, 0x87544e, 0xc18369, 0xe9a577, 0xffd69f)
const dusky = ramp(0x422430, 0x78414a, 0xac6658, 0xdb8f74, 0xffc89a)
const ash = ramp(0x4a2d40, 0x704452, 0x9d6566, 0xc88a79, 0xe6b093)
const horn = ramp(0x5e3349, 0x99615c, 0xc48b81, 0xeabda2, 0xffe3b9)

export type Costume =
  | 'maid'
  | 'sentry'
  | 'elite'
  | 'archer'
  | 'outlaw'
  | 'rider'
  | 'smith'
  | 'warrior'
  | 'lord'
  | 'omen'
type Cut = { skin: Ramp; hand: number; sleeve: Ring[] }
function cut(style: Costume): Cut {
  if (style === 'maid')
    return {
      skin,
      hand: 0.88,
      sleeve: [
        [-0.36, 0.01, black],
        [-0.26, 0.68, black],
        [-0.08, 0.97, black],
        [0.22, 1.07, black],
        [0.53, 0.91, black],
        [0.77, 0.84, black],
        [0.99, 0.88, black],
        [1.23, 0.89, black],
        [1.45, 1, black],
        [1.51, 1.01, seam],
        [1.56, 1.08, lace],
        [1.68, 1.1, lace],
        [1.77, 1.14, seam],
        [1.837, 1.08, skin],
        [1.85, 0.62, skin],
        [2, 0.38, skin],
        [2.042, 0.01, skin],
      ],
    }
  if (style === 'smith')
    return {
      skin: ash,
      hand: 1.013,
      sleeve: [
        [-0.402, 0.01, ash],
        [-0.302, 0.763, ash, -0.04],
        [-0.116, 1.069, ash],
        [0.162, 1.139, ash, 0.054],
        [0.293, 1.112, ash, -0.12],
        [0.354, 1.121, ash, 0.06],
        [0.552, 1.018, ash],
        [0.737, 0.927, ash, -0.166],
        [0.883, 0.817, ash, -0.213],
        [1.035, 0.851, ash],
        [1.25, 0.908, ash, 0.06],
        [1.39, 0.891, seam],
        [1.446, 0.959, hide, -0.143],
        [1.505, 0.984, gold, -0.09],
        [1.548, 0.988, hide],
        [1.674, 0.945, seam],
        [1.734, 0.881, ash],
        [1.85, 0.63, ash],
        [2, 0.48, ash],
        [2.05, 0.02, ash],
      ],
    }
  if (style === 'omen')
    return {
      skin: horn,
      hand: 1,
      sleeve: [
        [-0.38, 0.01, hide],
        [-0.166, 1.37, hide],
        [0.026, 1.464, gold],
        [0.177, 1.451, hide],
        [0.249, 1.252, seam],
        [0.272, 1.035, ash, -0.2],
        [0.406, 1.139, ash],
        [0.59, 1.113, ash, 0.08],
        [0.77, 0.949, horn],
        [0.897, 0.893, ash, -0.124],
        [1, 0.85, ash, -0.266],
        [1.12, 0.971, ash],
        [1.247, 1.032, horn],
        [1.403, 0.982, horn, 0.06],
        [1.512, 0.886, ash, -0.153],
        [1.561, 0.899, hide],
        [1.636, 0.879, gauze, -0.27],
        [1.701, 0.828, hide],
        [1.779, 0.79, ash],
        [1.91, 0.69, horn],
        [2, 0.57, horn],
        [2.065, 0.02, horn],
      ],
    }
  if (style === 'outlaw' || style === 'warrior') {
    const hero = style === 'warrior',
      fabric = hero ? hide : gauze
    return {
      skin: hero ? hide : gauze,
      hand: 0.88,
      sleeve: [
        [-0.33, 0.01, fabric],
        [-0.2, 0.89, fabric],
        [0.02, 1.13, fabric],
        [0.37, 1.132, seam],
        [0.441, 1.025, dusky],
        [0.85, 0.836, dusky],
        [1, 0.78, hide],
        [1.15, 0.9, hero ? gold : hide],
        [1.21, 0.93, hide],
        [1.54, 0.86, hide],
        [1.64, 0.86, hero ? gold : seam],
        [1.74, 0.907, hero ? hide : gauze],
        [1.85, 0.65, hero ? hide : gauze],
        [2.04, 0.01, hide],
      ],
    }
  }
  const royal = style === 'lord',
    rider = style === 'rider',
    rich = royal || rider || style === 'elite'
  const shell = rider ? gold : rich ? steel : iron,
    trim = rich || style === 'archer' ? gold : hide
  return {
    skin: royal ? gauze : rider ? gold : hide,
    hand: royal ? 0.83 : 0.831,
    sleeve: [
      [-0.491, 0.01, shell],
      [-0.457, 0.552, shell, -0.023],
      [-0.334, 0.851, shell, 0.064],
      [-0.181, 1.065, shell, 0.108],
      [0.004, 1.164, shell],
      [0.127, 1.208, shell, -0.149],
      [0.192, 1.18, trim, -0.074],
      [0.236, 1.26, trim, 0.141],
      [0.323, 1.245, seam],
      [0.397, 1.127, shell, -0.09],
      [0.508, 1.061, shell],
      [0.612, 1.1, shell, -0.135],
      [0.673, 1.074, seam],
      [0.738, 0.877, black],
      [0.927, 0.821, black],
      [1, 0.939, shell],
      [1.113, 1.133, trim, 0.09],
      [1.19, 1.11, trim, -0.201],
      [1.24, 1.099, shell],
      [1.437, 1.021, shell, 0.046],
      [1.535, 0.984, shell, -0.168],
      [1.6, 0.967, trim],
      [1.696, 0.924, seam],
      [1.76, 0.797, hide],
      [1.83, 0.68, royal ? gauze : hide],
      [2.05, 0.01, hide],
    ],
  }
}

// A second, reversed hull inks only the outside of the volume. The same
// vertex data goes through the depth test on the CPU and GPU.
const sides = 10
const circle = Array.from({ length: sides }, (_, j) => {
  const a = ((j + 0.25) * 2 * Math.PI) / sides
  return [Math.cos(a), Math.sin(a)]
})
function skinMesh(profile: Ring[], mat: T.MeshBasicMaterial) {
  const geometry = new T.BufferGeometry()
  const faces = (profile.length - 1) * sides
  const n = faces * 4
  const pos = new T.BufferAttribute(new Float32Array(6 * n), 3)
  const col = new T.BufferAttribute(new Float32Array(6 * n), 3)
  pos.setUsage(T.DynamicDrawUsage)
  col.setUsage(T.DynamicDrawUsage)
  const indices: number[] = []
  for (let v = 0; v < n; v += 4) {
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3)
    const b = v + n
    indices.push(b + 2, b + 1, b, b + 3, b + 2, b)
    for (let i = 0; i < 4; i++) col.setXYZ(b + i, ink.r, ink.g, ink.b)
  }
  geometry.setAttribute('position', pos)
  geometry.setAttribute('color', col)
  geometry.setIndex(indices)
  const mesh = new T.Mesh(geometry, mat)
  mesh.frustumCulled = false
  mesh.userData.transient = true
  const buffer = pos.array
  const last = profile.length - 1
  function station(
    i: number,
    c: T.Vector3,
    u: T.Vector3,
    v: T.Vector3,
    width: number,
    outline: number,
    cap: number,
  ) {
    const [, , colors, boost = 0] = profile[i]
    const r = width * profile[i][1]
    const outer = r + outline
    // A little axial endcap on closed profiles prevents the ink from
    // exposing pinholes as the wrist rolls through an end-on pose.
    const ex = (u.y * v.z - u.z * v.y) * cap,
      ey = (u.z * v.x - u.x * v.z) * cap,
      ez = (u.x * v.y - u.y * v.x) * cap
    let idx = i * sides * 4
    const lu = -0.482 * u.x + 0.716 * u.y + 0.514 * u.z
    const lv = -0.482 * v.x + 0.716 * v.y + 0.514 * v.z
    for (let j = 0; j < sides; j++, idx += 4) {
      const [cu, cv] = circle[j],
        next = (j + 1) % sides
      const x = u.x * cu + v.x * cv,
        y = u.y * cu + v.y * cv,
        z = u.z * cu + v.z * cv
      const prev = j ? idx - 4 : idx + 4 * sides - 4
      if (i < last) {
        const intensity = (lu * (cu + circle[next][0]) + lv * (cv + circle[next][1])) * 0.5 + boost
        const tone =
          colors[
            intensity < -0.4 ? 0 : intensity < 0.07 ? 1 : intensity < 0.54 ? 2 : intensity < 0.842 ? 3 : 4
          ]
        for (let k = idx; k < idx + 4; k++) col.setXYZ(k, tone.r, tone.g, tone.b)
      }
      const dx = c.x + x * r,
        dy = c.y + y * r,
        dz = c.z + z * r
      const bx = c.x + x * outer + ex,
        by = c.y + y * outer + ey,
        bz = c.z + z * outer + ez
      for (let k = 0; k < 4; k++) {
        if ((k < 2 && i === last) || (k >= 2 && i === 0)) continue
        const key = 3 * ((k === 0 || k === 3 ? idx : prev) + k - (k >= 2 ? 4 * sides : 0))
        buffer[key] = dx
        buffer[key + 1] = dy
        buffer[key + 2] = dz
        buffer[key + 3 * n] = bx
        buffer[key + 3 * n + 1] = by
        buffer[key + 3 * n + 2] = bz
      }
    }
  }
  return {
    mesh,
    station,
    commit() {
      pos.needsUpdate = col.needsUpdate = true
    },
  }
}

const V = T.Vector3
const along = new V(),
  bend = new V(),
  width = new V(),
  d1 = new V(),
  d2 = new V(),
  axis = new V(),
  edge = new V(),
  centre = new V()
const normal = new V(0, 0, 1)
const thumbTop = new V(),
  thumbSide = new V(),
  tangent = new V(),
  tip = new V()
function frame(t: T.Vector3, side: T.Vector3) {
  width.crossVectors(side, t)
  if (width.lengthSq() < 0.000001) width.set(1, 0, 0)
  width.normalize()
  edge.crossVectors(t, width)
}

export class Arm {
  readonly root = new T.Group()
  readonly shoulder = new V()
  readonly elbow = new V()
  readonly palm = new V()
  readonly pole = new V()
  readonly material = new T.MeshBasicMaterial({ vertexColors: true, side: T.FrontSide })
  readonly upper: number
  readonly lower: number
  readonly radius: number
  readonly grip: number
  readonly span: number
  private sleeve
  private knuckles
  private coat
  private fingers: Ring[]
  private thumb
  private thenar: Ring[]
  private side: number
  constructor(style: Costume, reach: number, radius: number, side = 1) {
    this.side = side
    this.root.name = side === 1 ? 'sword-arm' : 'off-arm'
    this.upper = reach * 0.477
    this.lower = reach - this.upper
    this.span = reach
    this.radius = radius
    const spec = cut(style)
    const p = spec.skin
    this.grip = radius * spec.hand
    this.coat = spec.sleeve
    this.sleeve = skinMesh(spec.sleeve, this.material)
    // The grip centre is inside the fist. Creases mark the curl of the
    // fingers, and the thumb crosses them on the outside of the weapon.
    this.fingers = [
      [-1, 0.037, p],
      [-0.876, 0.642, p],
      [-0.744, 0.827, p],
      [-0.59, 0.845, p, -0.394],
      [-0.535, 0.806, p],
      [-0.412, 0.965, p, 0.101],
      [-0.224, 0.965, p, -0.477],
      [-0.166, 0.87, p],
      [-0.066, 1, p, 0.031],
      [0.136, 1, p, -0.414],
      [0.204, 0.895, p],
      [0.327, 0.952, p],
      [0.573, 0.901, p],
      [0.74, 0.829, p],
      [0.894, 0.623, p],
      [0.986, 0.05, p],
    ]
    this.thenar = [
      [-1, 0.031, p],
      [-0.791, 0.834, p],
      [-0.328, 1.031, p],
      [0.121, 0.977, p, -0.037],
      [0.355, 0.812, p, 0.036],
      [0.703, 0.886, p, 0.064],
      [0.885, 0.606, p],
      [1, 0.08, p],
    ]
    this.thumb = skinMesh(this.thenar, this.material)
    this.knuckles = skinMesh(this.fingers, this.material)
    this.thumb.mesh.name = 'thumb'
    this.root.add(this.sleeve.mesh, this.knuckles.mesh, this.thumb.mesh)
    this.sleeve.mesh.name = 'continuous-sleeve'
    this.knuckles.mesh.name = 'gripping-hand'
  }
  // Clamp to the reachable sphere before a weapon and its socket are
  // positioned. This same point is used for recoil, blocks and finishers.
  constrain(target: T.Vector3) {
    this.palm.copy(target).sub(this.shoulder)
    if (this.palm.lengthSq() < 1e-8) this.palm.y = -1
    this.palm.clampLength(this.span * 0.213, this.span * 0.998)
    return this.palm.add(this.shoulder)
  }
  solve(target: T.Vector3, shaft?: T.Vector3) {
    const s = this.shoulder,
      h = this.constrain(target),
      a = this.upper,
      b = this.lower
    along.subVectors(h, s)
    const length = along.length()
    along.multiplyScalar(1 / length)
    const run = (a * a - b * b + length * length) / (2 * length)
    bend.copy(this.pole).addScaledVector(along, -along.dot(this.pole))
    if (bend.lengthSq() < 0.0001) {
      bend.set(0, -0.7, 0.6).addScaledVector(along, 0.7 * along.y - 0.6 * along.z)
      if (bend.lengthSq() < 0.01) bend.set(1, 0, 0)
    }
    bend.normalize()
    const e = this.elbow
      .copy(s)
      .addScaledVector(along, run)
      .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - run * run)))
    d1.subVectors(e, s).normalize()
    d2.subVectors(h, e).normalize()
    frame(along, bend)
    const ink = Math.min(0.031, Math.max(0.016, this.radius * 0.167))
    const last = this.coat.length - 1
    for (let i = 0; i <= last; i++) {
      const t = this.coat[i][0]
      // Rotate cross-sections about the common hinge. At the bend the
      // inside crease compresses and the outside of the fabric stretches.
      const f = T.MathUtils.smoothstep(t, 0.53, 1.49)
      axis.copy(d1).lerp(d2, f).normalize()
      edge.crossVectors(axis, width)
      centre.copy(e).addScaledVector(t <= 1 ? d1 : d2, (t - 1) * (t <= 1 ? a : b))
      if (t > 0.61 && t < 1.39)
        centre.addScaledVector(bend, -0.155 * this.radius * (1 - d1.dot(d2)) * (1 - Math.abs(t - 1) / 0.39))
      const cap = i === 0 ? -ink : i === last ? ink : 0
      this.sleeve.station(i, centre, width, edge, this.radius, ink, cap)
    }
    this.sleeve.commit()
    axis.copy(shaft || d2)
    if (axis.lengthSq() < 1e-7) axis.copy(d2)
    axis.normalize()
    frame(axis, Math.abs(axis.z) > 0.97 ? bend : normal)
    for (let i = 0; i < this.fingers.length; i++) {
      const t = this.fingers[i][0]
      centre.copy(h).addScaledVector(axis, t * this.grip)
      this.knuckles.station(i, centre, width, edge, this.grip, ink * 0.79, t * ink * 0.68)
    }
    this.knuckles.commit()
    const full = this.grip
    const side = this.side
    thumbTop
      .copy(axis)
      .multiplyScalar(0.821)
      .addScaledVector(width, 0.572 * side)
    for (let i = 0; i < this.thenar.length; i++) {
      const t = this.thenar[i][0]
      tip
        .copy(h)
        .addScaledVector(axis, (0.342 - 0.396 * t) * full)
        .addScaledVector(width, (0.598 * t - 0.154) * side * full)
        .addScaledVector(edge, (0.866 - 0.279 * t * t) * full)
      tangent
        .copy(width)
        .multiplyScalar(0.598 * side)
        .addScaledVector(axis, -0.396)
        .addScaledVector(edge, -0.558 * t)
        .normalize()
      thumbSide.crossVectors(tangent, thumbTop).normalize()
      this.thumb.station(i, tip, thumbTop, thumbSide, full * 0.442, ink * 0.51, t * ink * 0.46)
    }
    this.thumb.commit()
    return h
  }
}
