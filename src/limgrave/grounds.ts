import * as T from 'three'
import { place, random, normal, packDonkey, leanTo, woodFire, type Room, type Point } from './routes'
import { paper, pigment, stamp, type Region } from './paint'

const oak: Region = ['stones', 0.002, 0.004, 0.998, 0.496]
const field: Region = ['weald', 0.001, 0.002, 0.998, 0.998]
const karst: Region = ['earth', 0.005, 0.507, 0.495, 0.995]
const wet: Region = ['stones', 0.002, 0.505, 0.998, 0.995]
export function interior(r: Room) {
  return [
    place.home,
    place.study,
    place.chapel,
    place.rescue,
    place.vault,
    place.court,
    place.wagon,
    place.granary,
    place.dining,
  ].some((i) => i === r.id)
}
function stain(
  a: CanvasRenderingContext2D,
  x: number,
  z: number,
  rx: number,
  rz: number,
  tone: string,
  rotation = 0,
) {
  a.save()
  a.translate(x, z)
  a.rotate(rotation)
  a.scale(rx, rz)
  const fade = a.createRadialGradient(0, 0, 0, 0, 0, 1)
  fade.addColorStop(0, tone)
  fade.addColorStop(
    0.45,
    tone.slice(0, 7) +
      Math.floor(parseInt(tone.slice(7, 9), 16) * 0.46)
        .toString(16)
        .padStart(2, '0'),
  )
  fade.addColorStop(1, tone.slice(0, 7) + '00')
  a.fillStyle = fade
  a.fillRect(-1, -1, 2, 2)
  a.restore()
}
// Feather a cross path from the *same* painted track towards each side
// door. The artist's patches of grass continue between the routes.
function tracks(r: Room, a: CanvasRenderingContext2D, s: number) {
  const len = Math.ceil((r.w + 1) * s)
  for (const d of r.doors) {
    const dx = normal[d.side].x
    if (!dx) continue
    const h = s * 6
    const path = paper(len, h)
    path.translate(len / 2, h / 2)
    path.rotate(Math.PI / 2)
    stamp(path, ['weald', 0.378, 0.008, 0.603, 0.997], -h * 0.5, -len * 0.5, h, len)
    path.setTransform(1, 0, 0, 1, 0, 0)
    path.globalCompositeOperation = 'destination-in'
    const across = path.createLinearGradient(0, 0, 0, h)
    for (const [k, v] of [
      [0, 0],
      [0.215, 0.39],
      [0.37, 0.96],
      [0.62, 0.97],
      [0.77, 0.44],
      [1, 0],
    ])
      across.addColorStop(k, 'rgba(0,0,0,' + v + ')')
    path.fillStyle = across
    path.fillRect(0, 0, len, h)
    const end = path.createLinearGradient(0, 0, len * 0.31, 0)
    end.addColorStop(0, '#0000')
    end.addColorStop(1, '#000')
    path.fillStyle = end
    path.fillRect(0, 0, len, h)
    a.save()
    a.translate(-0.8 * dx, d.z)
    a.scale(dx, 1)
    a.drawImage(path.canvas, 0, -3, len / s, 6)
    a.restore()
  }
}

