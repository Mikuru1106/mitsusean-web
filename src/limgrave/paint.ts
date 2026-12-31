import * as T from 'three'
import { axis } from './silk'
import weald from './murals/weald.png'
import insignia from './murals/insignia.png'
import verges from './murals/verges.png'
import banks from './murals/banks.png'
import crossings from './murals/crossings.png'
import stones from './murals/stones.png'
import horizons from './murals/horizons.png'
import relics from './murals/relics.png'
import wilds from './murals/grove.png'
import accord from './murals/covenant.png'
import earth from './murals/underfoot.png'
import hearth from './murals/manor.png'
import vaults from './murals/cloisters.png'
import waymarks from './reliquary/waymarks.png'
import ways from './reliquary/ways.png'
import arches from './murals/thresholds.png'

// These are production paintings, not a pre-render of the room. A fixed-view
// relief keeps individual steps, stonework and furniture in the world depth
// buffer. Both renderers consume the same pigment and measured depth values.
function read(url: string) {
  const source = new Image()
  source.src = url
  return source
}
export const art = {
  weald: read(weald),
  insignia: read(insignia),
  verges: read(verges),
  banks: read(banks),
  crossings: read(crossings),
  stones: read(stones),
  horizons: read(horizons),
  relics: read(relics),
  wilds: read(wilds),
  accord: read(accord),
  earth: read(earth),
  hearth: read(hearth),
  vaults: read(vaults),
  ways: read(ways),
  waymarks: read(waymarks),
  arches: read(arches),
}
export const paintings = Object.values(art).map((source) => source.decode())
export const paintedReady = Promise.all(paintings)
export type Region = readonly [keyof typeof art, number, number, number, number]
const plate = (x: number, y: number, x1: number, y1: number) =>
  ['waymarks', x / 1448, y / 1086, x1 / 1448, y1 / 1086] as const
