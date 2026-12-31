import {readingLight} from './reading-light.js'
import {lightAt} from './light.js'
import {icon} from './icons.js'
import {controls} from './observatory/readout.js'
import {checkCity,initCity,localSky} from './observatory/city.js'
import {weatherWindow} from './weather-window.js'
export {studyClock} from './study-clock.js'
export const title='Study with Me'
const $=id=>document.getElementById(id)
const film=$('library-film'), toggle=$('film-toggle')
const illuminate=readingLight(film)
const outside=weatherWindow()
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
let weather='sun',light,preview=null,enabled=true
let reduced=reduce.matches,blocked=false,failed=false
const moving=()=>enabled&&!reduced&&!document.hidden
export function weatherSettings(panel){
  outside.open(panel)
}
function playback(){
  const on=moving()&&!blocked&&!failed
  toggle.innerHTML=icon(failed?'reset':on?'pause':'play')
  toggle.disabled=reduced
  toggle.title=reduced?'系统已减弱动态效果':failed?'视频加载失败，点击重试':on?'暂停动画':'播放动画'
  toggle.setAttribute('aria-label',toggle.title)
  if(!on)film.pause()
  else if(film.paused)film.play().catch(err=>{
    if(err.name==='AbortError'||!moving()||failed)return
    blocked=true
    playback()
  })
  outside.motion(moving())
}
export function showScene(_place,_pace,motion){
  if(motion!==enabled){
    enabled=motion
    blocked=false
    playback()
  }
}
export function previewTime(t=null){
  preview=t
  updateLight()
}
export function weatherForLog(){
  return weather==='cloud'?'sun':weather
}
let last=''
export function updateLight(){
  checkCity()
  // Weather is a clock readout only. The room follows the local solar time.
  const sky=localSky(preview,'sun')
  weather=sky.weather
  const key=Math.floor(sky.artTime*6)
  if(key!==last){
    last=key
    light=lightAt(sky.artTime)
    illuminate(light,'sun')
    outside.update(light,'sun')
  }
  controls(sky,light,preview)
  outside.label(sky.city,$('forecast').textContent)
  const calendar=$('calendar')
  const date=sky.date || new Date().toLocaleDateString('sv-SE')
  if(calendar.dateTime!==date){
    calendar.dateTime=date
    calendar.textContent=date.replaceAll('-','.')+'  周'+'日一二三四五六'[new Date(date+'T12:00:00').getDay()]
  }
  return weather
}
export function toggleMotion(){
  if(failed||blocked){
    if(failed){
      film.removeAttribute('src')
      film.load()
      failed=false
    }
    blocked=false
    enabled=true
    playback()
    return true
  }
  return !enabled
}
reduce.addEventListener('change',e=>{reduced=e.matches;playback()})
document.addEventListener('visibilitychange',playback)
function showPoster(){
  failed=true
  playback()
}
// A failed <source> reports on that element instead of bubbling to <video>.
film.lastElementChild.addEventListener('error',showPoster)
film.addEventListener('error',()=>{
  if(!film.src&&film.currentSrc&&!film.currentSrc.endsWith('/study-hd.mp4')){
    film.src='./study-hd.mp4'
    playback()
  }else showPoster()
})
initCity(updateLight)
updateLight()
if(film.networkState===film.NETWORK_NO_SOURCE)showPoster()
else playback()
