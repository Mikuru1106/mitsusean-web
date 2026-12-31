import * as T from 'three'
import { paper, stamp, pigment } from './paint'
import { shadow, glow } from './illumination'

// Dressing is applied to the horizontal stonework, not a billboard in front
// of the player. The curb occludes the steps and the feet still clear the lip.
function masonry(n: number) {
  const floor = new T.Group()
  const u = (n % 2) * 0.5,
    v = n < 2 ? 0 : 0.5
  const w = 4.25,
    d = 3.34
  const atlas = paper(154, 148)
  stamp(atlas, ['ways', u, v, u + 0.5, v + 0.46], 0, 0, 154, 148)
  const data = atlas.getImageData(0, 0, 154, 148)
  for (let i = 0; i < data.data.length; i += 4) {
    // Match luminance to the world palette before surface lighting.
    data.data[i] *= n === 3 ? 0.84 : 0.88
    data.data[i + 1] *= 0.86
    data.data[i + 2] *= 0.89
  }
  atlas.putImageData(data, 0, 0)
  const slab = (left: number, top: number, right: number, bottom: number, y: number) => {
    const c = paper(right - left, bottom - top)
    c.drawImage(atlas.canvas, -left, -top)
    const tile = new T.Mesh(
      new T.PlaneGeometry(((right - left) * w) / 154, ((bottom - top) * d) / 148),
      new T.MeshBasicMaterial({ map: pigment(c.canvas), alphaTest: 0.5 }),
    )
    tile.rotation.x = -Math.PI / 2
    tile.position.set(w * ((left + right) / 308 - 0.5), y, d * ((top + bottom) / 296 - 0.5))
    floor.add(tile)
  }
  // The first stone sits just above the existing terrain. Higher mouldings
  // have a living edge, broken by grass, masonry chips or cave crystals.
  slab(0, 0, 154, 148, 0.023)
  slab(0, 0, 154, 33, 0.115)
  slab(0, 31, 38, 120, 0.088)
  slab(116, 31, 154, 120, 0.088)
  slab(0, 119, 154, 148, 0.056)
  const shade = shadow(5.28)
  shade.position.set(0, 0.012, 0.16)
  floor.add(shade)
  return floor
}
export function buildStairs() {
  const steps = new T.Group()
  const floors = Array.from({ length: 4 }, (_, i) => masonry(i))
  steps.add(...floors)
  const light = glow(0xffb34c, 2.69, 0.3)
  light.position.set(0, 0.18, -0.54)
  const guides = [-1, 1].map((sign) => {
    const lamp = glow(0xffb454, 1.33, 0.6)
    lamp.position.set(sign * 1.26, 0.22, -0.035)
    return lamp
  })
  steps.add(light, ...guides)
  const follow = (layer: number, time: number) => {
    floors.forEach((o, i) => (o.visible = i === layer - 1))
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.76)
    light.material.opacity = 0.145 + pulse * 0.125
    for (const g of guides) g.material.opacity = 0.38 + 0.155 * pulse
  }
  return { steps, follow }
}
