import * as T from 'three'
import type { Run } from './game'
import type { Enemy } from './enemies'
import { anticipation, activePhase, moves, projectileRadius, strideDistance, thrustWidth } from './moves'
import { quarry } from './companion'
import { beamAngle, flameStart, flameEnd, flameEdge } from './enemies'
import { dist, roomContains, type Point } from './routes'

// Coordinates are local to the ground, in world units. Sample the outer
// boundary of a moving blade or a charge, then clip each ray to the room.
// Reuse the buffers so large groups don't allocate new meshes every frame.
const segments = 96
const lanes = 8
export function rangeTell(g: Run, e: Enemy) {
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array((segments + 1) * lanes * 3), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const ink = new T.BufferAttribute(new Float32Array((segments + 1) * lanes * 4), 4).setUsage(
    T.DynamicDrawUsage,
  )
  const indices: number[] = []
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < lanes - 1; j++) {
      const a = i * lanes + j,
        b = a + lanes
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  geo.setIndex(indices)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', ink)
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.userData.transient = true
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  const fill = new T.Color(),
    edge = new T.Color(),
    shine = new T.Color(0xfff2ce)
  function clip(center: Point, x: number, z: number, max: number, bolt: boolean) {
    let d = Math.min(
      max,
      x !== 0 ? (Math.sign(x) * g.room.w - center.x) / x : max,
      z !== 0 ? (Math.sign(z) * g.room.h - center.z) / z : max,
    )
    for (const o of g.blocks) {
      if (o.hp <= 0 || (!bolt && isFinite(o.hp))) continue
      const dx = o.x - center.x,
        dz = o.z - center.z
      const t = dx * x + dz * z,
        r = o.r + (bolt ? 0.13 : 0.035),
        off = dx * z - dz * x
      if (t > 0 && t < d + r && off * off < r * r) d = Math.min(d, t - Math.sqrt(r * r - off * off))
    }
    if (g.room.voids.length)
      for (let l = 0.14; l < d; l += 0.14)
        if (!roomContains(g.room, center.x + x * l, center.z + z * l, 0.03)) {
          d = l
          break
        }
    return Math.max(0, d)
  }
  function update() {
    const s = moves[e.attack],
      form = s.form
    const beam = e.kind === 'king' ? g.beam : undefined
    const swing = activePhase(e)
    const released = e.swing > 0 && !e.contact && !['bolt', 'flame'].includes(form)
    mesh.visible =
      form !== 'rain' && g.hp > 0 && !g.shield && !e.stun && e.hp > 0 && (e.wind > 0 || released || !!beam)
    if (beam && flameEnd(beam) <= flameStart) mesh.visible = false
    if (!mesh.visible) return
    const center = form === 'leap' ? e.zone : (beam ?? e)
    mesh.position.set(center.x - e.x, 0.079, center.z - e.z)
    const fast = form === 'rush',
      bolt = form === 'bolt',
      fire = form === 'flame'
    const circle = ['spin', 'leap', 'quake'].includes(form)
    const u = beam ? Math.min(1, beam.age / beam.charge) : e.wind ? anticipation(e) : 1
    const lock = beam ? beam.age > beam.charge - 0.22 : e.wind <= s.lock
    const fade = beam ? 1 : released ? 1 - swing ** 2 : 0.61 + 0.39 * Math.min(1, u * 5)
    const unblockable = s.guard === 'evade'
    const brace = s.guard === 'brace' || bolt
    const bright = lock ? 0.99 : 0.68
    fill.setHex(unblockable ? 0xe73821 : brace ? 0xf57928 : 0xe7a341)
    edge.setHex(unblockable ? 0xff5d40 : brace ? 0xff9e42 : 0xffda79)
    if (lock) edge.lerp(shine, 0.22 + 0.4 * u * u)
    const angle = beam ? beamAngle(beam) : Math.atan2(e.aim.z, e.aim.x)
    const bladeWidth = thrustWidth(e, g.player.r)
    // Keep the fan origin inside the actual plume. Its first 0.8 units
    // (under the jaw) are safe, including when it turns against a wall.
    const middle = beam ? (flameStart + flameEnd(beam)) * 0.5 : 0
    const cos = Math.cos(angle), sin = Math.sin(angle)
    mesh.position.x += middle * cos
    mesh.position.z += middle * sin
    const step =
      Math.max(0, s.step) *
      (released
        ? fast
          ? 1 - (e.attack === 'ride' ? strideDistance(swing) : swing)
          : 0.5 + 0.5 * Math.cos(swing * Math.PI)
        : 1)
    const reach = s.reach + g.player.r * (form === 'leap' ? 0.45 : 0.84)
    const cap = fast ? clip(center, e.aim.x, e.aim.z, step, false) : 0
    const widen = fire ? (e.attack === 'sweep' ? 1.32 : 0.315) : 0
    const half = circle ? Math.PI : fire ? widen : fast || bolt ? Math.PI : s.arc + 0.1
    const close = circle || bolt || fast
    const radius = fire ? (e.attack === 'sweep' ? 16.1 : 11.6) : reach
    const line = bolt || fast || !!beam
    const width = bolt ? g.player.r + projectileRadius(e) : reach
    const distance = beam ? beam.r : bolt ? s.reach + e.r * 0.47 : cap
    const front = beam ? distance : Math.min(distance, clip(center, e.aim.x, e.aim.z, distance, bolt))
    const target = quarry(g, e)
    const slide = fast ? 0 : Math.min(step, Math.max(0, dist(target, e) - e.r - target.r + 0.12))
    const reachBands = new Float32Array(lanes)
    const startSide = e.turn % 2 === 0 ? -1 : 1
    const rimAt = fire ? 0.5 + startSide * (u - 0.5) : s.side > 0 ? 1 - u : u
    for (let i = 0; i <= segments; i++) {
      const f = i / segments
      let dx = 0,
        dz = 0
      if (beam) {
        const t = f * 4
        const along = t < 1 ? t : t < 2 ? 1 : t < 3 ? 3 - t : 0
        const across = t < 1 ? -1 : t < 2 ? 2 * t - 3 : t < 3 ? 1 : 7 - 2 * t
        const l = flameStart + along * (flameEnd(beam) - flameStart)
        const side = across * flameEdge(l)
        dx = (l - middle) * cos - side * sin
        dz = (l - middle) * sin + side * cos
      } else if (line) {
        // A capsule for contact on a rush. Projectiles terminate at cover.
        const phi = (2 * f - 1) * Math.PI
        const a = Math.cos(phi),
          b = Math.sin(phi)
        const l = (a > 0 ? front : 0) + a * (fast ? width : 0.06)
        const side = b * width
        dx = l * Math.cos(angle) - side * Math.sin(angle)
        dz = l * Math.sin(angle) + side * Math.cos(angle)
      } else {
        const theta = (2 * f - 1) * half
        const x = Math.cos(angle + theta),
          z = Math.sin(angle + theta)
        const extra =
          fire || form === 'leap' || form === 'quake' ? 0 : slide * Math.max(0, Math.cos(theta)) ** 2
        const lane = bladeWidth / Math.max(0.001, Math.abs(Math.sin(theta)))
        const r = clip(center, x, z, Math.min(radius + extra, lane), false)
        dx = r * x
        dz = r * z
      }
      const len = Math.max(0.001, Math.hypot(dx, dz))
      const side = !close && !beam && (i === 0 || i === segments)
      const band = Math.min(0.26, (lock ? 0.086 : 0.054) / len)
      const marker = (0.12 + 0.88 * u) * (1 - band * 1.6)
      const march = Math.min(0.049, band * 0.72)
      reachBands[0] = 0
      reachBands[1] = Math.max(0, marker - march)
      reachBands[2] = marker
      reachBands[3] = marker + march * 0.52
      reachBands[4] = 1 - band * 1.04
      reachBands[5] = 1 - band
      reachBands[6] = 1 - band * 0.43
      reachBands[7] = 1
      for (let j = 0; j < lanes; j++) {
        const v = i * lanes + j
        const k = reachBands[j]
        pos.setXYZ(v, dx * k, 0, dz * k)
        const rim = j >= 5 || (side && j > 0)
        const tick = j === 2 && !line && e.wind > 0
        const guide = (fire || form === 'sweep') && !line && e.wind > 0 && Math.abs(f - rimAt) < 0.044
        const pigment = guide && rim ? shine : rim || tick ? edge : fill
        const opacity = rim
          ? guide
            ? 1
            : bright
          : tick
            ? 0.59
            : (j <= 1 ? 0.19 : 0.095) + 0.064 * u + (lock ? 0.064 : 0)
        ink.setXYZW(v, pigment.r, pigment.g, pigment.b, opacity * fade * (fire && !rim ? 0.72 : 1))
      }
    }
    pos.needsUpdate = ink.needsUpdate = true
  }
  return { mesh, update }
}
