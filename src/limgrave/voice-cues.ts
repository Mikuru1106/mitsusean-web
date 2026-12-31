// Labels, trigger, desired duration and recording direction. These IDs are
// also filenames for bulk import. Dialogue audio stays on the player's device.
export const calls = {
  sentinel: ['大树守卫', '骑马入场', '0.8–1.6', '一声短促马嘶，留出蹄声空间'],
  captain: ['葛瑞克骑士', '弃盾改双手持剑', '0.6–1.2', '压低的怒喝，重音在起手'],
  omen_entry: ['玛尔基特', '进入雾门', '2–4', '低沉、克制的开场警告'],
  omen_hammer: ['玛尔基特', '召出黄金战锤', '1–2', '短促怒斥，收在第一锤前'],
  omen_down: ['玛尔基特', '败退', '2–4', '压低气息的告别或冷笑'],
  roots_dive: ['地下树灵', '钻地蓄势', '0.5–1.1', '低吼下沉，别混入破土声'],
  roots_bloom: ['地下树灵', '蓄力连环喷发', '0.7–1.3', '撕裂般上扬的吼声'],
  lord_entry: ['葛瑞克', '进入庭院', '2–4', '傲慢的开场宣告'],
  lord_graft: ['葛瑞克', '接肢演出开始', '1.2–2.5', '由痛吼转为狂笑，避开龙吼'],
  dragon: ['龙首', '接肢完成', '0.8–1.8', '带气流的龙吼，避开火焰声'],
  lord_down: ['葛瑞克', '战败', '2–4', '气息衰弱，逐渐消散'],
  hewg: ['铁匠修古', '打开强化界面', '1–3', '低哑简短的问候'],
  roderika: ['罗德莉卡', '小屋或圆桌交谈', '1–3', '轻柔、略迟疑的招呼'],
  melina: ['梅琳娜', '教堂交谈', '1–3', '平静的引导语'],
  merchant: ['流浪商人', '打开交易界面', '1–3', '低哑疲惫，停下琴弓后轻声招呼'],
  rogier: ['罗杰尔', '礼拜堂交谈', '1–3', '温和、礼貌地问候'],
  nepheli: ['涅斐丽', '初遇或再次交谈', '1–3', '坚定、干练的回应'],
  soldier: ['君王军士兵', '向前突刺', '0.3–0.8', '短促发力声'],
  knight: ['重甲骑士', '盾冲起手', '0.3–0.8', '隔着头盔的闷哼'],
  archer: ['弩手', '远射蓄力', '0.3–0.6', '瞄准时短吸气'],
  hawk: ['战鹰', '俯冲起手', '0.4–0.9', '一声尖啸'],
  beast: ['野兽', '扑击撕咬', '0.3–0.7', '沙哑的咆哮'],
} as const
export type Call = keyof typeof calls
// These describe cues, not verbatim dialogue. Local recordings may be in
// any language and an empty slot still has a readable visual counterpart.
export const captions: Record<Call, string> = {
  sentinel: '战马嘶鸣',
  captain: '盾牌落地，骑士双手举剑',
  omen_entry: '雾中传来低声警告',
  omen_hammer: '怒喝，黄金战锤显现',
  omen_down: '低语声渐远',
  roots_dive: '地下传来闷响',
  roots_bloom: '嘶吼，地面开裂',
  lord_entry: '庭院中响起宣告',
  lord_graft: '痛吼转为狂笑',
  dragon: '龙吼，火焰将至',
  lord_down: '气息逐渐微弱',
  hewg: '停下铁锤，低声招呼',
  roderika: '轻声问候',
  melina: '轻声引路',
  merchant: '琴声停下，商人招呼你',
  rogier: '温声问候',
  nepheli: '坚定地回应',
  soldier: '突刺前的短喝',
  knight: '闷哼，举盾冲锋',
  archer: '弩弦绷紧',
  hawk: '尖啸，俯冲',
  beast: '低吼，扑击',
}
export const callIds = Object.keys(calls) as Call[]
export const isCall = (s: string): s is Call => Object.hasOwn(calls, s)
export const visitors: Partial<Record<number, Call>> = {
  0: 'roderika',
  1: 'hewg',
  2: 'melina',
  3: 'rogier',
  4: 'nepheli',
  9: 'merchant',
}
export function priority(id: Call) {
  const at = callIds.indexOf(id)
  return at < callIds.indexOf('hewg') ? 0 : at < callIds.indexOf('soldier') ? 1 : 2
}
