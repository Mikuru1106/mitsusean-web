import type { Run } from './game'
import { place } from './routes'
import { chief } from './frontier'
import { icon } from '../dungeon/art'
import { btn, clock, panel } from './panels'

export function results(g: Run, won: boolean) {
  const t = g.finesse
  const hint: Record<string, string> = {
    磨斧疾行: '让开拖斧的直线。等上撩结束再靠近。',
    双爪剪击: '战鹰俯冲后会转身剪击。滚过它的爪子再出刀。',
    架盾突进: '往盾牌侧面翻滚，留意接下来的重斩。',
    悬杖迟击: '举杖后会故意停顿。等他的肩膀向下沉，再翻滚。',
    战锤横扫: '往挥锤的方向迎过去，穿过锤头后再出刀。',
    黄金战锤: '起跳后还能修正落点。落锤时向侧面滚，举盾无法挡住。',
    龙焰横扫: '逆着火焰的来向滚过火线，避开余火，贴向持斧手。',
    龙焰追袭: '龙口亮起时就向侧面移动，绕出火线再喝药。',
    龙首擒咬: '不要举盾硬接。等龙颈向前伸时翻向持斧侧。',
    风暴回旋: '风起时拉开距离，留精力躲接下来的追击和跳劈。',
    巨斧跳劈: '观察影子。落斧时翻滚，落地后有时间蓄力或喝药。',
    拖斧追劈: '盯住斧柄，斧头开始下落再翻，别急着反击。',
    余烬: '龙焰扫过的地面还会燃烧片刻。翻过火线后，往干净的石砖上落脚。',
    重弩: '重弩发射前会停止跟踪。横移到石柱后，再从侧面靠近弩台。',
    撤步掷刃: '他后撤时先别喝药。横移让飞刀落空，留神接下来的突刺。',
    追身光刃: '躲过第一把光刃后继续横移。等第二把飞过，再停下补给。',
    退步穿刺箭: '射手撤步时先找掩体。第一箭命中盾牌会消耗大量精力，随后还有追射。',
    追射: '第一箭之后还有一箭。继续横移，等箭离弦再贴近。',
    黄金盾反: '金盾蓄光时收手，侧移避开反弹的法术，再从侧面追击。',
    战马后踢: '战马回头抬蹄时，横滚离开马尾。等它落蹄再从侧面追击。',
    '黄金爆裂 · 地刺': '顺着裂纹间的空地离开，越亮的裂缝越早喷发。',
    掠袭: '战鹰俯冲时往侧方滚，先避开第二下剪击再还手。',
    双手纵斩: '弃盾后避开正面纵斩，留意反手的第二剑。',
    蓄力弩箭: '等射线停止转动再变向，趁弩手装填时贴近。',
    反手钩斩: '挡住这一斧后还有追劈，等重斧砸地再还手。',
    断头重劈: '第二斧后故意留了一拍。避开竖劈再喝药。',
  }
  const tip =
    hint[g.lastBlow] ||
    (g.lastBlow.startsWith('撼地')
      ? '撼地要逐次翻过石浪，接肢后还会追加第三击。'
      : g.miniboss
        ? '近身提防黄金短剑，等杖击收势再回击。'
        : g.floor === place.moor
          ? '战马冲来时横滚躲开。弹开黄金戟后立刻追击，骑乘中的守卫无法处决。'
        : g.floor === place.depths
          ? '树灵钻地时看土浪走向，横移离开破土落点。破势后再贴近处决。'
        : chief(g)
          ? '留出一次翻滚的精力，等他整套出招结束再补血。'
          : g.weapon.kind === 'blade'
            ? '盾兵举盾时可蓄力重击。绕到收招的骑士背后，按 E 背刺。'
            : g.weapon.kind === 'disc'
              ? '避开石柱，飞轮出手后侧移，让回程打到盾兵背后。'
              : g.weapon.kind === 'bow'
                ? '借掩体蓄力，面对盾牌用穿云矢。被贴身时先翻滚。'
                : '连续射击会引来盾兵逼近。用战技穿盾，或滚到侧后方再开火。')
  const medals = t
    .medals(g)
    .map((m) => `<span class="${m.earned ? 'lit' : ''}">${m.earned ? '◆' : '◇'} ${m.label}</span>`)
    .join('')
  return panel(
    won ? '半神已殒' : '你死了',
    '<div class="journey-facts">' +
      (won
        ? `<p>「接肢」葛瑞克　·　获得葛瑞克的大卢恩</p><div class="medals"><b>${t.grade(g)}</b><div>${medals}</div></div>`
        : `<p>${g.room.name}${g.lastBlow ? '　·　' + g.lastBlow : ''}</p>${g.grave?.coins ? '<div class="lost-gold">失落的卢恩　' + g.grave.coins + '　<small>再次死亡前取回</small></div>' : ''}<p>${tip}</p>`) +
      `<div class="stats"><span>用时<b>${clock(g.elapsed)}</b></span><span>格挡<b>${g.duel.blocked}</b></span><span>${icon('star')}圆桌余辉<b>+${g.ashEarned}</b></span></div>
      <p>擦身闪避 ${t.dodges}　·　反击 ${t.ripostes}　·　弹反 ${g.perfect}<br>
      处决 ${g.executions}　·　饮用 ${g.duel.sips}　·　受击 ${t.wounds}</p></div><div class="journey-options">` +
      (won
        ? (g.towerLit ? '' : btn('tower', '前往宁姆格福神授塔', 'star')) +
          btn('lobby', '回圆桌 · 保留地图', 'home') +
          btn('explore', '继续步行探索', 'diamond')
        : btn('retry', '复苏 · ' + g.rooms[g.checkpoint].name, 'retry') +
          btn('leave', '重新开局', 'home')) +
      '</div>',
    false,
    'outcome journey-result',
  )
}

