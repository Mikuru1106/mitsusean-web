import { fitted } from './tailor'
type Pin = [number, number]
type Limb = [number, number, number, number, number]
export type Shape = {
  box: number[]
  centre: number
  // x of planted foot or hooves, height of the visible leg in sheet coordinates
  boots?: [number, number, number]
  // shoulder x/y, fist centre x/y, half width
  arms?: (Limb | null)[]
  // neck, y limit of the face, width, optional horizontal asymmetry
  head?: [number, number, number, number]
}

// Bounds in source pixels of the eyes that can blink. Melina's other eye
// remains sealed. The side drawing already has its visible eye closed.
type Eye = [number, number, number, number]
const eyelids: Record<number, Record<number, Eye[]>> = {
  0: {
    0: [
      [201, 160, 19, 16],
      [258, 160, 19, 16],
    ],
    1: [[670, 156, 12, 16]],
    3: [
      [300, 178, 16, 17],
      [346, 172, 10, 17],
    ],
  },
  2: {
    0: [[258, 976, 16, 16]],
    3: [[339, 1154, 11, 18]],
  },
  3: {
    0: [
      [207, 182, 16, 13],
      [259, 182, 16, 13],
    ],
    1: [[681, 179, 12, 14]],
    3: [
      [288, 218, 18, 17],
      [338, 216, 10, 15],
    ],
  },
  4: {
    0: [
      [207, 556, 15, 13],
      [258, 556, 15, 13],
    ],
    1: [[681, 555, 13, 14]],
    3: [
      [304, 662, 17, 16],
      [348, 660, 11, 15],
    ],
  },
  36: { 0: [[155, 903, 26, 16]] },
}
// Replace the iris with the local skin ramp and a curved, two-pixel lash.
// This only runs once at bake time. No overlay plane floats above the face.
export function blinkMap(id: number, view: number, pose: Shape, map: Uint32Array, w: number, h: number) {
  const eyes = eyelids[id]?.[view]
  if (!eyes) return
  const [x0, y0, x1, y1] = pose.box,
    sx = (x1 - x0) / w,
    sy = (y1 - y0) / h
  const closed = map.slice()
  const skin =
    id === 36 ? [0x79533d, 0x513333, 0x99664d]
    : id === 4
      ? [0xe9ab86, 0xcf866b, 0xe6997a]
      : id === 3
        ? [0xffddba, 0xe7a38d, 0xffcab2]
        : [0xffe1ce, 0xedac9f, 0xffcfbd]
  for (const [cx, cy, rx, ry] of eyes) {
    for (let j = Math.floor((cy - ry - y0) / sy); j <= (cy + ry - y0) / sy; j++)
      for (let i = Math.floor((cx - rx - x0) / sx); i <= (cx + rx - x0) / sx; i++) {
        const k = j * w + i
        if (!map[k]) continue
        const u = (x0 + (i + 0.5) * sx - cx) / rx,
          v = (y0 + (j + 0.5) * sy - cy) / ry
        if (Math.abs(u) ** 4 + Math.abs(v) ** 4 > 1.28) continue
        const lid = 0.28 - 0.23 * u * u
        closed[k] =
          Math.abs(v - lid) < (0.78 * sy) / ry ? 0x27182a : v < -0.73 ? skin[1] : v > 0.64 ? skin[2] : skin[0]
      }
  }
  return closed
}

