import * as T from 'three'
import { model, lightUp, sides, ink, dark, brass, gold, warm, cherry } from './carve'
export function turret() {
  const root = new T.Group()
  const support = model('base', (b) => {
    b.block(ink, 0, 0.14, 0, 1.45, 0.28, 1.16)
    b.block(brass, 0, 0.31, 0, 1.21, 0.22, 1.22, 0, 0, 0.72)
    b.block(gold, 0, 0.57, 0, 0.67, 0.43, 0.67)
  })
  const bow = model('arbalest', (b) => {
    b.block(dark, 0, 0, 0.21, 0.5, 0.48, 1.77)
    b.block(gold, 0, 0.21, 0.21, 0.61, 0.16, 1.8)
    b.block(ink, 0, 0.35, 0.27, 0.14, 0.08, 1.85)
    for (const s of sides) {
      b.block(brass, s * 0.68, 0.06, 0.51, 1.15, 0.36, 0.28, 0, 0, 0.42 * s)
      b.block(gold, s * 0.68, 0.24, 0.51, 1.16, 0.085, 0.33, 0, 0, 0.42 * s)
      b.block(warm, s * 0.65, 0.22, -0.037, 1.28, 0.047, 0.061, 0, 0, -0.48 * s)
      b.block(cherry, s * 1.21, 0.13, 0.25, 0.21, 0.52, 0.28)
    }
    b.block(0xff563b, 0, 0.41, 0.93, 0.19, 0.19, 0.57)
  })
  root.add(support, bow)
  return {
    root,
    update(_t: number, _moving: boolean, x: number, z: number, q: number, hit: boolean) {
      bow.position.y = 0.79 + q * 0.08
      bow.rotation.y = Math.atan2(x, z)
      bow.rotation.x = -0.1 - 0.23 * q
      lightUp(root, hit, q > 0.63)
    },
  }
}
