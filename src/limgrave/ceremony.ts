import type { Run, Point } from './game'
import type { Ribbon } from './covenant'
import { bossTitle } from './frontier'
import type { Renderer } from './render'
import { emblem } from './grace-page'

const clamp = (v: number) => Math.max(0, Math.min(1, v))
const ease = (v: number) => {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}
const fract = (v: number) => v - Math.floor(v)
const hash = (i: number) => fract(Math.sin(i * 173.82 + 21.7) * 388.43)
const isGrand = (a: Ribbon) => ['boss', 'grace', 'rune'].includes(a.kind)
function card(mark: string, heading: string, name: string, detail: string) {
  return `<div class="relic-card">${mark ? '<div class="cer-icon">' + emblem(mark) + '</div>' : ''}<div><small>${heading}</small><b>${name}</b>${detail ? '<em>' + detail + '</em>' : ''}</div></div>`
}
function html(g: Run, a: Ribbon) {
  if (a.kind === 'item' || a.kind === 'ally')
    return card(a.mark || 'sword', a.kind === 'ally' ? '金色召唤记号' : '获得重要道具', a.title, a.detail)
  if (a.kind === 'area')
    return `<div class="land-name"><b>${a.title}</b><i></i><small>${a.detail}</small></div>`
  const boss = a.kind === 'boss'
  const label = boss ? bossTitle(g) : ''
  const glyph = a.kind === 'rune' ? `<div class="restored-sigil">${emblem('rune')}</div>` : ''
  const reward = boss
    ? card(a.mark, '战利品', a.detail, a.tier === 2 ? '接肢的追忆　·　卢恩弯弧 × 1' : '卢恩弯弧　× 1')
    : `<div class="blessing">${a.detail}</div>`
  return `${label ? '<div class="lord-name">' + label + '</div>' : ''}${glyph}<div class="epitaph"><strong>${a.title}</strong></div>${reward}${boss ? '<button type="button" data-do="confirm-victory" class="victory-ok" disabled><kbd>E</kbd>确 定</button>' : ''}`
}