// These indices mark painted regions to replace during baking. The posed
// shoulder, wrist and weapon are authored together in carriers.ts.
export function armIndex(id: number) {
  return id === 9 ? 5 : id === 10 ? 4 : 3
}
export function pivots(id: number, view: number, pose: Shape): Pin[] {
  const {
      box: [sx, sy, ex, ey],
      centre: x,
    } = pose,
    w = ex - sx,
    h = ey - sy
  const unit = (u: number, v: number): Pin => [sx + u * w, sy + v * h]
  const a: Pin[] = [[x, ey]]
  const l = pose.boots
  if (l) {
    a[1] = [l[0], l[2]]
    a[2] = [l[1], l[2]]
  }
  if (id === 6) {
    a[1] = unit(view === 1 ? 0.52 : 0.42, 0.44)
    a[2] = unit(view === 1 ? 0.59 : 0.58, 0.43)
  }
  if (id === 9) {
    a[3] = unit(0.32, 0.24)
    a[4] = unit(view === 1 ? 0.49 : 0.68, 0.24)
  }
  if (id === 10) a[3] = unit(view === 0 ? 0.817 : 0.29, 0.797)
  if (id === 16) a[3] = unit(0.33, 0.74)
  if (id === 19) a[3] = unit(0.58, 0.56)
  return a
}
function partOfArm(x: number, y: number, a: Limb, padding: number) {
  const [sx, sy, ex, ey, rad] = a
  const dx = ex - sx,
    dy = ey - sy
  const f = Math.max(0, Math.min(1, ((x - sx) * dx + (y - sy) * dy) / (dx * dx + dy * dy)))
  const r = rad * (padding + (f > 0.84 ? 0.11 : f < 0.21 ? 0.04 : -0.06))
  return (x - sx - f * dx) ** 2 + (y - sy - f * dy) ** 2 < r * r
}
export function joint(id: number, view: number, pose: Shape, u: number, v: number) {
  const [sx, sy, ex, ey] = pose.box
  const x = sx + (ex - sx) * u,
    y = sy + (ey - sy) * v
  if (id === 6) {
    if (view === 1) {
      if (v < 0.58 - u * 0.19 && u < 0.56) return 1
      if (v < 0.51 - (u - 0.55) * 0.5 && u > 0.559) return 2
    } else {
      if (u < 0.43 && v < 0.655 - 0.53 * (u - 0.12)) return 1
      if (u > 0.57 && v < 0.655 - 0.53 * (0.88 - u)) return 2
    }
    return 0
  }
  if (id === 7 || id >= 33) return 0
  // Small grafts share the mantle's foundation so the silhouette stays closed.
  if (id === 10) {
    if (view === 0 && u > 0.835 && v > 0.554 && v < 0.879) return 3
    if (view === 1 && u < 0.2 && v > 0.547 && v < 0.87) return 3
    if (view >= 3 && u < (view === 4 ? 0.269 : 0.187) && v > 0.566 && v < 0.89) return 3
    if (view === 2 && u < 0.384 && v > 0.628 && v < 0.796 + u * 0.28) return 3
  }
  if (id === 16 && v > 0.643 && u < 0.39 - (v - 0.66) * 0.54) return 3
  if (id === 19 && v < 0.58 - 0.105 * Math.sin(6 * u)) return 3
  // The knight's mantle, the warrior's hair, the rider and mount share
  // painted overlaps. Never peel those areas out as separate rectangles.
  const arms = pose.arms
  if (arms && fitted(id))
    for (let i = 0; i < arms.length; i++) {
      const limb = arms[i]
      if (limb && partOfArm(x, y, limb, id === 5 ? 1.06 : id === 1 ? 1.296 : id === 10 ? 1.144 : 1.286))
        return armIndex(id) + i
    }
  if (
    id === 1 &&
    (view === 3
      ? x > 119 && x < 338 && y > 790 && y < 921 && y < 841 + Math.max(0, x - 146) * 0.65
      : view === 4
        ? x > 730 && x < 922 && y > 785 && y < 924 && y < 848 + Math.max(0, x - 750) * 0.65
        : view === 0
          ? x > 48 && x < 221 && y > 678 && y < 777 && y < 721 + (x - 69) * 0.51
          : view === 1
            ? x > 540 && x < 727 && y > 685 && y < 787 && y < 710 + (x - 533) * 0.61
            : x > 1115 && x < 1210 && y > 677 && y < 775 && y < 724 + (1192 - x) * 0.88)
  )
    return view === 2 ? 4 : 3
  const l = pose.boots
  if (l && y >= l[2]) {
    const j = Math.abs(x - l[0]) < Math.abs(x - l[1]) ? 1 : 2
    // Don't let the cloak or surrounding shadows drag along with a boot.
    if (view === 1 && id !== 5) return Math.abs(x - l[1]) < (ey - sy) * 0.16 ? 1 : 0
    if (Math.abs(x - l[j - 1]) < (ey - sy) * (id === 5 ? 0.077 : id === 1 ? 0.178 : id === 9 ? 0.123 : 0.108))
      return j
  }
  return 0
}
