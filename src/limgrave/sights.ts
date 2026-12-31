import { upright } from './depth'
import * as T from 'three'
import { piece, type Piece } from './paint'
import { type Run } from './game'
import { type Visual, glow, shadow, paint, ring, flat } from './objects'
import { sculpted } from './cast'
import { Carve, sides } from './carve'
import { axis, pitch, up } from './hero'
import { dist, packDonkey, leanTo, woodFire, place, random, roomContains, type Point, type Room } from './routes'
import { watchfire, flicker } from './watchfire'

// Permanent scenery meshes are retained only for a single room. Small repeated
// objects and the carved atlas meshes are shared across every visit.
export function architecture(r: Room) {
  const root = new T.Group(),
    b = new Carve()
  const rng = random(r.seed + 482)
  const hall = r.id === place.home || r.id === place.study
  function wax(x: number, z: number, count: number, scale = 1) {
    const h = scale * (0.58 + count * 0.064)
    const obj = piece('candles', h * 0.927, h, x < 0)
    obj.position.set(x, 0, z)
    root.add(obj)
  }
  function rubble(x: number, z: number, count: number, range: number) {
    for (let j = 0; j < count; j++) {
      const u = x + (rng() - 0.5) * range,
        v = z + (rng() - 0.5) * range * 0.6
      const w = 0.069 + rng() ** 2 * 0.37
      if (!roomContains(r, u, v, 0.16) || r.doors.some((d) => dist(d, { x: u, z: v }) < 1.78)) continue
      const yaw = rng() * 6
      const rock =
        r.terrain === 'meadow'
          ? [0x514744, 0x585248, 0x69614e, 0x403941]
          : [0x464454, 0x484858, 0x5e5760, 0x373746]
      b.block(rock[j % 4], u, w * 0.08, v, w * 1.13, w * 0.38, w * 0.82, 0.1, 0.14, yaw)
      b.block(rock[(j + 1) % 3], u + w * 0.06, w * 0.234, v, w * 0.84, w * 0.23, w * 0.55, 0.08, 0.12, yaw)
      if (w > 0.25) b.block(0x857a67, u, w * 0.37, v, w * 0.44, w * 0.05, w * 0.21, 0.1, 0.14, yaw)
    }
  }
  if (hall) {
    for (const s of sides) {
      for (const z of [-4.27, -1.31, 2.8, 5.7]) {
        const x = s * (r.w - 0.36)
        if (!r.doors.some((d) => dist(d, { x, z }) < 1.74)) wax(x, z, 3, 0.89)
      }
      wax(s * 3.45, -5.81, 4, 0.87)
    }
  }
  if (
    r.id === place.bridge ||
    r.id === place.lens ||
    [
      place.camp,
      place.siege,
      place.wall,
      place.guard,
      place.fire,
      place.tomb,
      place.ford,
      place.carriage,
      place.yard,
    ].some((id) => r.id === id)
  ) {
    for (const side of sides) {
      for (const edge of r.edges) {
        if (edge.side !== (side > 0 ? 'E' : 'W') || Math.abs(edge.x) < r.w - 0.2) continue
        const count = r.id === place.lens ? 2 : r.id === place.bridge ? 3 : 2
        for (let j = 0; j < count; j++) {
          const x = side * (r.w - 0.16)
          const z = edge.z + ((j + 0.31 + rng() * 0.39) / count - 0.5) * edge.length
          if (
            r.doors.some((d) => dist(d, { x, z }) < 2.66) ||
            r.blocks.some((b) => dist(b, { x, z }) < b.r + 0.61)
          )
            continue
          const h = 1.21 + rng() * 0.59
          const fallen = piece('swords', h * 0.91, h, side > 0)
          fallen.position.set(x, 0.102, z)
          root.add(fallen)
        }
      }
    }
  }
  if (r.id === place.cliff) {
    const gate = r.doors.find((d) => d.side === 'N')!
    for (const s of sides) {
      for (let j = 0; j < 10; j++) {
        const z = gate.z + 0.82 + j * 1.21
        const x = gate.x + s * 2.95
        if (!roomContains(r, x, z, 0.06)) continue
        b.block(0x37232b, x, 0.47, z, 0.22, 1.12, 0.2)
        b.block(0x754a32, x, 0.51, z + 0.048, 0.16, 1.15, 0.18)
        for (let k = 0; k < 3; k++) b.block(0xba9163, x, 0.78 + k * 0.068, z, 0.27, 0.042, 0.24)
        if (j < 8) b.block(0x9b7542, x, 0.82, z + 0.57, 0.078, 0.07, 1.22, 0, 0.061)
      }
    }
    for (let j = 0; j < 14; j++) {
      const z = gate.z + 1.22 + j * 0.29
      b.block(0x674832, gate.x, 0.116, z, 3.62, 0.11, 0.22)
      b.block(0xb48b52, gate.x, 0.179, z - 0.072, 3.64, 0.044, 0.044)
    }
  }
  if (r.id === place.rescue || r.id === place.vault || r.id === place.study) {
    for (const side of sides) {
      if (r.id === place.rescue) {
        for (let i = -1; i <= 1; i++) {
          const barrel = piece('barrel', 1.06, 1.49 + 0.15 * Math.cos(i * 3), i > 0)
          barrel.position.set(side * (3.92 + i * 0.95), 0, -2.38 + 0.137 * Math.sin(i * 2))
          root.add(barrel)
        }
      }
      wax(side * 2.14, -2.3, 3, 1.1)
      wax(side * 6.38, -4.59, 7)
    }
  }
  if ((r.terrain === 'grotto' || r.id === place.chapel || r.id === place.court) && !hall) {
    for (const o of r.edges) {
      const n = Math.floor(o.length / 2.55)
      for (let i = 0; i < n; i++) {
        const x =
          o.x +
          (o.side === 'N' || o.side === 'S'
            ? ((i + 0.5) * o.length) / n - o.length * 0.5
            : o.side === 'W'
              ? 0.82
              : -0.82)
        const z =
          o.z +
          (o.side === 'E' || o.side === 'W'
            ? ((i + 0.5) * o.length) / n - o.length * 0.5
            : o.side === 'N'
              ? 0.92
              : -0.92)
        if (r.doors.some((d) => dist(d, { x, z }) < 2.34)) continue
        if (rng() < (r.special === 'merchant' ? 0.18 : r.terrain === 'grotto' ? 0.32 : 0.56))
          wax(x, z, 2 + Math.floor(rng() * 4), 0.79)
        if (r.terrain === 'grotto') rubble(x, z, 14, 2.63)
      }
    }
  }
  if (r.id === place.tower) {
    const fingers = piece('fingers', 6.72, 4.03)
    fingers.position.set(0.04, 0, -3.45)
    root.add(fingers)
  }
  if (b.verts.length) root.add(b.mesh())
  return root
}