const textile: Region = ['insignia', 0.038, 0.013, 0.306, 0.301]
const drift: Region = ['insignia', 0.365, 0.016, 0.631, 0.293]
const letters: Region = ['insignia', 0.687, 0.022, 0.972, 0.293]
function dressFloor(a: CanvasRenderingContext2D, r: Room) {
  const roll = random(r.seed + 293)
  function patch(
    region: Region,
    x: number,
    z: number,
    w: number,
    h: number,
    angle: number,
    strength: number,
  ) {
    a.save()
    a.globalAlpha = strength
    a.translate(x, z)
    a.rotate(angle)
    stamp(a, region, -w * 0.5, -h * 0.5, w, h)
    a.restore()
  }
  if ([place.tomb, place.pen, place.chapelRoad, place.prison].some((id) => id === r.id)) {
    for (const stone of r.dressing)
      if (stone.type === 'grave') patch(drift, stone.x, stone.z + 0.4, 3.97, 1.95, stone.x * 0.22, 0.41)
  }
  if (r.id === place.home) {
    patch(textile, 0, -0.51, 7.56, 7.71, 0.016, 0.305)
    patch(letters, -5.11, 2.54, 1.17, 1.01, -0.57, 0.545)
    patch(letters, -8.32, -1.32, 0.98, 0.86, 0.653, 0.468)
  }
  if ([place.dining, place.wagon, place.granary, place.stairs].some((id) => id === r.id)) {
    patch(textile, r.focus.x, r.focus.z, 5.9, r.shape === 'ring' ? 5.2 : 8.91, 0, 0.55)
    for (const side of [-1, 1]) {
      patch(letters, side * 3.5, -r.h + 0.82, 1.54, 1.28, side * 0.45, 0.71)
      patch(letters, side * 3.85, r.focus.z + 1.45, 1.36, 1.29, side * 0.82, 0.54)
    }
  }
  if (r.id === place.study || r.id === place.chapel) {
    patch(textile, 0, -0.55, 5.53, 7.43, 0.008, 0.61)
    if (r.id === place.study)
      for (let i = 0; i < 7; i++) {
        patch(
          letters,
          (i % 2 ? -1 : 1) * (3.3 + roll() * 2.6),
          roll() * 7.81 - 3.61,
          1.14,
          0.91,
          roll() * 2,
          0.57,
        )
      }
  }
  if (r.id === place.court || r.id === place.rescue || r.id === place.vault) {
    for (const s of [-1, 1]) {
      patch(letters, 3.76 * s, -1.44, 0.92, 0.89, roll() * 1.4, 0.563)
      patch(textile, 3.91 * s, -2.17, 3.63, 3.47, 0.02 * s, 0.329)
    }
  }
  if (
    r.id === place.lens ||
    r.id === place.bridge ||
    r.terrain === 'meadow' ||
    r.id === place.tower ||
    r.id === place.lane
  ) {
    const royal = r.id === place.lens
    const piles = royal ? 32 : r.terrain === 'meadow' ? 15 : 11
    for (let j = 0; j < piles; j++) {
      const side = j % 2 ? 1 : -1,
        x = side * (r.w - 0.42 - roll() ** 1.62 * (royal ? 6.29 : 3.7)),
        z = (roll() - 0.5) * r.h * 1.93
      for (let i = 0; i < (royal ? 6 : 3); i++) {
        const size = (0.35 + roll() * 0.97) * (royal ? 1.32 : 1)
        const xx = x - side * roll() * 1.49,
          zz = z + (roll() - 0.5) * 2.57
        patch(drift, xx, zz, size, size * (0.77 + roll() * 0.31), roll() * 6.28, 0.39 + roll() * 0.42)
      }
    }
    for (let i = 0; i < (royal ? 67 : 31); i++) {
      const size = 0.13 + 0.122 * roll()
      patch(
        ['insignia', 0.365, 0.064, 0.435, 0.125],
        (roll() - 0.5) * r.w * 1.83,
        (roll() - 0.5) * r.h * 1.77,
        size,
        size,
        roll() * 6.28,
        0.6,
      )
    }
  }
}

