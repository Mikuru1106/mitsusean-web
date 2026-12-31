import * as T from 'three'
import { paper, pigment } from './paint'
import { glow, type Visual } from './objects'
import type { Run } from './game'

const plate = new T.PlaneGeometry(6.32, 6.32)
const palettes: T.MeshBasicMaterial[] = []

// Draw on the ground plane, so both renderers keep the player, shadows
// and attack indicators in front of the masonry at every viewing angle.
function seal(state: number) {
  if (palettes[state]) return palettes[state]
  const a = paper(192, 192)
  const ink = ['#d0eafe', '#898db9', '#665d59'][state]
  const trim = ['#8a92db', '#5e6291', '#565254'][state]
  const stone = ['#37394b', '#303449', '#414055', '#343749', '#484458', '#363949']
  const tau = 2 * Math.PI
  // Stone voussoirs, bevels, and a band of small cut diamonds.
  for (let j = 0; j < 192; j++) {
    for (let i = 0; i < 192; i++) {
      const x = i - 95.5, y = j - 95.5
      const r = Math.hypot(x, y)
      if (r > 95) continue
      const angle = (Math.atan2(y, x) + Math.PI) / tau
      const band = r > 74 ? 4 : Math.floor(r / 18.5)
      const u = angle * (band ? band * 6 : 0) + band * 0.5
      const index = Math.floor(u)
      const edge = Math.min(u - index, 1 + index - u) * 16
      const wear = Math.sin(Math.floor(i / 2) * 11.3 + Math.floor(j / 2) * 485.7)
      let col = stone[(index * 5 + band * 7 + Number(wear > 0.94)) % stone.length]
      if (r > 93 || r % 18.5 < 1 || (band && edge < 0.42)) col = '#19182b'
      else if (r % 18.5 < 2.2 || (band && edge < 0.92)) col = '#595769'
      if (r > 89 && r < 91) col = '#84725e'
      if (r > 69 && r < 73) col = '#201d31'
      if (r > 70 && r < 71.6) col = trim
      if (r > 75 && r < 89 && Math.abs(82 - r) + 1.14 * (8 - edge) < 5.5) {
        col = Math.abs(82 - r) + 1.14 * (8 - edge) < 2.7 ? (index % 3 ? trim : ink) : '#1e1b31'
      }
      a.fillStyle = col
      a.fillRect(i, j, 1, 1)
    }
  }
  a.translate(96, 96)
  function engrave(color: string, w: number) {
    a.strokeStyle = color
    a.lineWidth = w
    a.beginPath()
    for (const r of [62, 65]) {
      a.moveTo(r, 0)
      a.arc(0, 0, r, 0, tau)
    }
    for (let n = 0; n < 4; n++) {
      a.moveTo(0, -71)
      a.lineTo(5, -54)
      a.lineTo(0, -41)
      a.lineTo(-5, -54)
      a.closePath()
      a.moveTo(0, -41)
      a.lineTo(0, -20)
      a.moveTo(5, -20)
      a.arc(-20, -20, 25, 0, tau)
      a.rotate(Math.PI / 2)
    }
    a.stroke()
  }
  engrave('#191a30', 4)
  engrave(trim, 1.7)
  a.fillStyle = ink
  for (let k = 0; k < 8; k++) {
    a.beginPath()
    a.moveTo(0, -23)
    a.lineTo(2, -7)
    a.lineTo(0, 0)
    a.lineTo(-2, -7)
    a.fill()
    a.fillRect(-1, -64, 2, 5)
    a.rotate(Math.PI / 4)
  }
  return palettes[state] = new T.MeshBasicMaterial({ map: pigment(a.canvas), alphaTest: 0.5 })
}

export function gaolRing(g: Run): Visual {
  const root = new T.Group()
  // Share the floor's pixel grid as the software camera pans. The cache
  // invalidates automatically when the seal changes material.
  root.userData.scenery = true
  root.position.set(g.room.focus.x, 0, g.room.focus.z)
  const slab = new T.Mesh(plate, seal(0))
  slab.rotation.x = -Math.PI / 2
  slab.position.y = 0.01
  root.add(slab)
  const flame = glow(0x938cff, 2.47)
  flame.position.y = 0.12
  root.add(flame)
  return {
    root,
    update(t) {
      slab.material = seal(g.room.cleared ? 2 : g.gaolActive ? 1 : 0)
      flame.visible = !g.room.cleared && !g.gaolActive
      flame.material.opacity = 0.52 + 0.15 * Math.sin(t * 2.68)
    },
  }
}
