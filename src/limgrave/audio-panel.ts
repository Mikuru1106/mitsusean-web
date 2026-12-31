import { themes, type Theme } from './music-slots'
import type { GameAudio, audioDefaults } from './sound'
import './audio.css'

let area: Theme = 'hall'
export const releaseControls = {
  pullStart: ['起点偏移', 800, 5, 'ms'],
  pullGain: ['抽刃增益', 180, 1, '%'],
  pullTail: ['保留尾音', 3200, 20, 'ms'],
} as const
export function pullOptions(settings: typeof audioDefaults) {
  return Object.entries(releaseControls).map(([id, [name, max, step, unit]]) => {
    const v = settings[id as keyof typeof releaseControls]
    return `<label>${name}<input type="range" min="${id === 'pullTail' ? 80 : 0}" max="${max}" step="${step}" data-setting="${id}" value="${v}"><output>${v} ${unit}</output></label>`
  }).join('')
}

export const scorePanel = `<details class="local-score">
   <summary>分区配乐　<small>本地替换</small></summary>
   <fieldset>
     <div class="call-select"><select id="score-select" aria-label="区域与首领乐段"></select><span id="score-status" role="status"></span></div>
     <div><button id="sample-score">试听</button><button id="open-score">选本地配乐</button><button id="reset-score">恢复默认</button></div>
     <input type="file" accept="audio/*,.wav,.mp3,.ogg" hidden id="score-file">
     <small>每段最多 10 分钟、20 MB。仅保存在此浏览器，未替换的区域沿用内置配乐。</small>
   </fieldset>
 </details>`

export function bindScorePanel(menu: HTMLElement, sound: GameAudio, settings: { music: number; muted: boolean }) {
  const panel = menu.querySelector<HTMLDetailsElement>('.local-score')!
  const list = panel.querySelector('fieldset')!
  const fileInput = panel.querySelector('input')!
  const select = panel.querySelector('select')!
  const status = panel.querySelector('span')!
  function refresh() {
    select.innerHTML = themes.map(([id, name]) =>
      '<option value="' + id + '">' + (sound.scoreSlots?.has(id) ? '✓ ' : '') + name + '</option>').join('')
    select.value = area
    status.textContent = sound.scoreSlots?.label(area) ?? '内置配乐'
  }
  async function change(file?: File) {
    list.disabled = true
    status.textContent = '正在读取…'
    try {
      const label = await sound.changeMusic(area, file)
      refresh()
      status.textContent = label
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : '读取失败'
    } finally {
      list.disabled = false
    }
  }
  panel.addEventListener('toggle', () => {
    if (panel.open) panel.scrollIntoView({ block: 'nearest' })
    else sound.stopPreview()
  })
  panel.querySelector<HTMLButtonElement>('#open-score')!.onclick = () => fileInput.click()
  panel.querySelector<HTMLButtonElement>('#reset-score')!.onclick = () => void change()
  panel.querySelector<HTMLButtonElement>('#sample-score')!.onclick = () => {
    if (settings.muted || !settings.music) status.textContent = '请先开启背景音乐'
    else {
      refresh()
      void sound.auditionMusic(area)
    }
  }
  fileInput.onchange = () => {
    const file = fileInput.files?.[0]
    if (file) void change(file)
    fileInput.value = ''
  }
  select.onchange = () => {
    sound.stopPreview()
    area = select.value as Theme
    refresh()
  }
  refresh()
  void sound.scoreSlots?.ready.then(refresh)
}
