import type { Run } from './game.ts'
import { dist, place, type Point, type Room } from './routes.ts'

export type Resident = Point & {
  id: number
  name: string
  role: 'smith' | 'shop' | 'talk' | 'ally'
  height: number
}
function fixedPeople(room: number): Resident[] {
  switch (room) {
    case place.home:
      return [
        { id: 1, x: -6.04, z: -2.33, name: '铁匠修古', role: 'smith', height: 2.64 },
        { id: 0, x: 5.42, z: -3.04, name: '罗德莉卡', role: 'talk', height: 2.2 },
      ]
    case place.shack:
      return [{ id: 0, x: 2.45, z: -1.9, name: '罗德莉卡', role: 'talk', height: 2.2 }]
    case place.elleh:
      return [{ id: 2, x: 1.13, z: -0.76, name: '梅琳娜', role: 'talk', height: 2.22 }]
    case place.chapel:
      return [{ id: 3, x: 0, z: -1.12, name: '魔法师罗杰尔', role: 'talk', height: 2.21 }]
    case place.rescue:
      return [{ id: 4, x: 0, z: -1.12, name: '战士涅斐丽', role: 'ally', height: 2.19 }]
    case place.study:
      return [{ id: 10, x: 0, z: -1.12, name: '圆桌手记', role: 'talk', height: 1.48 }]
    default:
      return []
  }
}
const residents = Array.from({ length: Object.keys(place).length }, (_, i) => fixedPeople(i))
export const tradingRange = 2.55
export const merchantHeight = 2.39
const traders: Resident[] = [{ id: 9, x: 0, z: -1.12, name: '流浪商人', role: 'shop', height: merchantHeight }]
const empty: Resident[] = []
export function people(room: Room) {
  return room.special === 'merchant' ? traders : residents[room.id] ?? empty
}
export function near(g: Run) {
  return people(g.room).find((p) => dist(p, g.player) < (p.role === 'shop' ? tradingRange : 2.19))
}
export function conversation(g: Run) {
  const who = near(g)
  if (g.floor === place.study)
    return {
      name: '圆桌手记',
      line: g.profile.wins
        ? '卷末新添了你的名字。你从龙焰中取回大卢恩，厅里的火光又亮了些。'
        : `城门${g.rooms[place.cliff].col < 0 ? '西' : '东'}侧的断崖上搭着木梯。若不想正面承受弩炮，就沿战鹰的栖处上城。`,
      note: g.profile.wins
        ? `击败葛瑞克 ${g.profile.wins} 次　·　修复大卢恩 ${g.profile.runes} 次`
        : '关卡前废墟的精锐守着一副囚具，能让桥上的恶兆短暂伏地。',
      button: '合上手记',
    }
  if (g.floor === place.elleh)
    return {
      name: '梅琳娜',
      line: '你的眼里也映着金色。沿北面的废墟上山吧，我会记得你停留过的赐福。',
      note: g.melina
        ? '赐福可补给和传送，圆桌铁匠能强化武器。倒下后，靠近金色光痕主动取回卢恩。'
        : '结下约定　·　在赐福休息时，可消耗卢恩提升等级',
      button: g.melina ? '告别' : '结下约定',
    }
  if (g.floor === place.chapel)
    return {
      name: '魔法师罗杰尔',
      line: '我在找一件埋在城底的旧物。听见石墙下有东西游动吗？那可不是风。',
      note: g.sorcery
        ? '穿过北面的墓道就能到战士的小屋。别忘了请她一同去王庭。'
        : '辉石剑诀　·　本轮每次战技少耗 5 点专注',
      button: g.sorcery ? '道别' : '向他学习',
    }
  if (g.floor === place.rescue)
    return {
      name: '战士涅斐丽',
      line: '把那座城交给懦夫太久了。穿过雾门，你会看见我的斧。',
      note: '已约定在王庭迎战葛瑞克',
      button: '王庭见',
    }
  return {
    name: who?.name ?? '罗德莉卡',
    line:
      g.floor === place.home
        ? '门外连着宁姆格福。从引导之始出发，穿过废营和王道墓地。金雾的另一侧，黄金骑士在等你。'
        : '那些被送进城的人，再也没从那里出来。请带上这缕灵火，别让它熄灭。',
    note:
      g.floor === place.home
        ? '圆桌余辉可用于永久升级，黄金种子可增加圣杯瓶次数。风暴山丘的破屋里还有一份礼物。'
        : g.redHood
          ? '灵火守护着你。'
          : '灵火余温　·　获赠一枚卢恩弯弧',
    button: g.floor === place.home || g.redHood ? '出发' : '收下灵火',
  }
}
export function receive(g: Run) {
  if (g.floor === place.elleh && !g.melina) {
    g.melina = true
    g.say('约定已成 · 可在赐福使用卢恩提升等级')
  } else if (g.floor === place.shack && !g.redHood) {
    g.redHood = true
    g.path.arcs++
    g.say('灵火余温 · 卢恩弯弧 ＋1')
  } else if (g.floor === place.chapel && !g.sorcery) {
    g.sorcery = true
    g.say('辉石剑诀 · 战技消耗 -5')
  } else return false
  return true
}
