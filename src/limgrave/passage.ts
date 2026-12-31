import { stages } from './frontier'
import { passageDuration, type Run } from './game'
import { clamp, random } from './routes'
import { stamp } from './paint'

// The four views use the same landscape atlas as the rooms. Framing is
// anchored on a landmark, including when the viewport is held vertically.
const views = [
  { col: 0, row: 0, x: 0.41, y: 0.30, dust: '#ffdb86', dx: 0.17, dy: 0.25 },
  { col: 1, row: 0, x: 0.67, y: 0.33, dust: '#cee7ed', dx: -0.64, dy: 1.73 },
  { col: 0, row: 1, x: 0.49, y: 0.53, dust: '#a1ffd4', dx: -0.03, dy: -0.21 },
  { col: 1, row: 1, x: 0.34, y: 0.36, dust: '#ffe794', dx: 0.12, dy: -0.47 },
]
export function passage(g: Run, touch: boolean) {
  const from = g.room.name
  const to = g.rooms[g.landing.entry].name
  return `<div class="descent" role="status"><canvas aria-hidden="true"></canvas>
    <div class="crossing">
      <small>1-${g.layer + 1}</small>
      <h2>${g.landing.zone}</h2>
      <div class="route-caption">${from}　◇　${to}</div>
      <div class="pilgrimage">${stages.map((_, i) => `<i class="${g.layer > i ? 'done' : g.layer === i ? 'next' : ''}"></i>`).join('')}</div>
    </div>
    <button data-do="skip">${touch ? '' : 'E　'}跳过　›</button>
    </div>`
}
function ease(n: number) {
  const t = clamp(n, 0, 1)
  return t * t * (3 - 2 * t)
}
const rng = random(7701)
const sparks = Array.from({ length: 120 }, () => [rng(), rng(), rng(), rng()])
export function film(g: Run) {
  const root = document.querySelector<HTMLElement>('.descent')
  if (!root) return
  if (g.skipPending) root.querySelector('button')!.textContent = '即将抵达…'
  const canvas = root.querySelector('canvas')!
  const { width, height } = root.getBoundingClientRect()
  const scale = 640 / Math.max(1, width, height)
  const w = Math.max(1, Math.round(width * scale))
  const h = Math.max(1, Math.round(height * scale))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const c = canvas.getContext('2d')!
  const a = clamp(g.passageAge / passageDuration, 0, 1)
  const view = views[g.layer - 1]
  const rain = g.layer === 2
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const t = motion ? ease(a) : 0.5
  root.style.opacity = String(ease(a / 0.09))
  root.style.setProperty('--words', String(ease((a - 0.14) / 0.17) * (1 - ease((a - 0.78) / 0.13))))
  root.style.setProperty('--advance', String(t))
  const pw = Math.ceil(Math.max(w, h * 1.5) * (1.03 + 0.08 * t))
  const ph = Math.round(pw / 1.5)
  const left = Math.round((w - pw) * (view.x + (rain ? -1 : 1) * (t - 0.5) * 0.065))
  const top = Math.round((h - ph) * view.y)
  const u = view.col / 2, v = view.row / 2
  stamp(c, ['horizons', u + 0.003, v + 0.003, u + 0.497, v + 0.497], left, top, pw, ph)
  const shade = c.createLinearGradient(0, 0, 0, h)
  shade.addColorStop(0, '#08091060')
  shade.addColorStop(0.28, '#10101a04')
  shade.addColorStop(0.71, '#090910b2')
  shade.addColorStop(1, '#060609fa')
  c.fillStyle = shade
  c.fillRect(0, 0, w, h)
  c.fillStyle = view.dust
  if (motion) for (const [x, y, k, f] of sparks) {
    const speed = a * (0.35 + k)
    const sway = Math.sin(f * 45 + a * 7) * 7
    const px = Math.round(((2 + x + view.dx * speed) % 1) * w + (rain ? 0 : sway))
    const py = Math.round(((2 + y + view.dy * speed) % 1) * h)
    c.globalAlpha = (0.2 + 0.6 * Math.abs(Math.cos(a * 5 + f * 53))) * (rain ? 0.38 : 1)
    if (rain) {
      for (let j = 0; j < 2 + 6 * k; j++) c.fillRect(px - j, py + 2 * j, 1, 2)
    } else {
      c.fillRect(px, py, k > 0.84 ? 2 : 1, k > 0.95 ? 2 : 1)
    }
  }
  c.globalAlpha = Math.max(1 - ease(a / 0.21), ease((a - 0.86) / 0.13))
  c.fillStyle = '#08080b'
  c.fillRect(0, 0, w, h)
  c.globalAlpha = 1
}