export function travelGuide(touch: boolean) {
  const lines = touch
    ? [
        ['左侧摇杆', '移动，锁定敌人后绕行'],
        ['轻击 / 重击', '点按自动瞄准。按住重击蓄力，滑动瞄准后松开'],
        ['锁定', '点击锁定目标，再点解除。解除后可自由瞄准'],
        ['盾键 / 翻滚', '点盾弹反，长按防御。拖动摇杆点翻滚定方向'],
        ['战技 / 装填', '点按或按住战技，弹量旁装填，点武器看属性'],
        ['交互 / 处决', '靠近后点交互键。处决也能点敌人头顶的红色提示'],
        ['露瓶', '大瓶饮用，小瓶切换'],
        ['角色近景', '在招式页慢放、定格、逐帧看动作'],
        ['右上地图', '查看装备、路线和目标'],
      ]
    : [
        ['WASD / 方向键', '移动，直接走进门换房'],
        ['Z 或中键 / H', '锁定或解除 / 切换目标'],
        ['左键或 J / L', '轻击 / 按住蓄力，松开重击'],
        ['右键或 K', '点按弹反，长按防御'],
        ['空格', '移动时翻滚，静止时后撤'],
        ['F / T', '战技（可长按或追加） / 装填'],
        ['E / R / C', '交互或处决 / 喝药 / 切药瓶'],
        ['V', '安全区查看角色动作'],
        ['近景 I / U / .', '查看招式 / 定格 / 逐帧'],
        ['Tab / Esc', '行囊与地图 / 暂停'],
      ]
  return panel(
    '褪色者手记',
    `<div class="help">${lines.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
      <p><span class="tell-list"><span>✦  可弹反</span><span>━  防御硬接</span><span>╳  必须躲开</span></span>
      靠近赐福${touch ? '点交互' : '按 E'}触碰，再次交互坐下休息。补给会让普通敌人复活。金雾和取回卢恩也需主动交互。<br>
      在艾雷教堂与梅琳娜立约，或点亮两处赐福后在休息时交谈。用卢恩升级，用种子添瓶，用露滴强化。<br>
      精锐奖励三选一${touch ? '，点武器对比可查看属性。' : '，按 1 至 3 领取，Q 比较武器，R 重抽。'}在赐福更换战灰和护符，行囊内的流派手记可查九种搭配。<br>
      金色范围可弹反，橙色只可挡，红色要躲。盾键闪金时迎击。短按一次会挥盾，连续点按有硬直。<br>
      格挡后接重击反击，翻滚后接轻击追击。葛瑞克不可弹反，破架势后靠近${touch ? '点处决' : '按 E 处决'}。<br>打刀长按战技进入居合，轻击横斩，重击纵斩。重弩战技穿盾。装填时可翻滚取消。</p>` +
      btn('back', '返回', 'play'),
  )
}

