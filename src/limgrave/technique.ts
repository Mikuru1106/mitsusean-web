import type { Relic } from './arsenal.ts'
import type { Run } from './game.ts'
import type { Motion } from './stance.ts'
import { currentAsh, type Ash } from './ashes.ts'

// Attack planes are shared by the hand IK, sampled hit sector and ribbon.
// A spear point advances on a line; raised edges fall, hooks cut back under
// the wrist, and a rising cut finishes above the opposite shoulder.
type Plane = 'cut' | 'jab' | 'chop' | 'rise' | 'hook' | 'level' | 'rake'
const stroke = (label: string, plane: Plane, side = 1, arc = 1, step = 1) => ({
  label,
  plane,
  side,
  arc,
  step,
})
type Stroke = ReturnType<typeof stroke>
type School = {
  sequence: [Stroke, Stroke, Stroke]
  heavy: Stroke
  art: Stroke
  tempo: number
  contact: number
  width: number
}
function school(
  sequence: School['sequence'],
  heavy: Stroke,
  art: Stroke,
  tempo: number,
  contact: number,
  width: number,
): School {
  return { sequence, heavy, art, tempo, contact, width }
}
export const schools: Record<Relic | 'blade', School> = {
  blade: school(
    [stroke('横斩', 'cut'), stroke('返斩', 'rise', -1), stroke('突刺', 'jab')],
    stroke('蓄力斩', 'chop'),
    stroke('居合', 'level'),
    1,
    1,
    0.88,
  ),
  spear: school(
    [
      stroke('探枪', 'jab', 1, 0.36, 0.88),
      stroke('平刺', 'jab', -1, 0.34, 1.06),
      stroke('踏步长刺', 'jab', 1, 0.67, 1.38),
    ],
    stroke('蓄力挑刺', 'jab', 1, 0.56, 1.24),
    stroke('突击', 'jab', 1),
    0.85,
    0.99,
    0.72,
  ),
  halberd: school(
    [
      stroke('扫戟', 'level', 1, 1.11, 0.78),
      stroke('递枪', 'jab', 1, 0.35, 1.3),
      stroke('落戟', 'chop', -1, 1.26),
    ],
    stroke('蓄力横扫', 'level', -1, 1.59),
    stroke('立誓', 'rise', -1),
    1.14,
    1.08,
    1.05,
  ),
  claymore: school(
    [
      stroke('斜劈', 'chop', 1, 0.82),
      stroke('回身斩', 'cut', -1, 1.16, 0.86),
      stroke('踏步横斩', 'level', 1, 2.12, 1.06),
    ],
    stroke('蓄力横扫', 'level', -1, 1.63, 1.12),
    stroke('上砍', 'rise', -1),
    1.25,
    1.28,
    1.23,
  ),
  reduvia: school(
    [
      stroke('反握割', 'hook', -1, 1.09, 1.18),
      stroke('挑刺', 'jab', 1, 0.51),
      stroke('割喉', 'cut', 1, 2.08, 1.17),
    ],
    stroke('蓄力掏刺', 'jab', 1, 0.81, 1.19),
    stroke('血刃', 'hook', -1),
    0.76,
    0.73,
    0.66,
  ),
  rapier: school(
    [
      stroke('直刺', 'jab', 1, 0.74, 1.12),
      stroke('追刺', 'jab', -1, 0.7, 1.18),
      stroke('贯穿', 'jab', 1, 1.42, 1.38),
    ],
    stroke('连环双刺', 'jab', 1, 0.83, 1.28),
    stroke('辉剑', 'jab'),
    0.71,
    0.81,
    0.61,
  ),
  fang: school(
    [
      stroke('掠斩', 'rise', -1, 1.07, 1.16),
      stroke('钩割', 'hook'),
      stroke('回旋斩', 'level', -1, 2.54, 1.33),
    ],
    stroke('蓄力斩落', 'chop', 1, 1.15, 1.15),
    stroke('猎犬', 'rise'),
    0.89,
    1.04,
    1.12,
  ),
  mercy: school(
    [
      stroke('点刺', 'jab', 1, 0.62, 1.23),
      stroke('反手剔', 'hook', -1, 1.14),
      stroke('穿心', 'jab', 1, 1, 1.18),
    ],
    stroke('蓄力穿心', 'jab', 1, 0.72, 1.46),
    stroke('碎步', 'level'),
    0.66,
    0.85,
    0.54,
  ),
  claws: school(
    [stroke('斜抓', 'rake', 1, 0.8), stroke('勾回', 'rake', -1, 1), stroke('裂爪', 'rake', 1, 1.65, 1.29)],
    stroke('蓄力裂爪', 'rake', -1, 1.29, 1.24),
    stroke('碎步', 'hook'),
    0.84,
    0.62,
    0.46,
  ),
  axe: school(
    [
      stroke('断头劈', 'chop', 1, 0.55),
      stroke('抡斧', 'level', -1, 1.28, 0.74),
      stroke('沉斧', 'chop', 1, 0.85, 1.22),
    ],
    stroke('蓄力崩山', 'chop', 1, 0.67, 1.28),
    stroke('撼地', 'chop'),
    1.53,
    1.34,
    1.46,
  ),
}
const backhand = stroke('反击', 'cut', -1)
const thrust = stroke('反击', 'jab')
const pursuit = stroke('追斩', 'cut', -1)
export function moveFor(key: Relic | undefined, act: Motion, combo: number, chase = false) {
  const type = schools[key ?? 'blade']
  if (chase) return pursuit
  if (act === 'draw') return type.art
  if (act === 'heavy') return type.heavy
  if (act === 'counter') return key === 'rapier' || key === 'mercy' || key === 'spear' ? thrust : backhand
  return type.sequence[(combo || 1) - 1] ?? type.sequence[0]
}
const ashStrokes: Record<Ash, Stroke> = {
  unsheathe: schools.blade.art,
  quickstep: stroke('碎步', 'hook', -1),
  stomp: stroke('风暴足', 'level'),
  stormBlade: stroke('风暴刃', 'cut', -1),
  bloody: stroke('鲜血斩击', 'rise', -1),
  sacred: stroke('神圣刀刃', 'rise'),
  roar: stroke('战吼', 'rise'),
  pierce: stroke('贯穿', 'jab'),
  gravity: stroke('重力', 'chop'),
  stormCaller: stroke('唤起风暴', 'level'),
  assault: stroke('风暴袭击', 'jab'),
  wild: stroke('盲击', 'cut'),
}
const vertical = stroke('居合纵斩', 'chop')
const rush = stroke('冲撞重击', 'chop')
const follow = stroke('横扫', 'level', -1)
const crash = stroke('收尾重劈', 'chop')
export function strokeOf(g: Run) {
  const d = g.duel
  if (g.weapon.kind === 'disc') return d.skill ? thrust : backhand
  if (g.weapon.relic === 'claws' && d.beat) {
    const first = moveFor('claws', d.action, g.combo)
    return { ...first, plane: 'rake' as const, side: -first.side }
  }
  if (d.roaring) return rush
  if (d.action === 'draw') {
    const k = currentAsh(g.weapon)
    if (k === 'unsheathe' && d.strongArt) return vertical
    if (k === 'wild' && d.strongArt) return crash
    if ((k === 'wild' || k === 'stormCaller') && d.link % 2) return follow
    if (k) return ashStrokes[k]
  }
  return moveFor(g.weapon.relic, d.action, g.combo, d.chase)
}
export const schoolOf = (g: Run) => schools[g.weapon.relic ?? 'blade']
export function bladePitch(plane: Plane, cut: number, side: number, up: boolean) {
  switch (plane) {
    case 'chop':
      return -(up ? 1.05 : 0.88) * (1 - cut) + 0.32 * cut
    case 'rise':
      return 0.27 - 0.97 * cut
    case 'level':
      return -0.095 + 0.148 * cut
    case 'hook':
      return 0.23 * Math.cos(cut * 5.42) - 0.11
    case 'rake':
      return side * (0.28 - 0.61 * cut)
    case 'jab':
      return -0.07
    case 'cut':
      return (up ? -0.981 : -0.49) * (1 - cut) + 0.167 * cut
  }
}
export function trailAngle(s: Stroke, heavy: boolean) {
  if (s.plane === 'rise') return -0.69
  if (s.plane === 'chop') return 1.19
  if (s.plane === 'rake') return -0.82 * s.side
  if (s.plane === 'level') return 0.09
  if (s.plane === 'hook') return -0.36
  return heavy ? 0.93 : 0.56
}