export function goldenGrace(tower: boolean) {
  const root = new T.Group()
  root.add(piece('font', 1.95, 2.36))
  if (tower) {
    const sigil = new T.Group()
    const rings = [
      [0, 0, 1.55],
      [0, 0.86, 0.86],
      [-0.64, -0.09, 0.88],
      [0.64, -0.09, 0.88],
    ]
    for (const [x, y, r] of rings) {
      const m = new T.Mesh(ring, paint(0xffdd76, 0.87))
      m.position.set(x, y, 0)
      m.scale.setScalar(r)
      sigil.add(m)
    }
    const ray = new T.Mesh(flat, paint(0xffefac))
    ray.scale.set(0.068, 4.88, 1)
    sigil.add(ray)
    sigil.rotation.x = -pitch
    sigil.scale.setScalar(0.817)
    sigil.position.set(0, 2.89, -1.23)
    root.add(sigil)
  }
  return root
}
export function landmarks(g: Run): Visual {
  const r = g.room,
    id = r.id,
    root = new T.Group(),
    lamps: T.Sprite[] = []
  function prop(id: Piece, x: number, z: number, w: number, h: number, flip = false) {
    const item = piece(id, w, h, flip)
    item.position.set(x, 0, z)
    const occlusion = shadow(w * 1.43)
    occlusion.position.set(x, 0.025, z + 0.03)
    occlusion.scale.y *= 0.51
    const heel = shadow(w * 1.24)
    heel.position.set(x, 0.036, z + 0.052)
    heel.scale.y *= 0.27
    root.add(occlusion, heel, item)
    return item
  }
  let dragon: ReturnType<typeof sculpted> | undefined
  let donkey: ReturnType<typeof sculpted> | undefined
  const muleHeight = 2.93
  const footprints: { hoof: ReturnType<typeof shadow>; x: number; width: number }[] = []
  let hearth: ReturnType<typeof watchfire> | undefined
  let shelter: ReturnType<typeof sculpted> | undefined
  const lamp = (x: number, z: number, h: number, size: number, strength = 0.6, color = 0xff791e) => {
    const a = glow(color, size, strength)
    a.userData.power = strength
    a.position.set(x, h, z)
    lamps.push(a)
    root.add(a)
  }
  const flame = (p: Point, y: number, h: number) => {
    lamp(p.x, p.z, y, h, 0.6, 0xff9a1e)
    lamp(p.x, p.z, y + 1, h * 0.72, 0.33, 0xffda55)
  }
  if (id === place.home) {
    prop('fireplace', 6.66, -4.64, 4.16, 3.28)
    prop('forge', -7.04, -3.83, 3.11, 2.77)
    for (const s of sides) {
      lamp(s * 8.41, -5.74, 0.53, 2.12, 0.39)
      lamp(s * 10.31, 2.35, 0.55, 2.44, 0.35)
    }
    lamp(6.66, -3.94, 1.47, 4.7, 0.43, 0xff9d44)
    lamp(-7.04, -3.41, 1.495, 3.26, 0.44)
    lamp(0, 0.19, 2.53, 3.41, 0.26, 0xffbb58)
    lamp(0, 0.29, 1.72, 1.51, 0.33, 0xffd677)
  }
  if (id === place.study) {
    flame({ x: 0, z: -1.36 }, 1.57, 3.44)
  }
  if (id === place.shack) {
    prop('hovel', 3.34, -3.89, 5.12, 4.06)
    lamp(3.2, -3.21, 0.65, 3.84, 0.51)
  }
  if (id === place.elleh || id === place.chapel) {
    for (const s of sides) {
      lamp(s * 4.3, -5.43, 0.41, 3.42, 0.45)
    }
  }
  if (id === place.lens) {
    dragon = sculpted(16, 4.33)
    dragon.root.rotation.x = -pitch
    dragon.root.scale.x = 1.08
    dragon.root.userData.anchored = true
    const beast = new T.Group()
    beast.add(upright(dragon.root, 0.12))
    beast.position.set(7.43, 0, -3.72)
    const foot = shadow(7.5)
    foot.position.set(7.43, 0.024, -3.76)
    root.add(beast, foot)
    lamp(7.62, -3.34, 0.37, 5.3, 0.16)
  }
  if (r.local && r.scenery) {
    const { x, z, w, h, flip } = r.scenery
    const art = r.local.art
    prop(art, x, z, w, h, flip)
    if (art === 'cage' || art === 'briar') lamp(x, z + 0.16, h * 0.34, 1.91, 0.23, 0xffb263)
    else if (art === 'tent') lamp(x, z + 0.36, 0.33, 2.67, 0.2, 0xffb975)
  }
  for (const { type, x, z, size: h, width, flip } of r.dressing) {
    if (type === 'grave') prop('graves', x, z, h * (width ?? 1) * 1.22, h, flip)
    if (type === 'case') prop('bookcase', x, z, h * 1.046, h, id === place.study ? x > 0 : x < -6)
    if (type === 'tree')
      prop(
        id === place.lens || id === place.bridge || z < 0 ? 'sapling' : 'oak',
        x,
        z,
        h * 1.13,
        h * 1.16,
        x < 0,
      )
    if (type === 'bowl') {
      prop('bowl', x, z, 0.985, 1.78, x < 0)
      lamp(x, z + 0.37, 2.036, 2.39, 0.375, 0xff9736)
    }
  }
  if (r.special === 'merchant' || id === place.vault) {
    if (r.special === 'merchant') {
      const campModel = (atlas: number, x: number, z: number, height: number, width: number) => {
        const model = sculpted(atlas, height)
        model.root.rotation.x = -pitch
        model.root.userData.anchored = true
        const parcel = new T.Group()
        parcel.add(upright(model.root, 0.018))
        parcel.position.set(x, 0, z)
        const contact = shadow(width)
        contact.position.set(x, 0.032, z + 0.055)
        contact.scale.y *= 0.45
        root.add(parcel, contact)
        if (atlas !== 36) {
          const heel = shadow(width * 0.83)
          heel.position.set(x, 0.036, z + 0.015)
          heel.scale.y *= 0.23
          root.add(heel)
        }
        return model
      }
      shelter = campModel(34, leanTo.x, leanTo.z, 2.53, 4.67)
      donkey = campModel(36, packDonkey.x, packDonkey.z, muleHeight, 3.62)
      // Each hoof is registered against the painted animal's 798 px pivot,
      // independently of its ears, panniers and tail.
      for (const [x, offset] of [[369, -0.1], [504, 0], [1010, -0.1], [1211, 0]]) {
        const hoof = shadow(0.71)
        hoof.scale.y *= 0.44
        hoof.position.set(packDonkey.x + (x - 798) * muleHeight / 1138, 0.041, packDonkey.z + offset)
        if (!offset) footprints.push({ hoof, x: hoof.position.x, width: hoof.scale.x })
        root.add(hoof)
      }
      const { x, z } = woodFire
      campModel(35, x, z, 0.73, 1.89)
      hearth = watchfire()
      hearth.flame.position.set(x, 0, z).addScaledVector(up, 0.43).addScaledVector(axis, 0.16)
      root.add(hearth.flame)
      lamp(x, z + 0.32, 0.82, 4.72, 0.43, 0xff7621)
      lamp(x, z + 0.2, 1.02, 1.53, 0.63, 0xff9b31)
    } else if (!r.chest?.open) lamp(0, -1.48, 1.36, 2.955, 0.278, 0xffc578)
  }
  if (id === place.tower) {
    lamp(0, -1.83, 3.61, 5.31, 0.203, 0xffcf66)
  }
  return {
    root,
    update(t, _dt, lightAt) {
      hearth?.update(t)
      shelter?.update(0, t, 0, lightAt(leanTo))
      if (donkey) {
        donkey.update(0, t, 0, lightAt(packDonkey))
        // Only one hoof leaves the ground at a time. Its contact shadow
        // shortens and follows the toe while the far pair bears the weight.
        const cycle = t % 9.13
        const lift = (start: number) => cycle <= start || cycle >= start + 0.94 ? 0 :
          Math.sin(Math.PI * T.MathUtils.smoothstep(cycle, start, start + 0.94)) ** 2
        const front = lift(2.51), rear = lift(6.84)
        donkey.hoofLift?.set(front, rear)
        footprints.forEach(({ hoof, x, width }, i) => {
          const bend = i ? rear : front
          hoof.position.x = x - 0.029 * muleHeight * bend
          hoof.scale.x = width * (1 - bend * 0.52)
        })
        const neck = donkey.neck
        if (neck) {
          const glance = 1 - T.MathUtils.smoothstep(dist(g.player, packDonkey), 2.05, 4.18)
          const nod = Math.pow(0.5 + 0.5 * Math.sin(t * 1.44), 3)
          neck.rotation.z = -0.25 * glance - 0.061 * nod + 0.011 * Math.sin(4.1 * t) - front * 0.042
          neck.position.y += 0.016 * glance + 0.008 * nod
        }
      }
      for (let i = 0; i < lamps.length; i++) {
        const m = lamps[i]
        m.material.opacity =
          m.userData.power * (hearth ? flicker(t) : 1 + 0.095 * Math.sin(t * 7.46 + i) + 0.05 * Math.sin(t * 13.7 - i))
      }
      if (dragon?.joints[3]) dragon.joints[3].visible = !(g.graft >= 1.95 || g.victorious)
    },
  }
}
