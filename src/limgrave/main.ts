import '../dungeon/style.css'
import '../dungeon/court.css'
import './expedition.css'
import './finesse.css'
import './veil.css'
import './soul.css'
import './relic.css'
import './descent.css'
import './covenant.css'
import './ceremony.css'
import './annals.css'
import './cinders.css'
import './rewards.css'
import './polish.css'
import { JourneyStore } from './recovery'
import { Ceremony } from './ceremony'
import { effectPage } from './grace-page'
import { passage, film } from './passage'
import { armoryReady } from './relic-art'
import { paintings, paintedReady } from './paint'
import { deathDuration } from './stance'
import { FinesseHUD, travelGuide, results } from './finesse-ui'
import { encode, resume } from './journey'
import memories from './memories.json'
import { GameAudio, audioDefaults } from './sound'
import { scorePanel, bindScorePanel, pullOptions, releaseControls } from './audio-panel'
import { callIds, calls, isCall, priority } from './voice-cues'
import { rainHere } from './climate'
import { cueNames, cueIds, isCue, type AudioSlot } from './sound-slots'
import night from './reliquary/rest.mp3'
import { Run, inputs, slotDuration } from './game'
import { loadProfile, type Upgrade } from './arsenal'
import type { Ash } from './ashes'
import { HeadsUp } from './hud'
import {
  access,
  btn,
  panel,
  clock,
  choose,
  pickupPage,
  mapPage,
  buildsPage,
  chartPage,
  forgePage,
  campPage,
  smithPage,
  equipmentPage,
  fortune,
  bindLever,
  startReels,
  turnReels,
} from './panels'
import { Renderer } from './render'
import { heroReady, pitch } from './hero'
import { castSheets, castReady } from './turnaround'
import { icon, sigil, logo } from '../dungeon/art'
import portrait from '../dungeon/maid-sheet.png'

const $ = (id: string) => document.getElementById(id)!
const game = $('game'),
  menu = $('menu'),
  hud = $('hud'),
  tools = $('tools'),
  stage = $('stage')
const ceremony = new Ceremony(game)
const lossSign = document.createElement('div')
lossSign.id = 'death-sign'
lossSign.setAttribute('role', 'status')
lossSign.hidden = true
lossSign.innerHTML = '<span>YOU DIED</span>'
game.append(lossSign)
function cinematic(g: Run) {
  if (view) ceremony.show(g, view)
  const fallen = g.collapse > 0,
    focus = g.duel.finisher
  lossSign.hidden = !fallen
  game.classList.toggle('dying', fallen)
  game.classList.toggle('finishing', focus > 0)
  if (fallen) {
    const t = deathDuration - g.collapse
    const f = Math.max(0, Math.min(1, (t - 0.81) / 0.56, (g.collapse - 0.11) / 0.42))
    lossSign.style.opacity = String(f)
    lossSign.style.setProperty('--spread', String(0.03 + 0.014 * t) + 'em')
    lossSign.style.setProperty('--scale', String(0.934 + 0.035 * t))
  }
  if (focus) game.style.setProperty('--focus', String(focus))
}
const params = new URLSearchParams(location.search)
const replay = params.get('seed')
const chapter = params.get('memory')
// Every trial is an isolated checkpoint of an actual playthrough.
const fogHints = {
  sentinel: ['1-1　大树守卫', '骑乘时无法处决。弹开黄金戟后立刻追击，金盾亮起时停下施法'],
  captain: ['1-2　葛瑞克骑士', '击溃先锋队，蓄力重击可破盾，留意双手持剑后的追斩'],
  margit: ['1-3　玛尔基特', '弹开两次杖击可处决。黄金武器无法弹反，留意延迟落锤'],
  roots: ['1-4　地下树灵', '钻地时横向移动，离开金色裂隙再反击'],
  godrick: ['1-5　葛瑞克', '可先召唤涅斐丽，或直接走向北侧金雾'],
} as const
const memory = chapter && Object.hasOwn(fogHints, chapter) ? (chapter as keyof typeof fogHints) : undefined
const caravanVisit = !memory && params.get('visit') === 'merchant'
const isolated = !!memory || caravanVisit || (!!replay && /^\d{1,10}$/.test(replay))
const memoryName = memory ? fogHints[memory][0] : ''
if (caravanVisit) document.title = '流浪商人 · 营地试玩（进度不保存） | 犬耳褪色者 5.1'
else if (isolated && !memory) document.title = '种子 ' + replay + ' · 进度不保存 | 犬耳褪色者 5.1'
if (memory) document.title = memoryName + ' · 雾门试玩（进度不保存） | 犬耳褪色者 5.1'
const prefix = 'maid.limgrave.v3.'
// Share preferences and permanent training once. A previous release's
// checkpoint uses different room addresses and stays with that release.
try {
  if (!isolated && !localStorage.getItem(prefix + 'migrated')) {
    for (const k of ['profile.1', 'settings']) {
      const source =
        localStorage.getItem('maid.limgrave.v2.' + k) ?? localStorage.getItem('maid.limgrave.v1.' + k)
      if (source && !localStorage.getItem(prefix + k)) localStorage.setItem(prefix + k, source)
    }
    localStorage.setItem(prefix + 'migrated', '1')
  }
} catch {
  /* storage is optional */
}
const touch = matchMedia('(pointer:coarse)').matches
const sound = new GameAudio(night)
sound.attachCaptions(game)
const settings = { ...audioDefaults, music: 0.44, fx: 0.72, muted: false, shake: true, best: 0 }
try {
  Object.assign(settings, JSON.parse(localStorage.getItem(prefix + 'settings') || '{}'))
} catch {
  /* private browsing */
}
function save() {
  sound.set(settings.music, settings.fx, settings.muted, settings)
  if (memory) return
  try {
    localStorage.setItem(prefix + 'settings', JSON.stringify(settings))
  } catch {
    /* Sound settings still work for this session. */
  }
}
save()

