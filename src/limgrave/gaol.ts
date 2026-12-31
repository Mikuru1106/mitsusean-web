import { awardCharm, charms, offerCharm } from './covenant.ts'
import type { Enemy } from './enemies.ts'
import type { Run } from './game.ts'
import type { Move } from './moves.ts'
import { dist } from './routes.ts'

// Trial opponents share the local troop's silhouette and weapon. The prison
// grants each of them a different opener, punish and low-life follow-up.
const prisoners = [
  { name: '蒙流短刀客', kind: 'slime', hp: 112, stance: 36, speed: 3.8, tell: '突刺后会回身割喉' },
  { name: '军旗守誓者', kind: 'knight', hp: 152, stance: 49, speed: 3.16, tell: '盾击之后留意地面震波' },
  { name: '风暴战鹰', kind: 'bat', hp: 163, stance: 46, speed: 3.37, tell: '俯冲时横滚，落地后再追击' },
  { name: '城墙追猎者', kind: 'mage', hp: 194, stance: 54, speed: 3.34, tell: '撤步后会追加一箭' },
  { name: '失乡剑士', kind: 'knight', hp: 276, stance: 78, speed: 3.62, tell: '旋斩后会踏步纵劈' },
] as const

export function prisoner(g: Run) {
  return prisoners[g.layer - 1]
}

export function gaolMove(g: Run, d: number, n: number): Move {
  switch (g.layer) {
    case 1:
      return d > 2.25 || n % 2 === 0 ? 'gaolDash' : 'snap'
    case 2:
      return d > 2.81 ? 'shieldRush' : n % 2 ? 'pike' : 'bash'
    case 3:
      return n % 2 === 0 || d > 4.15 ? 'gaolDive' : 'lunge'
    case 4:
      return d < 2.5 ? 'wand' : 'gaolShot'
    default:
      return d > 3.11 ? 'advance' : n % 2 ? 'great' : 'rip'
  }
}

export function gaolChain(g: Run, e: Enemy): Move | undefined {
  const close = dist(e, g.player) < 3.23
  const low = e.hp <= e.max / 2
  switch (e.attack) {
    case 'gaolDash':
    case 'snap':
      if (close) return 'rend'
      break
    case 'rend':
      if (low) return 'gaolReturn'
      break
    case 'shieldRush':
    case 'bash':
      return 'gaolQuake'
    case 'pike':
      if (low) return 'reverse'
      break
    case 'gaolDive':
    case 'lunge':
      if (low || close) return 'talons'
      break
    case 'talons':
      if (low && close) return 'gaolWing'
      break
    case 'wand':
    case 'gaolShot':
      return 'gaolVolley'
    case 'gaolVolley':
      if (low && !close) return 'shot'
      break
    case 'rip':
    case 'advance':
      return 'split'
    case 'great':
    case 'split':
      if (low && close) return 'reverse'
  }
}

export function gaolBounty(g: Run) {
  const gift = offerCharm(g, 'gaol')
  if (gift && awardCharm(g, gift)) {
    const equipped = g.path.charms.includes(gift)
    const detail = equipped ? '已装备　·　' + charms[gift][1] : '收入皮袋　·　在赐福装备'
    g.announce('item', charms[gift][0], detail, gift, 3.52)
  } else {
    const amount = 15 + 3 * g.layer
    g.coins += amount
    g.announce('item', '卢恩　＋' + amount, '监牢已解封　·　护符已集齐', 'rune', 3.1)
  }
  g.sound.fx('keyItem')
  g.burst(g.room.focus, 0xc8bffc, 42, 0.108, 3.23)
}
