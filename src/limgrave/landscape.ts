import * as T from 'three'
import { place, type Room } from './routes'
import { piece, paper, pigment, stamp, type Region } from './paint'
import { enclosure } from './enclosure'
import { masonry, interior } from './grounds'
import { sides } from './carve'

// A far plane remains still behind the moving lip of the cliff. Interiors
// fade into vaulted galleries below, with the same ambient colour as the room.
const skies = new Map<string, T.CanvasTexture>()
export function backdrop(r: Room) {
  const key = interior(r) ? 'hall' : r.id === place.tower ? 'tree' : r.terrain
  const found = skies.get(key)
  if (found) return found
  const a = paper(704, 396)
  const attic = key === 'hall',
    meadow = key === 'meadow',
    cave = key === 'grotto',
    dawn = key === 'tree'
  const region: Region = attic
    ? ['vaults', 0.038, 0.005, 0.948, 0.329]
    : meadow
      ? ['horizons', 0.002, 0.002, 0.497, 0.498]
      : cave
        ? ['horizons', 0.002, 0.502, 0.498, 0.998]
        : dawn
          ? ['horizons', 0.503, 0.502, 0.997, 0.997]
          : ['horizons', 0.503, 0.003, 0.997, 0.497]
  stamp(a, region, 0, 0, 704, 396)
  const fog = a.createLinearGradient(0, 0, 0, 396)
  fog.addColorStop(0, attic ? '#080514d1' : dawn ? '#2a13295e' : meadow ? '#18213480' : '#12182a85')
  fog.addColorStop(0.5, attic ? '#0b0716e0' : cave ? '#100d1de5' : dawn ? '#24142ba5' : '#090e23b3')
  fog.addColorStop(1, attic ? '#0c0917f3' : '#080b1ceb')
  a.fillStyle = fog
  a.fillRect(0, 0, 704, 396)
  const tex = pigment(a.canvas)
  skies.set(key, tex)
  return tex
}

export function landscape(r: Room) {
  const shell = enclosure(r)
  const surface = masonry(r, shell.torches)
  const group = shell.group
  if (r.id === place.court || r.id === place.rescue || r.id === place.chapel) {
    for (const s of sides) {
      const banner = piece('banner', 1.66, 2.72, s > 0)
      banner.position.set(s * (r.id === place.chapel ? 6.89 : 4.83), 0.98, -r.h + 0.182)
      const light = piece('lantern', 0.59, 1.24)
      light.position.set(s * 2.98, 1.4, -r.h + 0.21)
      group.add(banner, light)
      shell.torches.push({ x: s * 2.98, z: -r.h + 0.31, height: 1.95 })
    }
  }
  if (r.id === place.vault) {
    for (const s of sides) {
      const desk = piece('desk', 3.04, 2.277, s < 0)
      desk.position.set(3.92 * s, 0, -2.38)
      group.add(desk)
    }
  }
  return { surface, shell }
}