const hudView = new HeadsUp(hud, touch)
const performanceView = new FinesseHUD(hud)
function readProgress() {
  try {
    return loadProfile(JSON.parse(localStorage.getItem(prefix + 'profile.1') || '{}'))
  } catch {
    return loadProfile(null)
  }
}
const profile = isolated ? loadProfile(null) : readProgress()
function saveProfile() {
  if (isolated) return
  try {
    localStorage.setItem(prefix + 'profile.1', JSON.stringify(profile))
  } catch {
    /* The table still grants its effects in this browser session. */
  }
}
type State =
  | Run['phase']
  | 'title'
  | 'guide'
  | 'settings'
  | 'pause'
  | 'map'
  | 'builds'
  | 'chart'
  | 'leave'
  | 'error'
  | 'chance'
  | 'stats'
let statsFromHud = false
let state: State = 'title',
  run: Run | undefined,
  view: Renderer | undefined
let controls = inputs(),
  selected = 0
const keys = new Set<string>()
let guardPointer: number | undefined
let pointerGuard = false
let skillPointer: number | undefined
let guardTap = 0
let lightPointer: number | undefined, heavyPointer: number | undefined
let pointerFire = false,
  stick: number | undefined
let mouse: PointXY | null = null
// A tap assists the closest target. Drag a held attack to lead a moving
// opponent. Normalise in world space so diagonal shots follow the finger.
let aimTouch: { id: number; x: number; y: number; dx: number; dz: number } | undefined
const bearing = document.createElement('span')
bearing.className = 'finger-aim'
bearing.hidden = true
if (touch) game.append(bearing)
function steer(e: PointerEvent) {
  if (!aimTouch || e.pointerId !== aimTouch.id) return
  const dx = e.clientX - aimTouch.x,
    dy = e.clientY - aimTouch.y
  const length = Math.hypot(dx, dy / Math.sin(pitch))
  aimTouch.dx = length >= 12 ? dx / length : 0
  aimTouch.dz = length >= 12 ? dy / Math.sin(pitch) / length : 0
}
function clearAim() {
  aimTouch = undefined
  bearing.hidden = true
}
window.addEventListener('pointermove', steer)

type PointXY = { x: number; y: number }
let last = performance.now()
let campDelta = 0
const titleArt = logo()
const poses = ['正面', '侧面', '背面']
let pose = 0
$('art').innerHTML = `<div id="light"></div><div id="contact"></div>
  <button id="maid" data-do="turn" aria-label="切换角色朝向"><img src="${portrait}" alt="垂耳女仆" draggable="false"></button>
  <div id="poses"><button data-do="prev" aria-label="上个朝向">${icon('arrow')}</button>
  ${poses.map((name, i) => `<button data-do="pose${i}" aria-label="${name}" aria-pressed="${i === 0}"></button>`).join('')}
  <button data-do="turn" aria-label="下个朝向">${icon('arrow')}</button></div>`
$('dust').innerHTML = Array.from(
  { length: 72 },
  () =>
    `<b style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;animation-delay:-${Math.random() * 12}s;animation-duration:${5 + Math.random() * 8}s"></b>`,
).join('')
function drawTools() {
  tools.innerHTML =
    access('mute', settings.muted ? '打开声音' : '静音', settings.muted ? 'muted' : 'sound') +
    (state === 'play'
      ? access('pause', '暂停游戏', 'pause')
      : document.fullscreenEnabled
        ? access('full', document.fullscreenElement ? '退出全屏' : '全屏', 'full')
        : '')
  tools.hidden = !['play', 'title'].includes(state)
}
function slider(id: 'music' | 'fx' | 'voice', name: string) {
  const v = Math.round(settings[id] * 100)
  return `<label>${name}<input type="range" min="0" max="100" data-setting="${id}" value="${v}"><output>${v}</output></label>`
}
function check(id: 'shake' | 'muted' | 'captions', label: string) {
  return `<label>${label}<input type="checkbox" data-setting="${id}" ${settings[id] ? 'checked' : ''}></label>`
}
let slot: AudioSlot = 'death'
function clipTitle(id: AudioSlot) {
  if (id === 'riposte') return '处决 · 刺入'
  if (id === 'release') return '处决 · 拔刀'
  return isCall(id) ? calls[id][0] : cueNames[id][0] + '音效'
}
function clipHint(id: AudioSlot) {
  if (id === 'riposte') return '试听整个处决。导入时请选择从刺入声开始的片段，拔刀可单独替换。'
  if (id === 'release') return '内置混音含预抽与拔刀。自定义录音从拔出瞬间开始，起点偏移用于裁掉前导静音。点「处决」可试听全段。'
  if (!isCall(id)) return '每段最长 12 秒、2 MB，仅保存在此浏览器'
  const [, event, time, direction] = calls[id]
  return event + ' · ' + time + ' 秒 · ' + direction
}
function lineList() {
  return ['首领与龙首', '人物对话', '普通敌人']
    .map(
      (title, n) =>
        '<optgroup label="' +
        title +
        '">' +
        callIds
          .filter((id) => priority(id) === n)
          .map(
            (id) =>
              '<option value="' +
              id +
              '">' +
              (sound.slots.get(id) ? '✓ ' : '') +
              calls[id][0] +
              ' · ' +
              calls[id][1] +
              '</option>',
          )
          .join('') +
        '</optgroup>',
    )
    .join('')
}
function refreshList() {
  const picker = document.querySelector<HTMLSelectElement>('#call-select')
  if (!picker) return
  picker.innerHTML =
    '<option value="">人物与怪物语音　' +
    callIds.filter((id) => sound.slots.get(id)).length +
    ' / ' +
    callIds.length +
    '</option>' +
    lineList()
  picker.value = isCall(slot) ? slot : ''
}
async function loadLot(files: File[]) {
  const info = $('cue-status')
  let ok = 0
  const done = new Set<string>()
  for (const file of files) {
    const id = file.name.replace(/\.[^.]+$/, '').toLowerCase()
    if (!isCall(id) || done.has(id)) continue
    info.textContent = '正在读取 ' + id
    try {
      const result = await sound.changeClip(id, file)
      if (!result) continue
      done.add(id)
      ok++
    } catch {
      /* Skip just this file. */
    }
  }
  refreshList()
  info.textContent =
    '语音导入 ' + ok + ' 段' + (files.length > ok ? ' · 跳过 ' + (files.length - ok) + ' 段' : '')
}