const catalog = {
  tent: plate(34, 39, 388, 334),
  wagon: plate(392, 77, 714, 333),
  arch: plate(716, 73, 1062, 330),
  elder: plate(1066, 75, 1418, 335),
  pikes: plate(56, 366, 366, 679),
  palisade: plate(382, 390, 716, 677),
  nest: plate(722, 477, 1044, 680),
  fountain: plate(1065, 363, 1388, 679),
  cellar: plate(20, 748, 381, 1040),
  ore: plate(384, 757, 711, 1035),
  briar: plate(717, 740, 1063, 1037),
  cage: plate(1105, 715, 1409, 1038),
  crate: ['relics', 0.047, 0.022, 0.304, 0.312],
  barrel: ['relics', 0.379, 0.012, 0.623, 0.323],
  urn: ['relics', 0.7, 0.03, 0.959, 0.317],
  bowl: ['relics', 0.074, 0.313, 0.275, 0.667],
  candles: ['relics', 0.365, 0.368, 0.623, 0.668],
  memoir: ['relics', 0.658, 0.326, 0.993, 0.667],
  books: ['relics', 0.015, 0.691, 0.299, 0.991],
  desk: ['relics', 0.312, 0.682, 0.665, 0.992],
  font: ['relics', 0.687, 0.671, 0.973, 0.994],
  oak: ['wilds', 0.001, 0.002, 0.334, 0.495],
  sapling: ['wilds', 0.35, 0.002, 0.665, 0.495],
  hovel: ['wilds', 0.668, 0.054, 0.999, 0.488],
  crag: ['wilds', 0.002, 0.588, 0.33, 0.964],
  grass: ['wilds', 0.335, 0.652, 0.665, 0.951],
  ruins: ['wilds', 0.668, 0.5, 0.999, 0.978],
  table: ['accord', 0, 0, 1, 1],
  fireplace: ['hearth', 0.012, 0.009, 0.33, 0.462],
  bookcase: ['hearth', 0.341, 0.012, 0.659, 0.47],
  forge: ['insignia', 0.302, 0.314, 0.669, 0.64],
  banner: ['insignia', 0.039, 0.32, 0.292, 0.643],
  swords: ['insignia', 0.687, 0.315, 0.976, 0.645],
  lantern: ['insignia', 0.087, 0.645, 0.239, 0.99],
  fingers: ['insignia', 0.297, 0.65, 0.636, 0.974],
  winch: ['insignia', 0.655, 0.674, 0.978, 0.972],
  column: ['hearth', 0.083, 0.492, 0.256, 0.993],
  weapons: ['hearth', 0.671, 0.51, 0.985, 0.984],
  atrium: ['arches', 0.017, 0.017, 0.312, 0.487],
  gateway: ['arches', 0.336, 0.006, 0.661, 0.488],
  gallery: ['arches', 0.67, 0.053, 0.999, 0.486],
  stump: ['arches', 0.026, 0.513, 0.302, 0.989],
  graves: ['arches', 0.334, 0.531, 0.656, 0.983],
  rampart: ['arches', 0.669, 0.605, 0.998, 0.956],
  cloister: ['vaults', 0, 0.002, 1, 0.33],
  keep: ['vaults', 0, 0.339, 1, 0.661],
  cave: ['vaults', 0, 0.672, 1, 0.996],
} as const satisfies Record<string, Region>
export type Piece = keyof typeof catalog
export function stamp(
  a: CanvasRenderingContext2D,
  region: Region,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const [id, l, t, r, b] = region
  const i = art[id],
    sw = i.naturalWidth,
    sh = i.naturalHeight
  a.drawImage(
    i,
    Math.round(sw * l),
    Math.round(sh * t),
    Math.round(sw * (r - l)),
    Math.round(sh * (b - t)),
    x,
    y,
    w,
    h,
  )
}
export function paper(w: number, h: number) {
  const sheet = document.createElement('canvas')
  sheet.width = Math.max(1, Math.round(w))
  sheet.height = Math.max(1, Math.round(h))
  const a = sheet.getContext('2d', { willReadFrequently: true })!
  a.imageSmoothingQuality = 'high'
  return a
}
export function pigment(sheet: HTMLCanvasElement) {
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.NearestFilter
  map.minFilter = T.NearestFilter
  map.generateMipmaps = false
  return map
}
const backwalls = new Set<Piece>(['cloister', 'keep', 'cave'])
const doorways = new Set<Piece>(['atrium', 'gateway', 'gallery'])
const paints = new Map<string, T.MeshBasicMaterial>()
const elevations = new Map<Piece, { width: number; height: number; values: Float32Array; foot: number }>()
const clamp = T.MathUtils.clamp
// Nominal ink widths at the gameplay scale, not the resolution of the
// uploaded sheets. Foot = projected support plane, key = local exposure.
type Profile = Partial<Record<Piece, number>>
const widths: Profile = {
  tent: 149,
  wagon: 145,
  arch: 137,
  elder: 114,
  pikes: 113,
  palisade: 137,
  nest: 105,
  fountain: 118,
  cellar: 119,
  ore: 116,
  briar: 121,
  cage: 97,
  fingers: 214,
  lantern: 42,
  swords: 80,
  desk: 124,
  candles: 36,
  bowl: 53,
  grass: 108,
  table: 270,
  column: 72,
}
const soles: Profile = {
  tent: 0.883,
  wagon: 0.877,
  elder: 0.873,
  fountain: 0.885,
  nest: 0.872,
  cage: 0.89,
  font: 0.801,
  crate: 0.797,
  barrel: 0.838,
  table: 0.679,
  weapons: 0.897,
  stump: 0.86,
}
const exposure: Profile = {
  tent: 0.76,
  wagon: 0.76,
  arch: 0.69,
  elder: 0.72,
  pikes: 0.7,
  palisade: 0.69,
  nest: 0.72,
  fountain: 0.66,
  cellar: 0.62,
  ore: 0.65,
  briar: 0.71,
  cage: 0.7,
  banner: 0.66,
  swords: 0.713,
  fingers: 0.694,
  bowl: 0.77,
  candles: 0.82,
  font: 0.93,
  desk: 0.755,
  grass: 0.74,
  crag: 0.74,
  column: 0.654,
  bookcase: 0.671,
  weapons: 0.84,
  forge: 0.78,
  table: 0.82,
  fireplace: 0.759,
}
function measure(id: Piece) {
  if (elevations.has(id)) return elevations.get(id)!
  const wall = backwalls.has(id),
    gate = doorways.has(id)
  const tree = id === 'oak' || id === 'sapling'
  const portable = catalog[id][0] === 'relics'
  const px = widths[id] ?? (wall ? 805 : tree ? 243 : gate ? 160 : portable ? 74 : 140)
  const key = exposure[id] ?? (wall ? 0.54 : tree ? 0.88 : gate ? 0.73 : portable ? 0.837 : 0.79)
  const region = catalog[id],
    img = art[region[0]]
  const a = paper(
    px,
    Math.min(
      214,
      (px * (region[4] - region[2]) * img.naturalHeight) / ((region[3] - region[1]) * img.naturalWidth),
    ),
  )
  const { width, height } = a.canvas
  stamp(a, region, 0, 0, width, height)
  const made = a.getImageData(0, 0, width, height)
  const rgba = made.data
  const foot = soles[id] ?? (wall ? 0.992 : gate ? 0.97 : 0.91)
  const values = new Float32Array(width * height)
  // Distances are fractions of the visible height. The same depth profile
  // can be used on a different size plinth or a mirrored trophy.
  for (let y = 0, k = 0; y < height; y++)
    for (let x = 0; x < width; x++, k++) {
      const v = (y + 0.5) / height,
        u = (x + 0.5) / width,
        dx = Math.abs(2 * u - 1)
      const r = rgba[k * 4],
        g = rgba[k * 4 + 1],
        b = rgba[k * 4 + 2],
        l = (r * 0.27 + g * 0.62 + b * 0.11) / 255
      const p = foot - v
      let z = 0.02 + 0.052 * Math.sqrt(Math.max(0, 1 - dx * dx))
      if (tree) z = v > 0.596 ? 0.021 : 0.002 + 0.061 * Math.cos(3.1 * (u - 0.5))
      if (region[0] === 'waymarks') {
        const round = Math.sqrt(Math.max(0, 1 - dx * dx))
        z = (0.063 + 0.07 * v) * round - 0.036
        if (id === 'tent') z = (0.052 + 0.195 * v) * (1 - dx) - 0.084
        if (id === 'wagon' || id === 'ore') z = v < 0.49 ? v * 0.23 - 0.07 : 0.126 + 0.042 * round
        if (id === 'palisade' || id === 'pikes') z = 0.047 * v + 0.023 * Math.sin(33 * u)
        if (id === 'cage' || id === 'fountain') z = 0.174 * round - 0.067 + (v > 0.67 ? 0.061 : 0)
        if (id === 'elder' || id === 'nest') z = 0.244 * (v - 0.42) * round
      }
      if (id === 'grass' || id === 'crag') z = 0.16 * (v - 0.61)
      if (wall) z = 0.003 + Math.max(0, l - 0.098) * 0.026
      if (gate) z = (dx > 0.37 ? 0.054 : 0.0) + Math.max(0, v - 0.78) * 0.5
      if (id === 'column' || id === 'stump') {
        z = 0.149 * Math.sqrt(Math.max(0, 1 - dx * dx)) - 0.034
        if (v < 0.084) z += 2.42 * (v - 0.084)
        if (v > 0.803) z += 0.068
      }
      if (id === 'crate') z = clamp((v - 0.197) * 1.34, -0.299, 0.201)
      if (id === 'barrel' || id === 'urn')
        z = v < 0.206 ? (v - 0.154) * 1.38 : 0.163 * Math.sqrt(Math.max(0, 1 - dx * dx))
      if (id === 'font') z = (v - 0.798) * 0.35
      if (id === 'weapons') z = dx > 0.79 ? 0.012 : 0.055
      if (id === 'bookcase') z = dx > 0.51 ? 0.12 : 0.035
      if (id === 'forge' || id === 'fireplace') z = v > 0.74 ? 0.148 : dx > 0.62 ? 0.091 : 0.005
      if (id === 'table') {
        // Different elevations for the far chairs, the elliptical table top,
        // the swords at its heart, the apron and the near pair of seats.
        const disk = (dx / 0.827) ** 2 + ((v - 0.512) / 0.239) ** 2
        z = clamp((v - 0.497) * 1.38, -0.41, 0.39)
        if (disk > 1 && v < 0.5) z = dx < 0.36 ? -0.442 : -0.251
        if (v < 0.446 && v > 0.158 && dx < 0.39) z = Math.max(z, -0.059)
        if (v > 0.586 && dx > 0.519 && disk > 0.902) z = 0.291
        if (v > 0.774 && dx < 0.519) z = 0.22
      }
      // The front bevel never sinks through the ground plane, even at the
      // lowest pixels of a chair leg or on the lip of a footstone.
      // The narrow contact shadow sits 0.036 above ground. Keep exposed
      // roots in front of it even where the last few pixels touch the bank.
      z = Math.max(z + (l - 0.22) * 0.009, ((tree ? 0.017 : 0.006) - p) / axis.y)
      values[k] = z / axis.z
      // Keep shadow hues connected to the masonry. Let bright wax, lit iron,
      // and painted flame cores retain their full colour.
      const heat = Math.max(0, (l - 0.56) * 2.2)
      const value = key + heat * 0.135
      const cool = (1 - l) * (wall ? 9.9 : 4.1)
      const r0 = l * 255
      const sat = wall ? 0.72 : gate ? 0.76 : 0.907
      const level = Math.round((r0 * value) / 15) * 15
      const light = level * 0.75 + r0 * value * 0.25
      const edge =
        rgba[k * 4 + 3] > 110 &&
        (rgba[k * 4 - 1] < 111 ||
          rgba[k * 4 + 7] < 111 ||
          rgba[4 * (k - width) + 3] < 111 ||
          rgba[4 * (k + width) + 3] < 111)
      rgba[k * 4] = edge ? 32 : light + (r - r0) * value * sat + cool * 0.47
      rgba[k * 4 + 1] = edge ? 21 : light + (g - r0) * value * sat + cool * 0.53
      rgba[k * 4 + 2] = edge ? 41 : light + (b - r0) * value * sat + cool
      rgba[k * 4 + 3] = rgba[k * 4 + 3] > (wall ? 20 : id === 'font' ? 67 : 110) ? 255 : 0
    }
  a.putImageData(made, 0, 0)
  paints.set(id, new T.MeshBasicMaterial({ map: pigment(a.canvas), alphaTest: 0.5, side: T.DoubleSide }))
  const info = { width, height, values, foot }
  elevations.set(id, info)
  return info
}
export function relief(id: Piece, w: number, h: number, reverse = false) {
  const spec = measure(id)
  const geo = new T.PlaneGeometry(w, h / axis.z, Math.ceil(w * 10), Math.ceil(h * 13))
  const p = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let j = 0; j < p.count; j++) {
    const x = clamp((uv.getX(j) * spec.width) | 0, 0, spec.width - 1)
    const y = clamp(((1 - uv.getY(j)) * spec.height) | 0, 0, spec.height - 1)
    const d = spec.values[x + y * spec.width] * h
    p.setXYZ(j, p.getX(j), p.getY(j) + d * axis.y, d * axis.z)
  }
  geo.userData.rise = spec.values
  const m = new T.Mesh(geo, paints.get(id)!)
  m.position.y = ((spec.foot - 0.5) * h) / axis.z
  if (id === 'oak' || id === 'sapling') m.position.x = w * (reverse ? -1 : 1) * (id === 'oak' ? -0.09 : 0.08)
  m.scale.x = reverse ? -1 : 1
  m.userData.cast = id
  m.userData.carved = true
  return m
}
export function piece(id: Piece, w: number, h: number, reverse = false) {
  const root = new T.Group()
  root.add(relief(id, w, h, reverse))
  root.userData.anchored = true
  return root
}
