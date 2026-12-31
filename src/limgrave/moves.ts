import { clamp, turn, dist, dot, toward, clearPath } from './routes.ts'
import type { Run } from './game.ts'
import { canStartParry, parryCost } from './stance.ts'
import type { Enemy } from './enemies.ts'
import type { Point } from './routes.ts'

// Each strike has an anticipation time, an active portion, then a real
// recovery. arc is a half-angle. step is root motion, not extra weapon reach.
type Form =
  | 'sweep'
  | 'overhead'
  | 'stab'
  | 'leap'
  | 'rush'
  | 'quake'
  | 'flame'
  | 'bolt'
  | 'spin'
  | 'bite'
  | 'rain'
type Guard = 'normal' | 'brace' | 'evade'
const swing = (
  label: string,
  form: Form,
  wind: number,
  active: number,
  rest: number,
  reach: number,
  arc: number,
  step: number,
  hits = 1,
  cost = 24,
  guard: Guard = 'normal',
  lock = 0.235,
  side = 1,
) => ({ label, form, wind, active, rest, reach, arc, step, hits, cost, guard, lock, side })
export const moves = {
  // Sealed trials. Every damaging arc, landing and projectile uses the
  // same geometry for the tell, the action and the hit test.
  gaolDash: swing('逐影突刺', 'rush', 0.79, 0.46, 1.11, 1.1, 0.62, 4.65, 1, 29),
  gaolReturn: swing('折返割喉', 'sweep', 0.63, 0.26, 1.48, 2.24, 1.87, 0.88, 2, 33),
  gaolQuake: swing('盾震', 'quake', 1.04, 0.28, 1.51, 3.84, Math.PI, 0, 2, 49, 'evade'),
  gaolDive: swing('风暴俯冲', 'leap', 1.21, 0.26, 1.29, 1.85, Math.PI, 7.95, 2, 38, 'evade', 0.45),
  gaolWing: swing('振翼横扫', 'spin', 0.78, 0.45, 1.42, 2.45, Math.PI, 0.16, 2, 40, 'brace'),
  gaolShot: swing('退步穿刺箭', 'bolt', 1.03, 0.21, 1.26, 15.5, 0, -1.38, 2, 41, 'brace', 0.29),
  gaolVolley: swing('追射', 'bolt', 0.59, 0.18, 1.83, 14.8, 0, 0, 1, 24, 'normal', 0.21),
  // Soldiers and beasts
  talons: swing('双爪剪击', 'sweep', 0.52, 0.22, 1.26, 1.97, 1.65, 0.51, 1, 28, 'normal', 0.19, -1),
  rend: swing('反手割喉', 'bite', 0.51, 0.23, 1.24, 1.59, 0.78, 0.58, 1, 26, 'normal', 0.2),
  shieldRush: swing('架盾突进', 'rush', 0.79, 0.43, 1.18, 0.93, 0.6, 3.86, 1, 51, 'brace', 0.28),
  rip: swing('失乡旋斩', 'spin', 0.88, 0.48, 1.26, 2.66, Math.PI, 0.51, 2, 40, 'brace', 0.26, -1),
  cut: swing('短剑横挥', 'sweep', 0.68, 0.22, 0.94, 1.92, 1.28, 0.64),
  reverse: swing('回身反劈', 'sweep', 0.47, 0.21, 1.13, 2.04, 1.25, 0.3, 1, 24, 'normal', 0.21, -1),
  pike: swing('踏步刺', 'stab', 0.86, 0.21, 1.15, 2.34, 0.46, 1.53, 1, 32),
  bash: swing('盾击', 'stab', 0.55, 0.175, 0.89, 1.53, 0.89, 0.46, 1, 48, 'brace', 0.19),
  great: swing('失乡重斩', 'overhead', 1.09, 0.232, 1.32, 2.51, 0.76, 0.83, 2, 42),
  lunge: swing('掠袭', 'rush', 0.72, 0.49, 1.39, 0.77, 0.61, 5.75, 1, 24),
  snap: swing('匕首突刺', 'rush', 0.59, 0.32, 1.15, 0.76, 0.68, 2.46),
  shot: swing('蓄力弩箭', 'bolt', 1.14, 0.18, 2.35, 13.6, 0, 0, 1, 22, 'normal', 0.32),
  line: swing('重弩', 'bolt', 1.38, 0.21, 2.56, 21, 0, 0, 2, 39, 'brace', 0.45),
  wand: swing('弩托横击', 'sweep', 0.705, 0.19, 1.12, 1.84, 1.35, 0.22),
  ride: swing('战马冲锋', 'rush', 0.96, 0.71, 1.16, 1.26, 0.84, 8.12, 2, 40, 'brace', 0.36),
  rearKick: swing('战马后踢', 'stab', 0.725, 0.271, 1.37, 2.53, 0.82, 0, 2, 49, 'brace', 0.43),
  lance: swing('黄金戟横扫', 'sweep', 0.98, 0.38, 1.22, 3.55, 1.87, 1.16, 2, 36),
  flank: swing('侧撞 · 马身', 'rush', 0.68, 0.363, 1.17, 1.37, 1.21, 2.79, 2, 47, 'brace', 0.26, -1),
  greatshield: swing('金盾踏落', 'leap', 1.29, 0.29, 1.58, 3.33, Math.PI, 6.36, 3, 61, 'evade', 0.47),
  split: swing('双手纵斩', 'overhead', 1.026, 0.257, 1.43, 2.88, 0.91, 1.23, 2, 45, 'normal', 0.29),
  advance: swing('突进上挑', 'stab', 0.917, 0.337, 1.21, 2.33, 0.62, 3.04, 2, 39, 'normal', 0.267),
  rootDive: swing('蛇行扑咬', 'rush', 0.938, 0.61, 1.19, 1.62, 0.86, 6.78, 2, 45, 'evade', 0.39),
  bloom: swing('黄金爆裂', 'quake', 1.59, 0.31, 1.74, 5.16, Math.PI, 0, 3, 61, 'evade', 0.57),
  rootWhip: swing('尾根回扫', 'sweep', 0.68, 0.435, 1.478, 3.91, 2.44, 0.33, 2, 48, 'brace', 0.295, -1),
  hoof: swing('铁骑践踏', 'quake', 1.13, 0.27, 1.49, 4.56, 3.15, 0.12, 2, 46, 'evade'),
  burrow: swing('树灵破土', 'leap', 1.46, 0.235, 1.45, 2.52, 3.15, 9.7, 2, 50, 'evade', 0.47),
  roots: swing('盘根扫击', 'sweep', 0.96, 0.53, 1.18, 3.44, 2.61, 0.92, 2, 42, 'brace'),
  // Margit: parry grounded staff blows, block or dodge the conjured weapons.
  flurry: swing('短剑返划', 'sweep', 0.365, 0.155, 0.84, 2.48, 1.34, 0.45, 1, 23, 'brace', 0.163, -1),
  caneFall: swing('杖击飞扑', 'leap', 1.19, 0.226, 1.21, 2.37, Math.PI, 9.8, 2, 48, 'evade', 0.415),
  staff: swing('悬杖迟击', 'overhead', 1.07, 0.216, 1.05, 3.15, 0.96, 1.15, 2, 38, 'normal', 0.235),
  cross: swing('杖尾回撩', 'sweep', 0.548, 0.227, 0.94, 3.11, 1.54, 0.54, 1, 25, 'normal', 0.25, -1),
  dash: swing('踏地突刺', 'stab', 0.98, 0.35, 0.97, 2.99, 0.51, 4.06, 2, 37, 'normal', 0.305),
  dagger: swing('黄金短剑', 'sweep', 0.39, 0.162, 0.9, 2.27, 1.1, 0.37, 1, 21, 'brace', 0.155),
  knife: swing('撤步掷刃', 'bolt', 0.644, 0.145, 0.78, 13, 0, -1.28, 1, 24, 'normal', 0.22),
  castBack: swing('追身光刃', 'bolt', 0.52, 0.159, 1.063, 14.2, 0, 0.58, 1, 25, 'normal', 0.204, -1),
  tail: swing('尾扫', 'sweep', 0.642, 0.264, 1.05, 2.71, 1.61, 0.33, 1, 28, 'brace', 0.29, -1),
  cleave: swing('圣剑横斩', 'sweep', 0.762, 0.283, 0.86, 3.65, 1.69, 1.07, 2, 36, 'brace'),
  holy: swing('圣剑返切', 'sweep', 0.492, 0.221, 1.21, 3.5, 1.44, 0.7, 1, 31, 'brace', 0.21, -1),
  goldenThrust: swing('圣剑贯刺', 'stab', 0.81, 0.302, 1.32, 3.28, 0.46, 2.82, 2, 39, 'brace', 0.32),
  fall: swing('黄金战锤', 'leap', 1.373, 0.24, 1.59, 2.86, 3.15, 11.8, 3, 62, 'evade', 0.52),
  hammer: swing('战锤横扫', 'sweep', 1.15, 0.35, 1.4, 3.95, 1.94, 1.07, 2, 54, 'brace', 0.292),
  // Godrick
  drag: swing('磨斧疾行', 'rush', 0.987, 0.702, 0.62, 1.32, 0.86, 5.95, 2, 41, 'brace', 0.306),
  rising: swing('撩斧掀地', 'sweep', 0.496, 0.289, 1.35, 3.87, 1.65, 0.63, 2, 46, 'brace', 0.211, -1),
  axe: swing('拖斧追劈', 'overhead', 1.24, 0.255, 1.3, 3.81, 0.86, 1.41, 2, 45, 'brace', 0.276),
  reap: swing('大斧横扫', 'sweep', 0.893, 0.382, 1.09, 4.05, 1.88, 0.91, 2, 40, 'brace', 0.31),
  hook: swing('反手钩斩', 'sweep', 0.573, 0.291, 1.2, 3.89, 1.65, 0.72, 1, 36, 'brace', 0.225, -1),
  last: swing('断头重劈', 'overhead', 1.16, 0.227, 1.65, 4.14, 0.965, 1.51, 3, 62, 'brace', 0.268),
  gale: swing('风暴回旋', 'spin', 0.99, 0.68, 0.99, 3.8, 3.15, 0.86, 2, 41, 'brace', 0.395),
  storm: swing('风暴飞刃', 'bolt', 0.902, 0.221, 1.18, 14.85, 0, 0, 1, 32, 'brace', 0.36),
  backwind: swing('回旋风刃', 'bolt', 0.727, 0.237, 1.526, 15.4, 0, 0, 2, 42, 'brace', 0.295, -1),
  rush: swing('旋身追击', 'rush', 0.76, 0.581, 0.56, 1.43, 0.83, 6.4, 1, 34, 'brace', 0.25),
  vault: swing('巨斧跳劈', 'leap', 1.271, 0.216, 1.59, 2.815, 3.15, 12.6, 3, 60, 'evade', 0.43),
  pulse: swing('撼地 · 一', 'quake', 1.215, 0.247, 0.77, 4.24, 3.15, 0, 2, 46, 'evade'),
  quake: swing('撼地 · 二', 'quake', 0.873, 0.25, 1.49, 6.28, 3.15, 0, 2, 55, 'evade'),
  ruin: swing('撼地 · 三', 'quake', 1.071, 0.29, 1.88, 8.25, 3.15, 0, 3, 62, 'evade'),
  sweep: swing('龙焰横扫', 'flame', 0.91, 0.273, 3.69, 18, 0, 0, 2, 45, 'evade'),
  bite: swing('龙首擒咬', 'bite', 1.13, 0.386, 1.76, 2.54, 0.612, 2.29, 3, 75, 'evade', 0.362),
  rain: swing('焚空落火', 'rain', 1.19, 0.71, 1.93, 1.23, Math.PI, 0, 2, 60, 'evade', 0.52),
  sear: swing('龙焰追袭', 'flame', 0.868, 0.22, 2.58, 12, 0, 0, 2, 44, 'evade'),
} as const
export type Move = keyof typeof moves
export function activePhase(e: Enemy) {
  return e.swing > 0 ? clamp(1 - e.swing / moves[e.attack].active, 0, 1) : e.land > 0 ? 1 : 0
}
export function anticipation(e: Enemy) {
  if (e.wind <= 0) return 0
  const pause = e.read?.delay || 0
  const base = e.windTime - pause
  const elapsed = e.windTime - e.wind
  const held = clamp(elapsed - base * 0.625, 0, pause)
  return clamp((elapsed - held) / base, 0, 1)
}
export function striking(e: Enemy) {
  const s = moves[e.attack],
    t = activePhase(e)
  if (s.form === 'overhead' || s.form === 'leap' || s.form === 'quake') return t >= 0.31 && t <= 0.64
  if (s.form === 'bite' || s.form === 'stab') return t >= 0.29 && t <= 0.855
  return t >= 0.07 && t <= 0.93
}
export function weaponEdge(e: Enemy, f = activePhase(e)): Point {
  const s = moves[e.attack]
  return turn(e.aim, s.form === 'sweep' || s.form === 'spin' ? s.side * (1 - 2 * f) * s.arc : 0)
}
export const stormAttack = (k: Move) => k === 'storm' || k === 'backwind'
export const projectileRadius = (e: Enemy) =>
  e.kind === 'gun' ? 0.205 : stormAttack(e.attack) ? 0.414 : 0.139