function soundSettings() {
  return `<div class="death-options">
   <div class="sound-picker" role="group" aria-label="战斗音效">
    ${cueIds.map((id) => `<button data-do="clip-${id}" aria-pressed="${slot === id}">${cueNames[id][0]}</button>`).join('')}
   </div>
   <div class="call-select"><select aria-label="人物与怪物语音" id="call-select"></select><button data-do="import-lot" title="按语音清单中的文件名批量导入">批量导入</button></div>
   <strong id="cue-label">${clipTitle(slot)}</strong>
   <span id="cue-status" role="status">${sound.slots.label(slot)}</span>
   <section id="pull-controls" hidden>${pullOptions(settings)}<button data-do="reset-pull">恢复调音</button></section>
   <div><button data-do="audition">试听</button><button data-do="import-sound">选本地音频</button><button id="reset-clip" data-do="clear-sound">恢复默认</button></div>
   <input type="file" accept="audio/*,.wav,.mp3,.ogg" hidden id="cue-file">
   <input type="file" accept="audio/*,.wav,.mp3,.ogg" multiple hidden id="lot-file">
   <small id="clip-hint">${clipHint(slot)}</small>
 </div>${scorePanel}`
}
function showSlot() {
  sound.stopPreview()
  const status = $('cue-status')
  if (!status) return
  const id = slot
  $('pull-controls').hidden = id !== 'release'
  $('cue-label').textContent = clipTitle(id)
  $('clip-hint').textContent = clipHint(id)
  $('reset-clip').textContent = isCall(id) ? '清除语音' : '恢复默认'
  refreshList()
  menu
    .querySelectorAll<HTMLElement>('.sound-picker button')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.do === 'clip-' + id)))
  status.textContent = sound.slots.label(id)
  void sound.whenReady().then(() => {
    if (slot === id && status.isConnected) {
      status.textContent = sound.slots.label(id)
      refreshList()
    }
  })
}
async function loadClip(id: AudioSlot, file?: File) {
  const label = $('cue-status')
  if (!label) return
  if (slot === id) label.textContent = '正在读取…'
  try {
    const result = await sound.changeClip(id, file)
    refreshList()
    if (result && slot === id) label.textContent = result
  } catch (e) {
    if (slot === id) label.textContent = e instanceof Error ? e.message : '读取失败'
  }
}
function draw(s: State) {
  if (state === 'passage' && s === 'play') {
    game.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' })
  }
  if (state === 'settings') sound.stopPreview()
  if (state !== s) campDelta = 0
  state = s
  if (s !== 'play' || !run?.collapse) {
    game.classList.remove('dying', 'finishing')
    lossSign.hidden = true
  }
  run?.finesse.clearKeys()
  controls = inputs()
  keys.clear()
  guardPointer = undefined
  heavyPointer = lightPointer = undefined
  skillPointer = undefined
  pointerGuard = false
  guardTap = 0
  pointerFire = false
  mouse = null
  clearAim()
  resetStick()
  game.classList.toggle('started', !!run)
  game.classList.toggle('playing', s === 'play')
  menu.className = s === 'title' ? 'title' : s === 'play' ? '' : 'overlay'
  menu.hidden = s === 'play'
  hud.hidden = !run || s === 'passage'
  game.classList.toggle('crossing-floor', s === 'passage')
  drawTools()
  if (run) sound.score(run, rainHere(run.room))
  sound.playMusic(!!run && !['pause', 'settings', 'guide', 'map', 'builds', 'chart', 'leave'].includes(s))
  let html = ''
  if (s === 'title') {
    html = `<section class="intro">
       <header>${sigil}<h1><img src="${titleArt}" alt="地牢女仆"></h1>
       <div class="subtitle"><i></i>${memory ? memoryName : '史 东 薇 尔 城'}<i></i></div></header>
       <nav>${btn('start', memory ? '雾门前出发' : '进入圆桌', 'sword')}${btn('guide', '操作指南', 'book')}${btn('settings', '游戏设置', 'gear')}</nav>
       </section>
       <footer>${touch ? '' : `<span><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 确认</span>`}
       <span>${memory ? '独立试玩　·　进度不保存' : profile.best ? '最快通关　' + clock(profile.best) : '第一章　宁姆格福　1-1 至 1-5'}</span></footer>`
  }

  if (s === 'guide') html = travelGuide(touch)
  if (s === 'settings')
    html = panel(
      '游戏设置',
      `<div class="settings">${slider('music', '背景音乐')}${slider('fx', '游戏音效')}${slider('voice', '人物语音')}${check('captions', '声音字幕')}${check('shake', '画面震动')}${check('muted', '全部静音')}</div>${soundSettings()}` +
        btn('back', '完成', 'play'),
    )
  if (s === 'error')
    html = panel(
      '无法开启 3D 画面',
      '<p>请使用支持 WebGL 2 的浏览器并开启硬件加速。</p>' + btn('home', '返回标题', 'home'),
      false,
    )
  if (run) {
    ceremony.updateHour(run)
    if (s === 'map') html = mapPage(run)
    if (s === 'builds') html = buildsPage(run)
    if (s === 'chart') html = chartPage(run)
    if (['rest', 'shop', 'ally', 'talk'].includes(s)) html = campPage(run)
    if (s === 'pickup') html = pickupPage(run)
    if (s === 'chance') html = fortune(run)
    if (s === 'choose') html = choose(run)
    if (s === 'forge') html = forgePage(run)
    if (s === 'won' || s === 'lost') html = results(run, s === 'won')
    if (s === 'smith') html = smithPage(run)
    if (s === 'stats') html = equipmentPage(run, statsFromHud)
    if (s === 'passage') html = passage(run, touch)
    if (s === 'pause')
      html = panel(
        memory ? '雾门试玩 · 进度不保存' : caravanVisit ? '营地试玩 · 进度不保存' :
          isolated ? '种子 ' + run.seed + ' · 进度不保存' : '远征暂停',
        `<p>${run.room.name}　·　${clock(run.elapsed)}　·　弹反 ${run.perfect}　·　处决 ${run.executions}</p>` +
          btn('resume', '继续远征', 'play') +
          btn('guide', '操作指南', 'book') +
          btn('settings', '游戏设置', 'gear') +
          btn('leave', memory ? '重回雾门前' : caravanVisit ? '重回营地' : '重新开局', 'retry') +
          (location.protocol !== 'file:' && !isolated ? btn('site-room', '返回小屋', 'home') : ''),
      )
    if (s === 'leave')
      html = panel(
        memory ? '重回雾门前？' : caravanVisit ? '重回营地？' : '重新开局？',
        (caravanVisit
          ? '<p>重置商人的货品和试玩用的卢恩。正式存档不会改变。</p>'
          : memory
          ? '<p>重新载入这段远征的装备和物资。正式存档不会改变。</p>'
          : '<p>仅保留圆桌余辉和永久升级，本轮地图、等级、随身卢恩与装备将重置。</p>') +
          btn('back', '取消', 'play') +
          btn('restart', memory ? '重回雾门前' : caravanVisit ? '重回营地' : '从圆桌重新出发', 'retry'),
      )
  }
  if (run?.effect && ['rest', 'smith', 'forge'].includes(s)) html += effectPage(run)
  menu.innerHTML = html
  if (s === 'choose') {
    menu.querySelectorAll<HTMLDetailsElement>('.vault-comparison').forEach(details => {
      details.addEventListener('toggle', () => {
        if (details.open) details.scrollIntoView({block: 'nearest'})
        else details.closest('.panel')?.scrollTo(0, 0)
      })
    })
  }
  if (s === 'settings') {
    showSlot()
    bindScorePanel(menu, sound, settings)
    menu.querySelector<HTMLElement>('.settings input')?.focus({ preventScroll: true })
  }
  if (s === 'passage' && run) film(run)
  if (s === 'chance') bindLever(menu.querySelector('.lever')!, () => sound.fx('tick'))
  if (s === 'play' && run) {
    hudView.show(run)
    cinematic(run)
  }
  select(0)
}
const options = () => Array.from(menu.querySelectorAll<HTMLElement>('.choice,.gift,.option:not([disabled])'))
function select(i: number) {
  const list = options()
  selected = list.length ? (i + list.length) % list.length : 0
  list.forEach((b, n) => b.classList.toggle('active', selected === n))
  if (list[selected] && menu.querySelector('.panel')?.scrollTop)
    list[selected].scrollIntoView({ block: 'nearest' })
}
const journey = new JourneyStore(prefix + 'journey.1')
let warned = false
function recoverJourney() {
  run = undefined
  journey.recover(s => {
    const test = new Run({fx() {}}, loadProfile(null), undefined, JSON.parse(s).values.seed)
    resume(test, s)
  })
}
function checkpoint() {
  if (!run || isolated) return
  try {
    journey.save(!run.finesse.hasLeft(run) && !run.heritage ? null : encode(run))
  } catch {
    if (!warned) run.say('旅程未保存 · 请检查本机空间或其他游戏窗口', 4)
    warned = true
  }
}
let initial = true
function start(returning = false) {
  try {
    view ??= new Renderer(stage)
    let record: string | null = null
    let seed: number | undefined = caravanVisit ? 31 : isolated ? Number(replay) >>> 0 : undefined
    if (memory && !returning) {
      record = memories[memory]
      seed = Number(JSON.parse(record).values.seed) >>> 0
      Object.assign(profile, loadProfile(null))
    } else if (initial && !isolated) {
      try {
        record = journey.read()
        if (record !== null) seed = Number(JSON.parse(record).values.seed) >>> 0
      } catch {
        if (record !== null) return recoverJourney()
      }
    }
    const previous = returning ? run : undefined
    initial = false
    run = new Run(sound, profile, saveProfile, seed)
    if (caravanVisit && !returning) {
      const camp = run.rooms.find(r => r.special === 'merchant' && r.doors[0]?.side === 'S')
      if (camp) {
        run.travelTo(camp.id, camp.doors[0].to, true)
        Object.assign(run.player, { x: 1.59, z: 1.87 })
        run.facing = run.aim = { x: -1, z: 0 }
        run.finesse.sheathed = true
        run.coins = 81
        run.say('营地试玩 · 走近商人可交易　进度不保存', 3.8)
      }
    }
    if (record) {
      try {
        resume(run, record)
        if (!isolated) journey.validated()
        if (memory) run.say(fogHints[memory][1], 3.3)
      } catch {
        if (!isolated) return recoverJourney()
        run = new Run(sound, profile, saveProfile, undefined)
        run.say('本机旧存档无法读取，已返回圆桌', 3)
      }
    }
    if (run.phase === 'lost') run.path.active = false
    run.saveRun = checkpoint
    if (returning) {
      if (previous) run.bringBack(previous)
      run.player.x = 0
      run.player.z = 3.35
      run.say('新旅程 · 装备、卢恩、等级与圣杯瓶已继承', 3.25)
      checkpoint()
    }
    draw('play')
    view.resize()
    view.render(run, 0, false)
    performanceView?.update(run, touch, view.project(run.player, 1.77))
    if (run.phase === 'spin') {
      draw('chance')
      state = 'spin'
      startReels()
    } else if (
      run.phase === 'lost' ||
      run.phase === 'choose' ||
      run.phase === 'passage' ||
      run.phase === 'won'
    )
      draw(run.phase)
    last = performance.now()
  } catch (error) {
    console.error(error)
    run = undefined
    draw('error')
  }
}
function back() {
  if (state === 'settings') {
    const score = menu.querySelector<HTMLDetailsElement>('details.local-score[open]')
    if (score) {
      score.open = false
      score.querySelector('summary')?.focus()
      return
    }
  }
  if (state === 'shop' && run?.inspectGood) {
    run.campAction('stock')
    draw('shop')
    return
  }
  if (run && ['rest', 'forge'].includes(state) && run.menu !== 'root') {
    run.campAction('menu-root')
    draw(run.phase)
    return
  }
  if (state === 'leave' && run?.phase === 'lost') draw('lost')
  else if (state === 'play') draw('pause')
  else if (state === 'stats') draw(statsFromHud ? 'play' : 'map')
  else if (state === 'chart' || state === 'builds') draw('map')
  else if (state === 'pause' || state === 'map') draw('play')
  else if (['guide', 'settings', 'leave', 'error'].includes(state)) draw(run ? 'pause' : 'title')
  else if (state === 'chance') draw('pickup')
  else if (run?.cache && state === 'choose') {
    run.cancel()
    checkpoint()
    draw('play')
  }
  else if (run && ['pickup', 'forge', 'won', 'rest', 'shop', 'smith', 'ally', 'talk'].includes(state)) {
    run.cancel()
    draw('play')
  }
}
function action(key: string) {
  sound.unlock()
  if (state === 'settings') {
    const id = key.slice(5)
    if (key.startsWith('clip-') && isCue(id)) {
      slot = id
      showSlot()
      return
    }
    if (key === 'audition') {
      if (settings.muted || !(isCall(slot) ? settings.voice : settings.fx))
        $('cue-status').textContent = isCall(slot) ? '请先开启人物语音' : '请先开启游戏音效'
      else {
        $('cue-status').textContent = sound.slots.label(slot)
        void sound.audition(slot)
      }
      return
    }
    if (key === 'import-lot') {
      $('lot-file').click()
      return
    }
    if (key === 'import-sound') {
      const input = $('cue-file')
      input.dataset.cue = slot
      input.click()
      return
    }
    if (key === 'clear-sound') {
      void loadClip(slot)
      return
    }
    if (key === 'reset-pull') {
      for (const id of Object.keys(releaseControls) as (keyof typeof releaseControls)[]) {
        settings[id] = audioDefaults[id]
        const control = menu.querySelector<HTMLInputElement>(`[data-setting="${id}"]`)!
        control.value = String(settings[id])
        control.nextElementSibling!.textContent = control.value + ' ' + releaseControls[id][3]
      }
      save()
      return
    }
  }
  if (state === 'passage' && run) {
    if (key === 'skip') {
      run.endPassage(true)
      if (run.phase !== 'passage') {
        view?.render(run, 0, false)
        draw(run.phase)
      }
    }
    return
  }
  if (key === 'turn' || key === 'prev' || key.startsWith('pose')) {
    pose = key.startsWith('pose') ? Number(key.at(-1)) : (pose + (key === 'turn' ? 1 : 2)) % 3
    $('maid').dataset.view = String(pose)
    document
      .querySelectorAll('#poses [data-do^=pose]')
      .forEach((el, i) => el.setAttribute('aria-pressed', String(i === pose)))
    sound.fx('select')
    return
  }
  if (key === 'mute') {
    settings.muted = !settings.muted
    save()
    drawTools()
    if (!settings.muted) sound.fx('confirm')
    return
  }
  if (key === 'full') {
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    ).catch(() => {})
    return
  }

  if (key === 'restart' && state === 'leave') {
    start()
    checkpoint()
    return
  }
  if (state === 'play' && run?.finesse) {
    const t = run.finesse
    if (key === 'zoom') {
      if (run.hot) run.say('清场后可切换近景', 1.3)
      else {
        t.closeUp = !t.closeUp
        t.sheathed = t.closeUp
        t.detail = t.still = t.stepPose = t.study = t.running = t.orbit = false
        mouse = null
        stage.classList.remove('can-touch-ear')
        sound.fx('tick')
      }
      return
    }
    if (key === 'duel-lock') {
      controls.lock = true
      return
    }
    if (key === 'light') {
      controls.auto = true
      return
    }
    if (key === 'heavy') {
      controls.heavy = true
      return
    }
    if (key.startsWith('look-')) {
      t.aimPose(run, key.slice(5))
      sound.fx('tick')
      return
    }
  }
  if (key === 'switch' && run && state === 'play') {
    if (run.duel.action === 'drink') return
    run.manaSelected = !run.manaSelected
    sound.fx('tick')
    return
  }
  if (key === 'confirm-victory') {
    if (state === 'play' && run?.inVictory) controls.use = true
    return
  }
  if (key === 'guard') {
    if (state === 'play') {
      if (guardPointer === undefined) {
        controls.parry = true
        return
      }
      pointerGuard = true
      guardTap = 0.105
    }
    return
  }
  if (['drink', 'shard', 'dodge', 'blast', 'use', 'reload'].includes(key)) {
    if (state === 'play') controls[key as 'drink' | 'shard' | 'dodge' | 'blast' | 'use' | 'reload'] = true
    return
  }
  if (!['pull', 'take', 'refresh'].includes(key)) sound.fx('confirm')
  if (key === 'begin-next' && state === 'forge' && run?.menu === 'next' && run.canAdvance) start(true)
  else if (key === 'start') start()
  else if (key === 'home') {
    try {
      if (!isolated) journey.save(null)
    } catch {
      /* session only */
    }
    run = undefined
    draw('title')
  } else if (key === 'back') back()
  else if (key === 'resume') draw('play')
  else if (key === 'site-room') location.assign('../#about')
  else if (key === 'stats' || key === 'inspect-weapon') {
    statsFromHud = state === 'play'
    draw('stats')
  } else if (['guide', 'settings', 'pause', 'leave', 'map', 'builds', 'chart'].includes(key)) draw(key as State)
  else if (run) {
    if (key === 'chance' && state === 'pickup') {
      draw('chance')
      return
    }
    if (key === 'pull') {
      if (state !== 'chance') return
      run.spin()
      if (run.phase === 'spin') {
        state = 'spin'
        startReels()
      }
      return
    }
    if (key === 'retry') run.retry()
    if (key === 'lobby') run.homeward()
    if (key === 'use-arc' && state === 'map') run.useArc()
    if (key === 'tower' && run.victorious) run.travelTo(20, 13)
    if (key === 'explore' && run.victorious) run.cancel()
    if (key.startsWith('warp-')) run.warp(Number(key.slice(5)))
    if (key.startsWith('ash-') && state === 'rest' && run.menu === 'ashes') {
      run.setAsh(key.slice(4) as Ash | 'default')
    } else if (
      ['rest', 'forge', 'shop', 'smith', 'ally', 'talk'].includes(state) &&
      key !== 'back' &&
      !key.startsWith('warp-')
    )
      run.campAction(key)
    if (key === 'take') run.take()
    if (key === 'keep') run.leaveWeapon()
    if (key === 'refresh') run.reroll()
    if (key.startsWith('gift') && state === 'choose') run.pick(Number(key.at(-1)))
    if (key.startsWith('train-') && state === 'forge') run.upgrade(key.slice(6) as Upgrade)
    const before = state
    const prior = menu.querySelector('.panel')?.scrollTop ?? 0
    draw(run.phase)
    if (state === before) {
      const idx = options().findIndex((e) => e.dataset.do === key)
      if (idx >= 0) {
        const pane = menu.querySelector('.panel')
        if (pane) pane.scrollTop = prior
        select(idx)
      }
    }
  }
}
// A touch can start on the live HUD, open a panel, then deliver a synthetic
// click at the old position over an unrelated choice on the new panel.
let pressedAction: string | undefined
game.addEventListener(
  'pointerdown',
  (e) => {
    pressedAction = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do
  },
  true,
)
game.addEventListener('click', (e) => {
  const item = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
  if (item && hud.contains(item) && e.detail > 0) return
  if (e.detail > 0 && item?.dataset.do && item.dataset.do !== pressedAction) return
  if (item?.dataset.do) action(item.dataset.do)
})
// A live ammo or cooldown update can replace the button between press and release.
hud.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  const item = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
  if (item instanceof HTMLButtonElement && item.disabled) return
  if (state === 'play' && item?.dataset.do) {
    // Capture on the stable HUD, not a changing cooldown button. This also
    // keeps a dragged shield press separate from the movement thumb.
    if (['guard', 'light', 'heavy', 'blast'].includes(item.dataset.do) && e.pointerType === 'touch') {
      if (item.dataset.do !== 'guard')
        aimTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dz: 0 }
      if (hud.isConnected && e.isTrusted) hud.setPointerCapture(e.pointerId)
    }
    if (item.dataset.do === 'guard') guardPointer = e.pointerId
    if (item.dataset.do === 'light') lightPointer = e.pointerId
    if (item.dataset.do === 'heavy') heavyPointer = e.pointerId
    if (item.dataset.do === 'blast') skillPointer = e.pointerId
    action(item.dataset.do)
  }
})
// Menu replacement can generate pointerover beneath a stationary mouse. Keep
// keyboard focus on the first option until the player actually moves the pointer.
menu.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch' || (!e.movementX && !e.movementY)) return
  const index = options().indexOf((e.target as HTMLElement).closest<HTMLElement>('.choice,.gift,.option')!)
  if (index >= 0 && selected !== index) {
    select(index)
    sound.fx('select')
  }
})
menu.addEventListener('input', (e) => {
  const target = e.target as HTMLInputElement,
    field = target.dataset.setting
  if (field === 'music' || field === 'fx' || field === 'voice') {
    settings[field] = Number(target.value) / 100
    target.nextElementSibling!.textContent = target.value
  }
  if (field === 'pullStart' || field === 'pullGain' || field === 'pullTail') {
    settings[field] = Number(target.value)
    target.nextElementSibling!.textContent = target.value + ' ' + releaseControls[field][3]
  }
  if (field === 'shake' || field === 'muted' || field === 'captions') settings[field] = target.checked
  save()
})
menu.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement
  if (input.id === 'call-select') {
    slot = isCall(input.value) ? input.value : 'death'
    showSlot()
  } else if (input.id === 'lot-file') {
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (files.length) void loadLot(files)
  } else if (input.id === 'cue-file') {
    const file = input.files?.[0]
    const id = input.dataset.cue ?? slot
    if (file && (isCue(id) || isCall(id))) void loadClip(id, file)
    input.value = ''
  } else sound.fx('select')
})
document.addEventListener('fullscreenchange', drawTools)