// All motion samples the Run clock, including particles. Pausing or losing
// focus freezes the card at the same frame as the actor and the next input.
export class Ceremony {
  host: HTMLElement
  stage = document.createElement('div')
  banner = document.createElement('div')
  shade = document.createElement('div')
  hour = document.createElement('div')
  dust = document.createElement('canvas')
  current?: Ribbon
  constructor(host: HTMLElement) {
    this.host = host
    this.hour.className = 'sky-hour'
    this.stage.className = 'ceremony'
    this.banner.className = 'ribbon'
    this.banner.setAttribute('role', 'status')
    this.banner.setAttribute('aria-live', 'polite')
    this.shade.className = 'veiling'
    this.stage.hidden = true
    this.stage.append(this.shade, this.dust, this.banner)
    host.append(this.hour, this.stage)
  }
  updateHour(g: Run) {
    const tone = g.floor && g.room.terrain === 'meadow' ? g.path.hour + 1 : 0
    if (this.hour.dataset.tone !== String(tone)) this.hour.dataset.tone = String(tone)
  }
  show(g: Run, view: Renderer) {
    this.updateHour(g)
    const a = g.ribbon,
      act = g.rite,
      major = !!a && isGrand(a)
    this.host.classList.toggle('aftermath', g.inVictory)
    this.host.classList.toggle('invoking', !!act || g.phase === 'rest' || g.inVictory)
    this.host.classList.toggle('area-title', a?.kind === 'area')
    this.stage.hidden = (!a && !act) || g.hp <= 0
    if (this.stage.hidden) {
      this.banner.hidden = true
      this.current = undefined
      return
    }
    if (this.current !== a) {
      this.current = a
      this.banner.hidden = !a
      this.banner.innerHTML = a ? html(g, a) : ''
      this.banner.className = 'ribbon event-' + (a?.kind || '') + ' tier-' + (a?.tier ?? 0)
      // Decide once, before fade-in. The victory zoom must never move an
      // enabled confirm button out from under a finger.
      if (a?.kind === 'boss' && view.project(g.player,1.62).z > .60)
        this.banner.classList.add('loot-above')
    }
    const cs = this.stage.style
    const q = act ? act.age / act.span : 0,
      mode = act?.kind
    const fog = mode === 'fog'
    const transit = fog || mode === 'warp' || mode === 'return'
    const veil = transit
      ? ease((q - 0.14) / 0.29) * (1 - ease((q - 0.51) / 0.44))
      : mode === 'rise'
        ? 1 - ease(q / 0.97)
        : mode === 'sit'
          ? 0.58 * Math.sin(Math.PI * q) ** 4
          : 0
    this.shade.className = 'veiling' + (fog ? ' fog' : '')
    this.shade.style.opacity = String(veil)
    if (a) {
      const t = a.age,
        left = a.span - t
      const delay = a.kind === 'boss' ? 0.43 : 0
      const lead = ease((t - delay) / (major ? 0.275 : 0.32)),
        out = ease(left / (major ? 0.69 : 0.4))
      const f = clamp((t - delay) / (a.span - delay))
      cs.setProperty('--banner-in', String(lead * out))
      cs.setProperty('--burn', String(1 + 1.54 * (1 - ease((t - delay) / 0.58))))
      cs.setProperty('--spacing', 0.007 + 0.046 * ease(f * 3) + 0.041 * f + 'em')
      cs.setProperty('--travel', String((1 - lead) * 0.69) + 'em')
      if (a.kind === 'rune') {
        // The five strokes kindle from the outside inward.
        cs.setProperty('--trace', String(clamp(t / 1.38)))
      }
      const win = a.kind === 'boss'
      cs.setProperty(
        '--reveal',
        String(ease((t - delay - (win ? 0.92 : 0.24)) / 0.37) * (win ? 1 : ease(left / 0.42))),
      )
      if (win) {
        const btn = this.banner.querySelector<HTMLButtonElement>('.victory-ok')!
        btn.disabled = t < 1.72
        cs.setProperty('--ack', String(ease((t - 1.71) / 0.36)))
        cs.setProperty('--receipt', String(ease((t - a.span + 0.21) / 0.81)))
      }
      cs.setProperty('--rule', String(ease(t / 0.82)))
      cs.setProperty('--quiet', String(ease(t / 0.43) * ease(left / 0.68)))
      if (a.kind === 'boss')
        cs.setProperty('--rays', String(0.45 * (1 - ease(Math.max(0, t - 0.45) / 0.65)) * lead))
    }
    const cv = this.dust
    const w = Math.ceil(this.host.clientWidth / 2),
      h = Math.ceil(this.host.clientHeight / 2)
    if (w !== cv.width || h !== cv.height) {
      cv.width = w
      cv.height = h
    }
    const ctx = cv.getContext('2d')!
    ctx.clearRect(0, 0, w, h)
    if (w < 1 || h < 1) return
    const dot = (x: number, y: number, size: number, alpha: number, light = false) => {
      if (alpha <= 0.016) return
      x = Math.round(x)
      y = Math.round(y)
      size = Math.max(1, Math.round(size))
      ctx.fillStyle = light ? '#fff5bd' : '#ffd778'
      ctx.globalAlpha = clamp(alpha)
      ctx.fillRect(x, y, size, size)
      ctx.globalAlpha *= 0.18
      ctx.fillRect(x - 1, y - 1, size + 2, size + 2)
      if (size > 1 && alpha > 0.71) {
        ctx.fillRect(x - size * 2, y, size * 5, 1)
        ctx.fillRect(x, y - size * 2, 1, size * 5)
      }
    }
    const at = (p: Point, high = 0) => {
      const v = view.project(p, high)
      return { x: v.x * w, y: v.z * h }
    }
    if (a && a.kind === 'boss' && a.age < a.span) {
      const t = a.age,
        start = at(a.origin ?? g.room.focus, 0.94)
      const count = 108 + a.tier * 42
      for (let i = 0; i < count; i++) {
        const v = hash(i),
          u = hash(i + 148)
        const f = (t - u * (a.span - 1.51)) / (1.16 + hash(i + 981) * 0.86)
        if (f > 0 && f < 1)
          dot(
            w * (0.5 + (v - 0.5) * (0.83 + 0.25 * f)),
            h * (0.525 + hash(i + 602) * 0.086 - f * (0.23 + 0.19 * u)),
            (w / 600) * (0.64 + u * 0.83),
            Math.sin(f * Math.PI) * ease((a.span - t) / 0.48),
            i % 4 === 0,
          )
      }
      // Trail from the body of the last foe into the victory lettering.
      for (let i = 0; i < 99; i++) {
        const f = clamp((t - 0.26 * hash(i)) / 0.99),
          ang = hash(i + 851) * Math.PI * 2
        const size = (0.12 + 0.24 * hash(i + 11)) * Math.sqrt(f)
        dot(
          start.x + w * size * Math.cos(ang),
          start.y + h * (size * Math.sin(ang) - f * 0.251),
          1 + hash(i + 8),
          Math.sin(Math.PI * f),
          i % 5 === 2,
        )
      }
    } else if (a?.kind === 'recover' && a.origin) {
      const src = at(a.origin, 0.43),
        p = at(g.player, 1.1)
      for (let i = 0; i < 46; i++) {
        const f = clamp((a.age - hash(i) * 0.45) / 0.77),
          u = Math.sin(Math.PI * f)
        dot(
          (1 - f) * src.x + f * p.x + (hash(i + 6) - 0.5) * h * 0.33 * u,
          (1 - f) * src.y + f * p.y - h * 0.29 * u * (hash(i + 96) + 0.38),
          1.23 + u * 0.51,
          u,
          true,
        )
      }
    } else if (a && (a.kind === 'grace' || a.kind === 'rune' || a.kind === 'ally')) {
      const p = at(a.origin ?? g.player, 0.38),
        t = a.age
      const k = a.kind === 'rune' ? 1.6 : 1
      const scale = Math.min(w, h * 1.89)
      for (let i = 0; i < 143 * k; i++) {
        const f = (t - hash(i) * 1.11) / (1.36 + hash(i + 339) * 1.15)
        if (f <= 0 || f >= 1) continue
        const ang = i * 3.13 + f * (3.27 + hash(i + 20) * 3.54)
        const radial = scale * (0.026 + 0.18 * f) * k * (0.23 + 0.79 * hash(i + 154))
        const x = p.x + radial * Math.cos(ang),
          y = p.y + 0.41 * radial * Math.sin(ang) - h * f * 0.49
        dot(
          x,
          y,
          scale * 0.0025,
          (0.4 + hash(i + 21) * 0.6) * Math.sin(Math.PI * f) * ease((a.span - t) / 0.42),
          i % 4 === 1,
        )
      }
      ctx.strokeStyle = '#ffdc82'
      for (let i = 0; i < 4; i++) {
        const f = clamp((t - 0.152 * i) / 1.32)
        if (!f || f === 1) continue
        const r = (0.015 + 0.273 * Math.sqrt(f)) * scale
        ctx.beginPath()
        ctx.ellipse(p.x, p.y - r * 0.39, r, r * 0.364, -0.23, 1.16 + t + i, 5.2 + t + i)
        ctx.globalAlpha = 0.63 * Math.sin(f * Math.PI)
        ctx.stroke()
      }
    }
    if (transit || mode === 'rise') {
      const p = at(g.player, 0.15)
      for (let i = 0; i < 104; i++) {
        const f = clamp((q - 0.19 * hash(i)) / 0.79)
        dot(
          p.x + h * (hash(i + 413) - 0.5) * (0.4 + Math.sin(Math.PI * f) * 1.53),
          p.y - h * (f - 0.28) * 1.08,
          1 + hash(i + 52),
          Math.sin(Math.PI * f) * 0.86,
          true,
        )
      }
    }
    ctx.globalAlpha = 1
  }
}