// The last stride consumes only the remainder of the original lane.
export function strideDistance(t: number) {
  return t + 0.32 * t * (1 - t)
}
export function movingWeapon(e: Enemy) {
  const s = moves[e.attack],
    f = activePhase(e)
  if (e.attack === 'ride' && e.swing > 0) return (s.step * (1.32 - 0.64 * f)) / s.active
  return e.swing > 0 ? (s.step * (s.form === 'rush' ? 1 : Math.sin(Math.PI * f) * 1.571)) / s.active : 0
}
export function leapPhase(e: Enemy) {
  return moves[e.attack].form === 'leap' && e.wind > 0 ? clamp((anticipation(e) - 0.275) / 0.725, 0, 1) : 0
}
// Shaft and point stay in a narrow lane after lock. Shield bashes and
// kicks retain their broad contact area at the same animation timings.
export function thrustWidth(e: Enemy, radius: number) {
  if (e.attack === 'pike') return radius + 0.22
  if (e.attack === 'advance' || e.attack === 'dash' || e.attack === 'goldenThrust') return radius + 0.34
  return Infinity
}
export function inThrustLane(e: Enemy, p: Point & { r: number }) {
  return Math.abs((p.x - e.x) * e.aim.z - (p.z - e.z) * e.aim.x) <= thrustWidth(e, p.r)
}
/** Visual cue only. Simulate the next short segment of a gold telegraph.
 * A side swipe reaches a target later than a stab; use its angular edge.
 * Never turn or trigger the player's guard here. */
