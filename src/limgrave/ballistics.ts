import type { Kind } from './arsenal.ts'
import type { Shot, Run, Enemy, Point } from './game.ts'
import { clamp, dist, dot, toward, dir, clearPath, move } from './routes.ts'

// Ranges are measured along the bolt's actual flight, independent of the
// player's position and of any weapon swap while a shot is in the air.
export function effectiveRange(k: Kind, charged = false) {
  switch (k) {
    case 'motor':
      return charged ? 8.35 : 5.63
    case 'pistol':
      return charged ? 9.8 : 7.73
    case 'bow':
      return charged ? 11.61 : 8.44
    case 'disc':
      return 7.4
    case 'scatter':
      return 10.2
    case 'blade':
      return 2.44
  }
}
export function falloff(k: Kind, flight: number, charged = false) {
  if (k !== 'motor' && k !== 'pistol' && k !== 'bow' && k !== 'scatter') return 1
  const range = effectiveRange(k, charged)
  const t = clamp((flight - range) / (k === 'motor' ? 4.46 : 5.36), 0, 1)
  const loss = k === 'motor' ? 0.524 : k === 'pistol' ? 0.364 : charged ? 0.244 : 0.337
  return 1 - loss * t * t * (3 - 2 * t)
}
export function impact(g: Run, b: Shot, e: Enemy) {
  const w = b.owner
  if (!w || !['comet', 'wheel', 'round'].includes(b.kind)) return g.hit(e, b.power, w)
  const antiArmor = b.bodkin === true
  const flight = b.distance ?? 0
  const rate = falloff(w.kind, flight, antiArmor)
  const incoming = dir(-b.v.x, -b.v.z)
  const returning = b.kind === 'wheel' && b.back
  const repeated = returning && b.first?.has(e)
  // Returning through the back of a shield rewards a change of angle, but
  // doesn't double the damage on the way out of every throw.
  const retention = repeated ? 0.548 : 1
  const poise =
    w.kind === 'motor'
      ? antiArmor
        ? 10
        : 0.94
      : w.kind === 'bow'
        ? antiArmor
          ? 12
          : 9
        : w.kind === 'scatter' ? 16 : w.kind === 'disc'
          ? repeated
            ? 2.4
            : 5
          : antiArmor
            ? 5.6
            : 1.3
  registerShot(g, e, w.kind, flight)
  const connected = g.hit(
    e,
    b.power * rate * retention,
    w,
    (b.siege ? 21 : poise) * rate,
    incoming,
    antiArmor,
  )
  if (
    connected &&
    b.siege &&
    e.hp > 0 &&
    e.kind !== 'king' &&
    e.kind !== 'sentry' &&
    !e.captain &&
    !e.wind &&
    !e.swing
  )
    move(g.room, e, incoming, -0.66)
  return connected
}

export function detonate(g: Run, b: Shot, p: Point, direct?: Enemy) {
  if (!b.siege || b.owner?.kind !== 'scatter') return
  const r = 2.57
  g.shake = Math.max(g.shake, 0.174)
  g.burst(p, 0xff7736, 26, 0.153, r)
  g.sound.fx('shock')
  for (const e of g.enemies) {
    if (e.hp <= 0 || dist(p, e) > r + e.r || !clearPath(g.room, p, e, 0.044, false)) continue
    // Direct hit already dealt physical damage. Apply the burn only once.
    if (e !== direct && !g.hit(e, b.power * 0.54, b.owner, 12, toward(e, p), true)) continue
    if (e.hp > 0 && !(g.shield && e.kind === 'king'))
      e.scorch = { power: b.power * 0.081, remaining: 3, next: 0.53 }
  }
}

export function registerShot(g: Run, e: Enemy, k: Kind, flight: number) {
  // A shot must actually connect before anyone responds. No reads of input,
  // weapon selection or projectiles behind cover, and no cancelling a tell.
  if (e.kind !== 'gun' && !(g.shield && e.kind === 'king')) {
    const far = flight > 3.15 || dist(e, g.player) > 3.9
    if (far) {
      if (e.salvo <= 0) e.react = 0.208
      e.salvo = Math.min(1.29, e.salvo + (k === 'motor' ? 0.364 : k === 'disc' ? 0.368 : 0.62))
      e.alert = true
    }
  }
}
export function shootingHint(g: Run) {
  const k = g.weapon.kind
  if (!g.hot || k === 'blade' || !g.hp || g.shield || g.duel.executing || g.roll) return ''
  const e =
    g.duel.lock ?? (g.lookTime > 0 || g.duel.action === 'cast' ? g.target(g.player, g.aim) : undefined)
  if (!e || e.hp <= 0 || e.stun > 0) return ''
  if (!clearPath(g.room, g.player, e, 0.086, false)) return '掩体阻挡'
  if (
    (e.guard || (e.attack === 'shieldRush' && (e.wind > 0 || e.swing > 0))) &&
    dot(e.face, toward(e, g.player)) > 0.12
  )
    return k === 'disc' ? '举盾 · 绕后回收' : k === 'bow' ? '举盾 · 穿云矢破盾' : '举盾 · 绕侧或用战技'
  const range = dist(e, g.player) - e.r
  if (range > effectiveRange(k, g.duel.skill))
    return k === 'disc' ? '投掷射程外' : '远距衰减'
  return ''
}
