import type { Relic } from './arsenal.ts'
import type { Ash } from './ashes.ts'
import type { Charm } from './covenant.ts'

// The guide and the elite draft use the same recipes. A recipe itself
// never applies stats. Each item only works while equipped.
export type Build = {
  name: string
  weapon: Relic | 'blade'
  ash: Ash | 'default'
  charms: [Charm, Charm]
  tip: string
}
export const builds: Build[] = [
  {
    name: '防御反击', weapon: 'claymore', ash: 'default', charms: ['curved', 'amber'],
    tip: '长按防御挡住最后一击，立刻接重击反击。留些精力应付追击。',
  },
  {
    name: '战吼重击', weapon: 'claymore', ash: 'roar', charms: ['hatchet', 'roar'],
    tip: '先战吼，再蓄力冲锋。敌人转身或收刀时，正适合蓄满一击。',
  },
  {
    name: '献血处决', weapon: 'blade', ash: 'bloody', charms: ['bloodKnife', 'dagger'],
    tip: '以生命换取范围斩击，再靠背刺或打崩架势后的处决回血。',
  },
  {
    name: '风暴剑士', weapon: 'blade', ash: 'stomp', charms: ['turtle', 'tree'],
    tip: '等敌人围拢，踩出风圈打断他们。趁机横斩，或退开恢复精力。',
  },
  {
    name: '暗杀处决', weapon: 'mercy', ash: 'quickstep', charms: ['dagger', 'bloodKnife'],
    tip: '碎步绕背，靠近后处决。正面迎敌可先弹反，遇到葛瑞克则要先打崩架势。',
  },
  {
    name: '轻装连击', weapon: 'claws', ash: 'quickstep', charms: ['dancer', 'twin'],
    tip: '保持实际重量低，绕侧打出轻击末段。敌人抬手时及时停下，用碎步撤离。',
  },
  {
    name: '跳刺突袭', weapon: 'spear', ash: 'assault', charms: ['turtle', 'amber'],
    tip: '跃刺后排，再拉开距离。起跳前记得给落地后的翻滚留出精力。',
  },
  {
    name: '猎犬剑士', weapon: 'fang', ash: 'default', charms: ['turtle', 'tree'],
    tip: '第一段上斩后撤，观察对手是否追来。落点安全再按重击回身追斩。',
  },
  {
    name: '远程血刃', weapon: 'reduvia', ash: 'default', charms: ['dancer', 'turtle'],
    tip: '贴身用短刀，敌人撤步时甩出血刃。轻装提升物理伤害，不增加出血累积。',
  },
]