export function parryCue(g: Run) {
  if (!g.hot || !canStartParry(g) || g.safe > 0.3 || g.stamina < parryCost)
    return false
  const p = g.player
  for (const e of g.enemies) {
    if (e.hp <= 0 || e.stun || e.contact || e.wind > 0.315 || !(e.wind > 0 || e.swing > 0)) continue
    const s = moves[e.attack]
    if ((e.kind === 'king' && !g.miniboss) || s.guard !== 'normal' || s.form === 'bolt') continue
    const v = toward(e, p),
      d = dist(e, p)
    if (d > s.reach + Math.max(0, s.step) + p.r || dot(v, e.aim) < Math.cos(s.arc + 0.1)) continue
    if (!inThrustLane(e, p) || !clearPath(g.room, e, p, 0.035, false)) continue
    const elapsed = e.swing > 0 ? activePhase(e) : 0
    for (let i = 0; i <= 24; i++) {
      const f = elapsed + i / 24
      if (f > 0.94 || e.wind + (f - elapsed) * s.active > 0.302) break
      const step = (t: number) => (s.form === 'rush' ? t : (1 - Math.cos(t * Math.PI)) * 0.5)
      const distance = d - (step(f) - step(elapsed)) * s.step
      if (distance > s.reach + p.r * 0.8) continue
      if (f < (s.form === 'overhead' ? 0.31 : s.form === 'bite' || s.form === 'stab' ? 0.29 : 0.07)) continue
      if (
        s.form === 'sweep' &&
        dot(v, weaponEdge(e, f)) < Math.cos(0.5 + Math.min(0.62, 0.66 / (distance + 0.2)))
      )
        continue
      return true
    }
  }
  return false
}