// World coordinates are used for all transitions, light pools and cutouts.
// The stonework itself comes from a single continuous painting per surface.
export function masonry(r: Room, torches: Point[]) {
  const s = 36,
    w = r.w,
    h = r.h,
    inside = interior(r)
  const meadow = r.terrain === 'meadow',
    cave = r.terrain === 'grotto'
  const hall = r.id === place.home,
    royal = r.id === place.lens
  const a = paper(w * 2 * s, h * 2 * s)
  a.scale(s, s)
  a.translate(w, h)
  const rect = inside ? oak : meadow ? field : cave ? karst : wet
  const extra = hall ? 0 : ((r.seed >>> 6) % 6) * 0.18
  a.save()
  if (!hall && (r.seed & 8) !== 0) a.scale(-1, 1)
  if (!hall && !meadow && (r.seed & 16) !== 0) a.scale(1, -1)
  // In the long rooms, the joins follow the outside edges of painted
  // courses. The terrain keeps a constant scale as the map grows.
  if (h >= 9 && !cave && !meadow) {
    const centre = h > 0.65 * w ? 0 : (r.seed % 9) * 0.12
    for (const top of [-1, 1]) {
      a.save()
      a.translate(0, centre)
      if (top < 0) a.scale(-1, 1)
      stamp(a, rect, -w - extra, top < 0 ? -h - centre : 0, 2 * w + extra * 1.8, h - top * centre)
      a.restore()
    }
  } else stamp(a, rect, -w - extra, -h - extra * 0.8, 2 * w + extra * 1.8, 2 * h + extra * 1.5)
  a.restore()
  if (meadow) tracks(r, a, s)
  dressFloor(a, r)
  if ([place.lake, place.gate, place.sewer].some((id) => id === r.id)) {
    for (const side of [-1, 1]) {
      stain(a, side * (w - 1.6), 2.3 * side, 7.96, 10.55, '#1160719e', 0.31)
      stain(a, side * w, 1.1 * side, 4.02, 7.34, '#57869c8c', -0.29)
    }
  }
  if ([place.tomb, place.pen, place.chapelRoad, place.prison].some((id) => id === r.id)) {
    a.fillStyle = '#361f433f'
    a.fillRect(-w, -h, 2 * w, 2 * h)
  }
  if ([place.wolves, place.woods].some((id) => id === r.id)) {
    a.fillStyle = '#0c253952'
    a.fillRect(-w, -h, 2 * w, 2 * h)
    for (const prop of r.dressing)
      if (prop.type === 'tree') stain(a, prop.x, prop.z, 5.51, 9.61, '#062632c2', 0.49)
  }
  if (inside) {
    a.fillStyle = '#19132750'
    a.fillRect(-w, -h, 2 * w, 2 * h)
    stain(a, -3.9, 2.4, 7.1, 8.4, '#12213056', 0.42)
  } else if (meadow) {
    a.fillStyle = '#1326343c'
    a.fillRect(-w, -h, 2 * w, 2 * h)
    stain(a, -6.8, 4.6, 8.5, 11, '#0a1b2594', -0.53)
    stain(a, 10, -5, 8.2, 14, '#09172380', -0.6)
  } else {
    a.fillStyle = cave ? '#041e282a' : '#09233158'
    a.fillRect(-w, -h, 2 * w, 2 * h)
    stain(a, -w * 0.69, -h * 0.69, 7.8, 12, '#0611267c', -0.63)
    stain(a, w * 0.8, h * 0.52, 10.4, 8, '#06161b8b', 0.42)
  }
  for (const e of r.edges) {
    const n = normal[e.side]
    a.save()
    a.translate(e.x, e.z)
    a.rotate(Math.atan2(n.x, -n.z))
    const thick = e.side === 'N' ? 2.64 : 1.45
    const shade = (fade: CanvasGradient) => {
      fade.addColorStop(0, meadow ? '#101c1e9a' : '#080e13df')
      fade.addColorStop(0.24, '#08101557')
      fade.addColorStop(1, '#060e1700')
      return fade
    }
    a.fillStyle = shade(a.createLinearGradient(0, 0, 0, thick))
    a.fillRect(-e.length / 2, 0, e.length, thick)
    // Connect the two shadow bands round an exposed corner. The horizontal
    // edge owns the quadrant, so the two walls never darken it twice.
    if (!n.x) for (const sign of [-1, 1]) {
      const tip = sign * e.length / 2
      if (Math.abs(e.x + tip * -n.z) >= r.w) continue
      a.save()
      a.translate(tip, 0)
      a.scale(sign * 1.45, thick)
      a.fillStyle = shade(a.createRadialGradient(0, 0, 0, 0, 0, 1))
      a.fillRect(0, 0, 1, 1)
      a.restore()
    }
    a.restore()
  }
  const camp = r.special === 'merchant'
  if (camp) {
    // Cool the earth first so its grain survives beneath the warm light.
    a.fillStyle = meadow ? '#12142680' : '#0e10214a'
    a.fillRect(-w, -h, 2 * w, 2 * h)
    stain(a, woodFire.x, woodFire.z, 1.42, 1.08, '#180e18df')
  }
  a.globalCompositeOperation = 'screen'
  // A weathered window lets a diagonal current of cold light cut through
  // the amber reflected on the floor. Brightness follows the underlying rock.
  if (inside) {
    stain(a, -7, -0.6, 1.7, 10, '#82aac528', -0.42)
    stain(a, -5.34, -0.7, 0.56, 9.7, '#93b2cd21', -0.42)
    stain(a, 7.18, 2.83, 1.36, 9, '#6c85ae21', 0.37)
  }
  if (hall) {
    stain(a, 6.66, -4.08, 5.1, 6.1, '#ff872459')
    stain(a, 6.68, -3.72, 2.3, 4.6, '#ffa53455')
    stain(a, -7.05, -3.61, 3.96, 4.3, '#fe81294f')
    stain(a, -0.3, -0.33, 6.5, 6.24, '#f4b05c39')
    stain(a, 0, 3.3, 4.4, 4, '#f4be7a19')
  }
  if (royal || r.id === place.bridge || r.id === place.tower) {
    stain(a, -3.11, -4.8, 4.2, 18, royal ? '#f7dd9440' : '#a5d6e623', 0.31)
    stain(a, -3, -4.61, 12.2, 5, '#eceac41a', 0.15)
  }
  if (meadow && !camp) {
    stain(a, -3.76, -4.59, 5.41, 17.2, '#ffe49531', 0.68)
    stain(a, 4.49, 4.22, 3.5, 14.9, '#f7de9128', 0.74)
    stain(a, 0, -h * 0.91, 13, 6, '#e2e6b72c')
  }
  if (cave) stain(a, 1, 0.59, 9.47, 5.18, '#69c9cc1b', -0.51)
  // A low, broken reflection under the overcast sky. Keep the paint
  // under the torch pools and the stamped contact shadows.
  if (!inside && !meadow) {
    const gust = random(r.seed ^ 0x23bd51)
    for (let i = 0; i < (cave ? 11 : 18); i++) {
      const x0 = (gust() - 0.5) * 1.86 * w,
        z0 = (gust() - 0.5) * 1.89 * h
      const size = 0.6 + 1.8 * gust()
      stain(a, x0, z0, size, size * 0.58, cave ? '#5689991f' : royal ? '#cdb88912' : '#80afbf1c')
      for (let k = 0; k < 38; k++) {
        const zz = gust() * 0.68 - 0.34
        const x = x0 + (gust() - 0.5) * size * (1.65 - 2.7 * Math.abs(zz))
        const z = z0 + zz * size
        a.fillStyle = gust() < 0.21 ? '#bcdae324' : '#83adc311'
        a.fillRect(Math.round(x * s) / s, Math.round(z * s) / s, (2 + Math.floor(gust() * 9)) / s, 1 / s)
      }
    }
  }
  if (camp) {
    const { x, z } = woodFire
    stain(a, x + 0.21, z, 6.63, 5.47, '#fe70276d')
    stain(a, x, z + 0.37, 3.49, 3.06, '#ffa13783')
    stain(a, x, z + 0.46, 1.58, 1.94, '#ffc15f61')
    // Rubbed earth, ash and wood chips nearest the embers. Stay on the
    // existing floor plane so none of the debris interferes with movement.
    const ember = random(r.seed ^ 0x34cea8)
    for (let i = 0; i < 99; i++) {
      const angle = ember() * Math.PI * 2
      const distance = 0.42 + 1.81 * ember() ** 2
      const px = x + Math.cos(angle) * distance
      const pz = z + Math.sin(angle) * distance * 0.79
      a.fillStyle = ember() < 0.69 ? '#ffc06747' : '#ffa9557f'
      a.fillRect(Math.round(px * s) / s, Math.round(pz * s) / s, (1 + Math.floor(ember() * 5)) / s, 2 / s)
    }
  }
  for (const p of torches) stain(a, p.x, p.z + 0.61, 3.14, 3.77, '#f07e283e')
  for (const o of r.blocks) if (o.kind === 'font') stain(a, o.x, o.z, 4.7, 4.3, '#ffcd6a49')
  for (const o of r.dressing) if (o.type === 'bowl') stain(a, o.x, o.z, 2.64, 2.73, '#eb7a323c')
  for (const d of r.doors) stain(a, d.x, d.z, 2.24, 2.65, '#f9c3762d')
  a.globalCompositeOperation = 'source-over'
  if (camp) {
    for (const [x, z, radius, length] of [
      [leanTo.x, leanTo.z, 1.98, 2.52],
      [packDonkey.x, packDonkey.z, 1.74, 2.86],
      [0, -1.12, 1.04, 2.15],
    ]) {
      const ray = Math.atan2(z - woodFire.z, x - woodFire.x)
      stain(a, x + Math.cos(ray) * 0.91, z + Math.sin(ray) * 0.91, length, radius * 0.78, '#070716ce', ray)
      // The standing pack animal has four small hoof contacts in sights.ts.
      if (x !== packDonkey.x) stain(a, x, z, radius * 1.2, 0.45, '#0e0c16f2')
    }
    stain(a, woodFire.x, woodFire.z, 1.21, 0.56, '#492124d4')
  }
  // Long penumbras sit behind the feet. Breakable items receive only their
  // own dynamic shadows, so destroyed or picked up props leave no dark marks.
  for (const o of r.blocks) {
    if (o.fixture || Number.isFinite(o.hp)) continue
    if (o.kind === 'table') {
      stain(a, 0.18, -0.49, 4.58, 3.97, '#0d0c11f8')
      for (const sign of [-1, 1]) {
        stain(a, sign * 2.52, 0.99, 1.39, 1.18, '#0c0b11d4')
        stain(a, sign * 2.48, -2.57, 1.16, 0.96, '#0c0b11d4')
      }
    } else {
      const size = o.kind === 'tree' ? 2.36 : o.kind === 'font' ? 0.72 : 1
      const side = hall ? Math.sign(o.x) : 1
      stain(
        a,
        o.x + side * 0.68 * size,
        o.z + 0.42 * size,
        2.45 * size,
        0.91 * size,
        '#080e17ba',
        side * 0.53,
      )
      stain(a, o.x, o.z, o.r * 1.8, o.r * 1.51, '#050912d1')
    }
  }
  for (const o of r.dressing)
    if (['tree', 'case', 'grave', 'bowl'].includes(o.type))
      stain(a, o.x + 0.18, o.z + 0.12, o.size * 0.91, o.size * 0.4, '#070911c9', 0.068)
  // Protect the physical outline of L, T, and loop rooms.
  for (const cut of r.voids) a.clearRect(cut.left, cut.top, cut.right - cut.left, cut.bottom - cut.top)
  // Continue the real ground grain into the shadow behind each uneven
  // northern lip. Include recessed returns and the far side of a courtyard.
  // This is visual overlap only. Door / collision coordinates stay fixed.
  const pad = Math.ceil(s * 1.46)
  const sheet = paper(a.canvas.width, a.canvas.height + pad)
  sheet.drawImage(a.canvas, 0, pad)
  for (const edge of r.edges) {
    if (edge.side !== 'N') continue
    const x = (w + edge.x - edge.length / 2) * s
    const y = (h + edge.z) * s + pad
    const width = edge.length * s
    const overlap = edge.z === -h ? pad : Math.ceil(0.85 * s)
    sheet.drawImage(a.canvas, x, y - pad, width, s, x, y - overlap, width, overlap)
    const dark = sheet.createLinearGradient(0, y - overlap, 0, y + s * 0.31)
    dark.addColorStop(0, '#130d21')
    dark.addColorStop(0.49, '#140f20df')
    dark.addColorStop(1, '#120e1a00')
    sheet.fillStyle = dark
    sheet.fillRect(x, y - overlap, width, overlap + s * 0.31)
  }
  const result = new T.Mesh(
    new T.PlaneGeometry(w * 2, h * 2 + pad / s),
    new T.MeshBasicMaterial({ map: pigment(sheet.canvas), alphaTest: 0.5 }),
  )
  result.position.z = -pad / (2 * s)
  result.rotation.x = -Math.PI / 2
  return result
}
