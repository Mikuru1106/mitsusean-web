import * as THREE from 'three'
import { model } from './carve'
import { arbalest } from './crossbow'
import { glintstone, windwheel, jarCannon } from './regalia'
import { smith } from './smith'
import type { Kind, Relic } from './arsenal'

const ink = 0x1b142a,
  brass = 0x88532a,
  gold = 0xc68f49,
  glint = 0xffda90
const sides = [-1, 1]
const pitch = 32
const step = [1, pitch, pitch * pitch]
const origin = 12 + 12 * pitch + 7 * pitch * pitch

const cache = new Map<Kind | Relic, THREE.Object3D>()

export function armament(kind: Kind, relic?: Relic): THREE.Object3D {
  const key = relic ?? kind
  let model = cache.get(key)
  if (!model) {
    model = relic ? smith(relic) : special(kind)
    cache.set(key, model)
  }
  return model.clone()
}

function special(kind: Kind) {
  if (kind === 'blade') return smith('katana')
  if (kind === 'scatter') return jarCannon()
  if (kind === 'bow' || kind === 'motor') return arbalest(kind === 'bow')
  return kind === 'disc' ? windwheel() : glintstone()
}

// Emit only exposed faces. A second, reversed winding on the same mesh
// draws a dark silhouette just outside the visible metal.
function surface(pixels: Uint32Array) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = []
  const tint = new THREE.Color(),
    outline = new THREE.Color(ink)
  const coords = new THREE.Vector3(),
    extrude = new THREE.Vector3()
  pixels.forEach((paint, i) => {
    if (!paint) return
    const center = [(i % pitch) - 12, (Math.floor(i / pitch) % pitch) - 12, Math.floor(i / step[2]) - 7]
    tint.setHex(paint)
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3,
        v = (axis + 2) % 3
      for (const sign of sides) {
        if (pixels[i + sign * step[axis]]) continue
        const a = positions.length / 3
        for (let k = 0; k < 4; k++) {
          const du = k === 1 || k === 2 ? 1 : -1
          const dv = k < 2 ? -sign : sign
          coords.fromArray(center)
          coords.setComponent(axis, center[axis] + sign * 0.5)
          coords.setComponent(u, center[u] + du * 0.5)
          coords.setComponent(v, center[v] + dv * 0.5)
          extrude.set(0, 0, 0).setComponent(axis, sign)
          if (!pixels[i + du * step[u]]) extrude.setComponent(u, du)
          if (!pixels[i + dv * step[v]]) extrude.setComponent(v, dv)
          positions.push(coords.x, coords.y, coords.z)
          coords.addScaledVector(extrude.normalize(), 0.84)
          positions.push(coords.x, coords.y, coords.z)
          colors.push(tint.r, tint.g, tint.b, outline.r, outline.g, outline.b)
        }
        indices.push(a, a + 2, a + 4, a, a + 4, a + 6)
        indices.push(a + 1, a + 5, a + 3, a + 1, a + 7, a + 5)
      }
    }
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.scale(1 / pitch, 1 / pitch, 1 / pitch)
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }))
  mesh.castShadow = true
  return mesh
}

export function buckler() {
  const p = new Uint32Array(pitch ** 3)
  for (let y = -10; y < 11; y++)
    for (let x = -10; x < 11; x++) {
      const d = Math.hypot(x, y)
      if (d > 10.42) continue
      for (let i = 0; i < 3; i++) {
        const z = 2 + Math.round(3 * (1 - d / 11)) + i
        p[origin + x + y * pitch + z * step[2]] =
          d > 9.5
            ? brass
            : d > 8
              ? glint
              : d < 2
                ? 0xffe4b2
                : d < 3
                  ? brass
                  : Math.abs(x * y) < 3
                    ? gold
                    : y > 0
                      ? 0x425361
                      : 0x293340
      }
    }
  const m = surface(p)
  m.scale.setScalar(1.83)
  return m
}

// A curved, single edged blade. Each change in width is a pixel step.
// A narrow bevel, silk wrapping and a small brass tsuba read at game scale.
// Same curvature and grip frame as the blade.
export function scabbard() {
  return model(
    'lacquer-saya',
    (b) => {
      for (let i = 0; i < 16; i++) {
        const z = 0.27 + i * 0.096,
          y = 0.012 + 0.164 * (i / 16) ** 2.4
        const rise = -0.238 * (i / 16) ** 1.4
        const band = i === 0 || i === 15
        const h = i === 15 ? 0.123 : 0.147
        b.block(0x180f20, 0, y, z, 0.089, h, 0.111, rise)
        b.block(band ? 0x977048 : 0x3b2230, 0, y + 0.006, z, 0.092, h - 0.046, 0.101, rise)
        b.block(band ? 0xffdc96 : 0x70413d, 0, y + 0.037, z, 0.094, 0.023, 0.1, rise)
      }
      for (const z of [0.33, 0.38, 0.43, 1.647])
        b.block(0xb67c45, 0, z > 1 ? 0.144 : 0.013, z, 0.093, 0.142, 0.018)
    },
    true,
  )
}
