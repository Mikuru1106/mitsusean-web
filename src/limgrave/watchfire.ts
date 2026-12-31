import * as T from 'three'
import { pitch } from './silk'

const cycle = (Math.PI * 2) / 3
export function flicker(t: number) {
  const phase = t * cycle
  return 1 + Math.sin(phase * 3) * 0.096 + Math.sin(phase * 8 + 2.1) * 0.062 + Math.sin(phase * 5) * 0.077
}

// Broad, pixel-stepped tongues rising from three gaps between the logs.
// Bake contiguous rows once and reuse them across camps, including in the
// software renderer. The light pool follows the same three-second cycle.
const colours = [0, 0xd66536, 0xf97926, 0xffac34, 0xffda68, 0xfff2b6].map((c) => new T.Color(c))
const opacity = [0, 0.37, 0.72, 0.91, 1, 1]
const frames: T.BufferGeometry[] = []
const material = new T.MeshBasicMaterial({
  vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
})
function frame(index: number) {
  if (frames[index]) return frames[index]
  const phase = (index * cycle) / 16
  const power = flicker(index / 16)
  const xyz: number[] = [], rgba: number[] = [], faces: number[] = []
  for (let row = 0; row < 50; row++) {
    const h = row / 32
    const curl = 0.097 * Math.sin(7 * h - 4 * phase) + 0.04 * Math.cos(13 * h - 6 * phase)
    const centre = (curl - 0.1) * h
    const width = 0.36 + 0.056 * Math.cos(14 * h - 7 * phase)
    const heat = (x: number) => {
      const y = h / power
      const a = Math.abs(x - centre) / width + y * 0.89
      const b = Math.abs(x + 0.28 - 0.58 * curl) * 5.4 + y * (1.56 + 0.32 * Math.sin(phase * 4))
      const c = Math.abs(x - 0.24 + curl) * 5.1 + y * (1.31 + 0.35 * Math.cos(phase * 3))
      const edge = Math.min(a, b, c) + 0.066 * Math.sin(x * 22 + h * 17 - phase * 9)
      return Math.min(5, Math.max(0, Math.ceil((1 - edge) * 5.35 - Math.max(0, 1.6 - 11 * h))))
    }
    let start = -19, last = 0
    for (let px = -19; px <= 19; px++) {
      const next = px === 19 ? 0 : heat(px / 32)
      if (next === last) continue
      if (last) {
        const left = start / 32, right = px / 32, top = (row + 1) / 32
        const k = xyz.length / 3, color = colours[last]
        xyz.push(left, h, 0, right, h, 0, right, top, 0, left, top, 0)
        for (let j = 0; j < 4; j++) rgba.push(color.r, color.g, color.b, opacity[last])
        faces.push(k, k + 1, k + 2, k, k + 2, k + 3)
      }
      start = px
      last = next
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  geo.setIndex(faces)
  frames[index] = geo
  return geo
}

const puff = new T.CircleGeometry(1, 9)
const haze = new T.Float32BufferAttribute(new Float32Array(4 * puff.attributes.position.count), 4)
for (let i = 0; i < haze.count; i++) haze.setXYZW(i, 1, 1, 1, i ? 0 : 1)
puff.setAttribute('color', haze)

export function watchfire() {
  const flame = new T.Mesh(frame(0), material)
  flame.rotation.x = -pitch
  // A whorl of smoke drifts with a slight crosswind. At the top
  // the plumes diffuse completely before returning to the fire.
  const smoke = Array.from({ length: 8 }, () => {
    const material = new T.MeshBasicMaterial({
      color: 0xc7a48a, transparent: true, depthWrite: false, vertexColors: true,
    })
    const wisp = new T.Mesh(puff, material)
    wisp.userData.disposable = true
    flame.add(wisp)
    return wisp
  })
  return {
    flame,
    update(t: number) {
      flame.geometry = frame(Math.floor(t * 16) % 48)
      smoke.forEach((wisp, i) => {
        const h = (t * 0.33 + i * 0.375) % 1
        const width = (0.17 + h * 0.41) * (i % 2 ? 1.25 : 0.91)
        wisp.position.set(-0.47 * h + 0.14 * Math.cos(t * 2 + i), 0.6 + h * 2.37, -0.046)
        wisp.scale.set(width, width * 1.36, 1)
        wisp.material.opacity = Math.sin(h * Math.PI) ** 1.67 * 0.14
      })
    },
  }
}