export class FinesseHUD {
  root: HTMLDivElement
  private box: HTMLElement
  private readout: HTMLElement
  private spark: HTMLElement
  private state = ''
  private pulsed = 0
  constructor(hud: HTMLElement) {
    this.root = document.createElement('div')
    this.root.className = 'journey-hud'
    this.root.innerHTML =
      '<div class="journey-actions"></div><span class="motion-readout"></span><strong class="journey-flash"></strong>'
    hud.append(this.root)
    this.box = this.root.querySelector('.journey-actions')!
    this.readout = this.root.querySelector('.motion-readout')!
    this.spark = this.root.querySelector('.journey-flash')!
  }
  update(g: Run, touch: boolean, avatar: { x: number; z: number }) {
    const t = g.finesse
    const key = [
      g.floor,
      t.closeUp,
      t.running,
      t.sheathed,
      t.orbit,
      t.study,
      t.detail,
      t.still,
      g.hot,
      g.locked,
      t.seals(g),
      g.weapon.kind,
      g.weapon.relic,
    ].join('/')
    if (this.state !== key) {
      this.state = key
      this.root.parentElement!.classList.toggle('close-shot', t.closeUp)
      this.box.classList.toggle('posing', t.closeUp)
      this.box.hidden = g.hot
      const button = (id: string, title: string, mark: string) =>
        `<button data-do="${id}" class="${(id === 'look-run' && t.running) || (id === 'look-study' && t.study) || (id === 'look-freeze' && t.still) || (id === 'look-orbit' && t.orbit) ? 'selected' : ''}">${mark}${title}</button>`
      const v = touch ? '' : '<kbd>V</kbd>'
      this.box.classList.toggle('actions', t.detail)
      const study = button('look-study', t.study ? '正常速度' : '慢动作', '')
      this.box.innerHTML = !t.closeUp
        ? button('zoom', '角色近景', v)
        : (t.detail
            ? button('look-detail', '转向', '') +
              button('light', '轻击', '') +
              button('heavy', '按住蓄力', '') +
              button('guard', '按住防御', '') +
              button('blast', '战技', '') +
              button('dodge', '后撤', '') +
              button('drink', '饮露', '') +
              study +
              button('look-freeze', t.still ? '继续' : '定格', '') +
              button('look-next', '下一帧', '')
            : button('look-front', '正面', '') +
              button('look-right45', '斜前', '') +
              button('look-side', '侧面', '') +
              button('look-right135', '斜后', '') +
              button('look-back', '背面', '') +
              button('look-orbit', t.orbit ? '停止转身' : '环视', '') +
              study +
              button('look-run', t.running ? '停下' : '试跑', '') +
              button('look-sheath', t.sheathed ? '亮出武器' : '收起武器', '') +
              button('look-detail', '招式', '')) + button('zoom', '退出近景', v)
    }
    const show = t.closeUp && (t.detail || t.still)
    this.readout.classList.toggle('on', show)
    if (show) {
      const m = g.duel
      const label = g.roll
        ? m.stepBack
          ? '后撤'
          : '翻滚'
        : m.actionName || (g.blocking ? '举盾防御' : g.walking || t.running ? '跑动' : '待机')
      const pos = g.roll
        ? 1 - g.roll / 0.5
        : m.active
          ? m.progress
          : g.blocking
            ? Math.min(1, g.blockAge / 0.2)
            : (t.running || g.walking ? g.gait / (Math.PI * 2) : g.time * 0.37) % 1
      const text =
        label +
        '　' +
        (m.held && m.hold > 0
          ? '蓄力 ' + Math.round(m.loaded * 100) + '%'
          : m.active
            ? m.phase < 0.27
              ? '起手'
              : m.phase < 0.68
                ? '发力'
                : '收势'
            : t.still
              ? '定格'
              : t.study
                ? '慢动作'
                : '常速')
      if (this.readout.textContent !== text) this.readout.textContent = text
      this.readout.style.setProperty('--cursor', Math.round(pos * 100) + '%')
    }
    this.spark.hidden = !g.hot || t.flash <= 0
    if (t.flash > this.pulsed || this.spark.textContent !== t.prompt) {
      this.spark.textContent = t.prompt
      this.spark.style.left = Math.max(15, Math.min(85, avatar.x * 100)) + '%'
      this.spark.style.top = Math.max(21, Math.min(78, avatar.z * 100 - (g.duel.executing ? 18 : 9))) + '%'
      this.spark.animate(
        [
          { opacity: 0, transform: 'translate(-50%,15%) scale(.81)' },
          { opacity: 1, offset: 0.15 },
          { opacity: 1, offset: 0.72 },
          { opacity: 0, transform: 'translate(-50%,-150%) scale(1.03)' },
        ],
        { duration: 960, fill: 'forwards' },
      )
    }
    this.pulsed = t.flash
  }
}
