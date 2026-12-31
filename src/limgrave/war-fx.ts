import * as T from 'three'
import type { Run, Shot } from './game.ts'
import type { Visual } from './objects'
import { glow } from './illumination'
import { Sweep } from './wake'
import { axis } from './silk'
import { clearPath } from './routes'
const circle = new T.RingGeometry(0.96, 1, 64)
const flare = new T.OctahedronGeometry()
function lamina(geo: T.BufferGeometry, color: number, alpha = 1) {
  const m = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: alpha,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  m.userData.disposable = true
  return m
}
// A cast sword, including the crossguard and core. The same object is used in
// the hovering formation and in flight so it cannot become a generic pellet.
function blade() {
  const group = new T.Group()
  const spine = lamina(flare, 0x7ed8f4, 0.79),
    rim = lamina(flare, 0xe7fcff),
    hilt = lamina(flare, 0x8cd7fb, 0.95),
    handle = lamina(flare, 0xbcd2ff)
  spine.scale.set(0.122, 0.075, 0.579)
  spine.position.z = 0.185
  rim.scale.set(0.054, 0.09, 0.534)
  rim.position.z = 0.216
  hilt.scale.set(0.262, 0.075, 0.083)
  hilt.position.z = -0.232
  handle.scale.set(0.06, 0.048, 0.219)
  handle.position.z = -0.342
  group.add(glow(0x519af0, 1.41, 0.55), spine, rim, hilt, handle)
  return group
}
export function artShot(s: Shot): Visual {
  const root = new T.Group()
  const light = s.kind === 'glint'
  if (light) root.add(blade())
  else {
    const holy = s.wave === 'sacred'
    const edge = holy ? 0xffe38f : s.wave ? 0xa7edff : 0xff4943
    const core = holy ? 0xda9025 : s.wave ? 0x5386cc : 0xd0002f
    const swept = new Sweep()
    swept.trace(0, 1.21, 0.97, 1.12, 0.15, core, s.wave ? 0xfff6eb : 0xffbc9d, 0.99, 0.29)
    swept.mesh.position.z = -0.49
    root.add(swept.mesh, glow(edge, 1.39, 0.55))
    if (holy) swept.mesh.rotation.z = -1.19
    const spark = lamina(flare, edge, 0.9)
    spark.scale.set(0.083, 0.039, 0.59)
    root.add(spark)
  }
  return {
    root,
    update() {
      root.position
        .set(s.x, light ? 0.91 + 1.49 * Math.max(0, 1 - s.age / 0.22) : 0.72, s.z)
        .addScaledVector(axis, 0.28)
      root.rotation.y = Math.atan2(s.v.x, s.v.z)
    },
  }
}
export function rite(g: Run, q: Run['arts']['pulses'][number]): Visual {
  const root = new T.Group(),
    k = q.kind
  const angle = Math.atan2(q.dir.x, q.dir.z)
  if (k === 'moonblade') {
    const v = blade()
    root.add(v)
    return {
      root,
      update() {
        const b = g.arts.moonTarget(g, q)
        root.position.set(q.x, 2.42 + 0.092 * Math.sin(12 * g.time + q.index), q.z)
        v.rotation.set(0.44, b ? Math.atan2(b.x - q.x, b.z - q.z) : angle, 0, 'YXZ')
        root.visible = !q.fired
        const u = Math.min(1, Math.max(0, 0.34 + q.index * 0.14 + q.age + (q.wait ?? 0)) * 8)
        root.scale.setScalar(0.79 * u)
      },
    }
  }
  const swirl = k === 'gravity' || k === 'storm' || k === 'roar'
  if (swirl || k === 'blood' || k === 'step') {
    const traces = Array.from({ length: swirl ? 4 : 2 }, (_, i) => {
      const cut = new Sweep()
      cut.mesh.position.set(0, 0.04 * i, 0)
      root.add(cut.mesh)
      return cut
    })
    return {
      root,
      update() {
        root.visible = q.age >= 0
        if (!root.visible) return
        const u = q.age / q.lifetime
        root.position.set(q.x, 0, q.z)
        traces.forEach((t, i) => {
          if (swirl) {
            const pull = k === 'gravity'
            const extent = pull ? 1 - 0.86 * u : 1 - 0.81 * (1 - u) ** 3
            t.trace(
              angle + i * Math.PI / 2 + (pull ? -1 : 1) * u * 3.6,
              pull ? -1.58 : 1.58,
              u + 0.34,
              q.radius * extent,
              0.145 + (i % 2) * 0.095 + (pull ? 0.15 : 0.56) * u,
              pull ? 0x8746d6 : k === 'roar' ? 0xf3762b : 0x558daf,
              pull ? 0xdfd1ff : k === 'roar' ? 0xffe882 : 0xd8fbff,
              0.98 - u * 0.52,
              k === 'storm' ? 0.48 : 0.1,
              false,
              0.74,
              g.room,
              q,
            )
          } else if (k === 'blood')
            t.trace(angle + i * 2.47, 0.74, u * 1.05 + 0.3, q.radius, 0.64, 0xb32438, 0xf85943, 1 - u, 0.58)
          else
            t.trace(
              angle + Math.PI + i * 0.35,
              0.72,
              u + 0.14,
              q.radius * (1 + 0.33 * u),
              0.36,
              0xb5b4e1,
              0xffdfbd,
              0.77 * (1 - u),
              0.23,
            )
        })
      },
    }
  }
  const oath = k === 'oath'
  const rim = lamina(circle, oath ? 0xffeca8 : 0xffab58)
  const inner = lamina(circle, oath ? 0xecbd50 : 0xffe3b4)
  rim.rotation.x = inner.rotation.x = -Math.PI / 2
  root.add(rim, inner)
  const stones = Array.from({ length: oath ? 24 : 36 }, (_, i) => {
    const a = (i * Math.PI * 2) / (oath ? 24 : 36)
    const spike = lamina(flare, oath ? 0xffdf7b : i % 2 ? 0xe39548 : 0xd0a471)
    root.add(spike)
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const at = { x: q.x + dx * q.radius, z: q.z + dz * q.radius }
    spike.visible = oath || clearPath(g.room, q, at, 0.09, false)
    return { dx, dz, spike }
  })
  root.position.set(q.x, 0.071, q.z)
  return {
    root,
    update() {
      root.visible = q.age >= 0
      if (!root.visible) return
      const u = q.age / q.lifetime,
        rise = Math.sin(u * Math.PI) ** 0.68,
        r = q.radius * (oath ? 0.14 + 0.86 * (1 - (1 - u) ** 2) : 0.76 + 0.24 * Math.min(1, u * 3))
      rim.scale.setScalar(r)
      inner.scale.setScalar(r * 0.883)
      rim.material.opacity = 0.83 * (1 - u)
      inner.material.opacity = 0.43 * (1 - u)
      stones.forEach(({ dx, dz, spike }, i) => {
        const h = (oath ? 1.47 : 0.38 + 0.139 * q.index) * (0.46 + (i % 5) * 0.167) * rise
        spike.position.set(dx * r * 0.94, h, dz * r * 0.94)
        spike.rotation.z = dx * -0.41
        spike.rotation.x = dz * 0.41
        spike.scale.set(oath ? 0.047 : 0.139, h + 0.02, oath ? 0.056 : 0.145)
        spike.material.opacity = 0.87 * (1 - u * 0.72)
      })
    },
  }
}
