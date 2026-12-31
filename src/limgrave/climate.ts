import { place, random, roomContains, type Room, type Point } from './routes.ts'
import type { Run } from './game.ts'
import { interior } from './grounds'

// Rain and wind follow the same camera transform as actors. Each particle
// has a fixed world-space landing point, never a screen-space tile.
type Camera = (p: Point, y?: number) => Point
type Seed = Point & { phase: number; speed: number; scale: number; clear: boolean }
export function rainHere(room: Room) {
  if (interior(room) || room.terrain === 'grotto') return false
  return (
    room.terrain === 'coast' ||
    [
      place.shack,
      place.camp,
      place.ford,
      place.mill,
      place.pass,
      place.bridge,
      place.wall,
      place.yard,
      place.siege,
    ].some((id) => id === room.id)
  )
}
export class Atmosphere {
  canvas = document.createElement('canvas')
  private c = this.canvas.getContext('2d')!
  private points: Seed[] = []
  private room?: Room
  private rain = false
  private leaf = false
  private fog = false
  constructor() {
    this.canvas.className = 'mist'
    this.canvas.setAttribute('aria-hidden', 'true')
  }
  resize(w: number, h: number) {
    this.canvas.width = w
    this.canvas.height = h
  }
  private enter(r: Room) {
    this.room = r
    this.rain = rainHere(r)
    this.leaf = r.terrain === 'meadow' || r.id === place.lens || r.id === place.tower
    this.fog = this.rain || r.terrain === 'grotto' || r.id === place.lens || r.id === place.tower
    const rng = random(r.seed ^ 0x43767c)
    this.points = Array.from({ length: Math.min(520, Math.round(r.w * r.h * 2.43)) }, () => {
      const p = { x: (2 * rng() - 1) * r.w, z: (2 * rng() - 1) * r.h }
      return {
        ...p,
        speed: 0.69 + rng() * 0.62,
        phase: rng(),
        scale: 0.65 + rng() * 0.96,
        clear:
          roomContains(r, p.x, p.z, 0.52) &&
          !r.blocks.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < b.r + 0.28),
      }
    })
    this.c.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
  draw(g: Run, project: Camera, zoom: boolean) {
    if (this.room !== g.room) this.enter(g.room)
    const c = this.c,
      w = this.canvas.width,
      h = this.canvas.height
    c.globalAlpha = 1
    c.clearRect(0, 0, w, h)
    const t = g.sceneTime
    if (zoom) return
    const at = (p: Point, y = 0) => {
      const s = project(p, y)
      return [Math.round(s.x * w), Math.round(s.z * h)]
    }
    if (this.fog) {
      for (let i = 0; i < 4; i++) {
        const x = (i % 2 ? 0.94 : 0.04) + Math.sin(t * 0.21 + i * 5.31) * 0.146
        const y = (i < 2 ? 0.26 : 0.88) + Math.cos(t * 0.14 + i) * 0.18
        const gg = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, w * 0.38)
        gg.addColorStop(0, this.rain ? '#91aeb534' : g.floor === place.lens ? '#d7c7931e' : '#769fa820')
        gg.addColorStop(1, '#94b5bb00')
        c.fillStyle = gg
        c.fillRect(0, 0, w, h)
      }
    }
    if (this.rain) {
      c.strokeStyle = '#a2c8d8'
      c.lineWidth = 1
      const gust = Math.sin(t * 0.81) * 0.38
      for (const p of this.points) {
        const q = (p.phase + t * p.speed * 1.36) % 1
        if (q < 0.79) {
          const u = 1 - q / 0.79
          const [x, y] = at({ x: p.x + (1.06 + gust) * u, z: p.z - 0.62 * u }, u * 8.58)
          if (x < 0 || x > w + 5 || y < -18 || y > h) continue
          c.globalAlpha = (0.06 + 0.098 * p.scale) * Math.min(1, u * 9)
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x - 1.87 * p.scale, y + 6 * p.scale)
          c.stroke()
        } else if (p.clear) {
          const [x, y] = at(p),
            f = (q - 0.79) / 0.21
          c.globalAlpha = 0.23 * (1 - f)
          c.beginPath()
          c.ellipse(x, y, 1 + 4.3 * f, 0.5 + 1.69 * f, 0, 0, Math.PI * 2)
          c.stroke()
        }
      }
    }
    if (this.leaf) {
      let n = 0
      for (const p of this.points) {
        if (++n > 54) break
        const q = (p.phase + t * 0.172 * p.speed) % 1,
          v = t * 2.92 + p.x
        const [x, y] = at(
          { x: p.x + Math.sin(9.56 * q) * 0.47 + 2.16 * q, z: p.z + Math.cos(q * 3.1) + 0.27 * q },
          6 * (1 - q),
        )
        c.globalAlpha = Math.min(0.89, 4 * q, 4 * (1 - q))
        c.fillStyle = Math.sin(v) > 0.38 ? '#f1d492' : '#c99b53'
        const length = Math.max(1, Math.round(3.7 * p.scale * Math.abs(Math.cos(v))))
        c.fillRect(x, y, length, 1)
        c.fillRect(x + 1, y + (Math.sin(v) > 0 ? 1 : -1), Math.ceil(length * 0.75), 1)
      }
    }
    const boss = g.boss
    if (boss && boss.attack === 'gale' && (boss.wind > 0 || boss.swing > 0 || boss.land > 0)) {
      const f = boss.wind > 0 ? 1 - boss.wind / boss.windTime : boss.swing > 0 ? 1 : boss.land / 0.6
      c.strokeStyle = '#e2eee5'
      for (let i = 0; i < 18; i++) {
        c.globalAlpha = 0.56 * f * (0.56 + 0.42 * Math.sin(t * 11 + i))
        const a = t * (2.57 + 0.64 * (i % 4)) + i * 2.41
        const radius = (3.2 + 0.62 * (i % 4)) * f
        c.beginPath()
        for (let j = 0; j <= 10; j++) {
          const angle = a - j * 0.069,
            r = radius - 0.086 * j
          const [x, y] = at(
            { x: boss.x + r * Math.cos(angle), z: boss.z + r * Math.sin(angle) },
            0.25 + 0.108 * j + 0.24 * Math.sin(t * 4 + i),
          )
          if (!j) c.moveTo(x, y)
          else c.lineTo(x, y)
        }
        c.stroke()
      }
    }
    c.globalAlpha = 1
  }
}