const stickArea = document.createElement('div')
stickArea.className = 'joystick'
stickArea.innerHTML = '<i></i>'
if (touch) {
  game.classList.add('touch')
  game.append(stickArea)
}
let joy = { x: 0, z: 0 }
stickArea.onpointerdown = (e) => {
  if (stick !== undefined || state !== 'play') return
  stick = e.pointerId
  stickArea.setPointerCapture(stick)
  stickArea.onpointermove!(e)
}
stickArea.onpointermove = (e) => {
  if (stick !== e.pointerId) return
  const rect = stickArea.getBoundingClientRect()
  const x = e.clientX - rect.left - rect.width / 2,
    z = e.clientY - rect.top - rect.height / 2
  const s = Math.max(rect.width * 0.34, Math.hypot(x, z))
  joy = { x: x / s, z: z / s }
  ;(stickArea.firstChild as HTMLElement).style.transform = `translate(${joy.x * 90}%,${joy.z * 90}%)`
}
function resetStick() {
  stick = undefined
  joy = { x: 0, z: 0 }
  ;(stickArea.firstChild as HTMLElement).style.transform = ''
}
stickArea.onlostpointercapture = (e) => {
  if (e.pointerId === stick) resetStick()
}

window.addEventListener('keydown', (e) => {
  if (game.inert || document.getElementById('recovery')) return
  if (state === 'settings' && e.code !== 'Escape') {
    if (e.code === 'Tab') {
      const fields = [...menu.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,[tabindex="0"]')].filter(el => el.getClientRects().length && !el.closest('details:not([open]) fieldset'))
      if (fields.length) {
        e.preventDefault()
        const index = fields.indexOf(document.activeElement as HTMLElement)
        fields[(index + (e.shiftKey ? -1 : 1) + fields.length) % fields.length].focus()
      }
    }
    return
  }
  if (e.target instanceof HTMLSelectElement && e.code !== 'Escape') return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  sound.unlock()
  const k = e.code
  if (
    ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Tab'].includes(k) &&
    !(e.target instanceof HTMLInputElement)
  )
    e.preventDefault()
  if (e.repeat || (state === 'play' && run?.collapse)) return
  if (state === 'passage') {
    if (['KeyE', 'Enter', 'Space', 'Escape'].includes(k)) action('skip')
    return
  }
  if (k === 'KeyM') {
    action('mute')
    return
  }
  if (k === 'F1') {
    e.preventDefault()
    if (state === 'play' || state === 'title') draw('guide')
    else if (state === 'guide') back()
    return
  }
  if (k === 'Escape' || k === 'KeyP') {
    back()
    return
  }
  if (k === 'KeyG' && (state === 'map' || state === 'chart')) {
    draw(state === 'map' ? 'chart' : 'map')
    return
  }
  if (k === 'Tab' && (state === 'play' || state === 'map' || state === 'builds' || state === 'chart')) {
    draw(state === 'play' ? 'map' : 'play')
    return
  }
  if (state === 'play') {
    if (run?.finesse) {
      if (k === 'KeyV') return action('zoom')
      if (run.finesse.closeUp) {
        if (k === 'KeyI') return action('look-detail')
        if (k === 'KeyU') return action('look-freeze')
        if (k === 'Period') return action('look-next')
      }
    }
    keys.add(k)
    if (k === 'KeyK') guardTap = 0.105
    if (k === 'Space') controls.dodge = true
    if (k === 'KeyL' || k === 'ShiftLeft' || k === 'ShiftRight') controls.heavy = true
    if (k === 'KeyJ') controls.auto = true
    if (k === 'KeyZ') controls.lock = true
    if (k === 'KeyH') controls.cycle = 1
    if (k === 'KeyR') controls.drink = true
    if (k === 'KeyC') action('switch')
    if (k === 'KeyX') controls.shard = true
    if (k === 'KeyT') controls.reload = true
    if (k === 'KeyE' || k === 'Enter') controls.use = true
    else if (k === 'KeyF') controls.blast = true
    return
  }
  if (e.target instanceof HTMLInputElement && k !== 'Enter') return
  if (state === 'title' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
    action(k === 'ArrowLeft' ? 'prev' : 'turn')
    return
  }
  if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(k)) {
    const direction = ['ArrowUp', 'ArrowLeft'].includes(k) ? -1 : 1
    if (state === 'builds') {
      menu.querySelector('.panel')?.scrollBy({ top: direction * 110 })
      return
    }
    select(selected + direction)
    options()[selected]?.scrollIntoView({ block: 'nearest' })
    sound.fx('select')
  }
  if (k === 'Enter' || k === 'Space' || (k === 'KeyE' && ['chance', 'spin', 'pickup'].includes(state)))
    options()[selected]?.click()
  if (state === 'pickup' && k === 'Digit3')
    return action(run?.selected?.reward && !run.room.chest?.blessed ? 'keep' : 'back')
  if (state === 'choose' && k === 'KeyR' && run?.canReroll) return action('refresh')
  if (state === 'choose' && k === 'KeyQ') {
    menu.querySelector<HTMLElement>('.vault-comparison summary')?.click()
    return
  }
  if (state === 'choose' && /^Digit[1234]$/.test(k)) return action('gift' + (Number(k.at(-1)) - 1))
  if (state === 'pickup' && k === 'Digit1') action('take')
  if (state === 'pickup' && k === 'Digit2' && !run!.selected!.item.sealed) action('chance')
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
game.oncontextmenu = (e) => {
  if (state === 'play') e.preventDefault()
}
// A mouse only sends pointerdown for the first held button. Listen for the
// physical shield press too, so it still parries during a held left click.
game.addEventListener('mousedown', (e) => {
  if (state !== 'play' || e.button !== 2) return
  e.preventDefault()
  sound.unlock()
  controls.parry = true
  pointerGuard = true
})
window.addEventListener('mouseup', (e) => {
  if (e.button === 2) pointerGuard = false
  if (e.button === 0) pointerFire = false
})
stage.onpointermove = (e) => {
  if (state === 'play' && view && e.pointerType !== 'touch') {
    mouse = { x: e.clientX, y: e.clientY }
    stage.classList.toggle('can-touch-ear', !!run && !!view.earAt(run, mouse.x, mouse.y))
  }
}
stage.onpointerdown = (e) => {
  if (state !== 'play') return
  if (e.pointerType === 'touch' && (e.target as HTMLElement).closest('.pin.finish.ready') && run?.canQueueExecution && run.opening) {
    e.preventDefault()
    controls.use = true
    return
  }
  if (e.button === 0 && view && run) {
    const side = view.earAt(run, e.clientX, e.clientY)
    if (side) {
      e.preventDefault()
      sound.unlock()
      run.finesse.perk(run, side)
      return
    }
  }
  if (e.pointerType === 'touch') return
  sound.unlock()
  stage.onpointermove!(e)
  if (e.button === 1) {
    e.preventDefault()
    controls.lock = true
  }
  if (e.button === 2 && e.pointerType !== 'mouse') {
    pointerGuard = true
    controls.parry = true
  }
  if (e.button === 0) {
    pointerFire = true
    controls.fire = true
  }
}
stage.addEventListener(
  'wheel',
  (e) => {
    if (state === 'play' && e.deltaY !== 0) {
      if (run?.duel.lock) controls.cycle = Math.sign(e.deltaY)
      else action('switch')
    }
  },
  { passive: true },
)
function releasePointer(e: PointerEvent) {
  const cancelled = e.type === 'pointercancel'
  if (e.pointerId === aimTouch?.id) clearAim()
  if (e.pointerId === stick) resetStick()
  if (e.pointerId === lightPointer) lightPointer = undefined
  if (e.pointerId === heavyPointer) heavyPointer = undefined
  if (e.pointerId === skillPointer) skillPointer = undefined
  if (e.pointerId === guardPointer || (e.pointerType !== 'touch' && (e.button === 2 || cancelled))) {
    pointerGuard = false
    guardPointer = undefined
    if (cancelled) guardTap = 0
  }
  if (e.pointerType !== 'touch' && (cancelled || e.button === 0)) pointerFire = false
}
window.addEventListener('pointerup', releasePointer)
window.addEventListener('pointercancel', releasePointer)
game.addEventListener('pointerdown', () => sound.unlock(), { once: true })
function freeze() {
  checkpoint()
  if (state === 'play' && run && !run.collapse && (run.locked || run.floor !== 0)) draw('pause')
  keys.clear()
  clearAim()
  guardTap = 0
  guardPointer = undefined
  pointerGuard = false
  lightPointer = heavyPointer = undefined
  skillPointer = undefined
  pointerFire = false
  controls = inputs()
  resetStick()
}
window.addEventListener('pagehide', checkpoint)
window.addEventListener('blur', freeze)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) freeze()
})
function frame(t: number) {
  let dt = Math.min(0.075, Math.max(0, (t - last) * 0.001))
  last = t
  const g = run
  if (state === 'passage' && g) {
    g.step(dt, controls)
    if (g.phase === 'passage') film(g)
    else {
      view?.render(g, 0, false)
      draw(g.phase)
    }
  } else if (state === 'spin' && g && g.spinTime < slotDuration) {
    g.spinStep(dt)
    turnReels(g)
  } else if (g && view && ['rest','forge','shop','smith','talk','ally'].includes(state) && !document.hidden) {
    // Keep the scene live at up to 30 fps without stepping the simulation
    // or rebuilding the menu and losing its focus/scroll position.
    campDelta += dt
    if (campDelta >= 1 / 30 - 0.0002) {
      g.campTime += campDelta
      view.render(g, campDelta, false)
      campDelta = 0
    }
  } else if (state === 'play' && g && view) {
    const inspect = g.finesse
    if (inspect.closeUp && inspect.still) {
      if (!inspect.stepPose) {
        performanceView?.update(g, touch, view.project(g.player, 1.77))
        requestAnimationFrame(frame)
        return
      }
      dt = 1 / 30
      inspect.stepPose = false
    }
    const has = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
    controls.move =
      stick !== undefined
        ? joy
        : {
            x: has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
            z: has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
          }
    controls.cursor = mouse && (!inspect.closeUp || pointerFire) ? view.cursor(mouse.x, mouse.y) : null
    const manual = aimTouch && (aimTouch.dx || aimTouch.dz) && !g.duel.lock ? aimTouch : undefined
    controls.direct = !!manual
    if (manual) controls.cursor = { x: g.player.x + manual.dx * 8, z: g.player.z + manual.dz * 8 }
    const pressing = keys.has('KeyJ') || lightPointer !== undefined
    const heavy =
      keys.has('KeyL') || keys.has('ShiftLeft') || keys.has('ShiftRight') || heavyPointer !== undefined
    controls.auto ||= pressing
    controls.heavy ||= heavy
    controls.guard = pointerGuard || guardTap > 0 || keys.has('KeyK')
    controls.skillHeld = keys.has('KeyF') || skillPointer !== undefined
    guardTap = Math.max(0, guardTap - dt)
    controls.fire ||= pointerFire
    const count = Math.max(1, Math.ceil(dt * 90))
    for (let i = 0; i < count; i++) {
      g.step(dt / count, controls)
      controls.parry =
        controls.drink =
        controls.shard =
        controls.dodge =
        controls.reload =
        controls.blast =
        controls.use =
          false
      controls.fire = pointerFire
      controls.auto = pressing
      controls.heavy = heavy
      controls.lock = false
      controls.cycle = 0
    }
    // Taps exist for the first substep only. Re-read held input next frame,
    // so releasing an attack cannot auto-aim for one extra simulation tick.
    controls.fire = controls.auto = controls.heavy = false
    {
      sound.score(g, rainHere(g.room))
      view.render(g, dt, settings.shake)
      cinematic(g)
      if (touch) {
        bearing.hidden = !manual || g.hp <= 0 || g.finesse.closeUp
        hud.classList.toggle('aiming',!bearing.hidden)
        if (manual) {
          const d = g.aim,
            t = view.project({ x: g.player.x + d.x * 2.54, z: g.player.z + d.z * 2.54 }, 0.81)
          bearing.style.left = t.x * 100 + '%'
          bearing.style.top = t.z * 100 + '%'
          bearing.style.transform =
            'translate(-50%,-50%) rotate(' + Math.atan2(d.z * Math.sin(pitch), d.x) + 'rad)'
        }
      }
      hudView.show(g)
      performanceView?.update(g, touch, view.project(g.player, 1.77))
      if (g.phase !== 'play') draw(g.phase)
    }
  }
  requestAnimationFrame(frame)
}
// A restored character may already be in a fight. Do not advance time or
// construct any characters until every playable pose can actually be drawn.
async function arrive() {
  const welcome = $('arrival'),
    track = $('arrival-track'),
    note = $('arrival-note')
  const jobs = [...castSheets, ...paintings, heroReady, armoryReady]
  let count = 0
  try {
    await Promise.all([
      castReady,
      paintedReady,
      ...jobs.map(async (job) => {
        await job
        track.style.width = (++count * 100) / jobs.length + '%'
      }),
    ])
    view = new Renderer(stage)
    await view.ready
    start()
    welcome.remove()
    game.inert = false
    requestAnimationFrame(frame)
  } catch (error) {
    console.error(error)
    note.textContent = '角色或场景未能载入'
    const again = document.createElement('button')
    again.textContent = '重新载入'
    again.style.cssText =
      'display:block;margin:18px auto 0;background:#34262a;border:1px solid #9d784a;color:#ffde9c;padding:10px 24px;cursor:pointer'
    again.onclick = () => location.reload()
    note.appendChild(again)
    again.focus()
  }
}
void arrive()
