import {hhmm} from '../light.js'
import {icon} from '../icons.js'

const $=id=>document.getElementById(id)
const labels={sun:'晴天',snow:'落雪',rain:'下雨',cloud:'多云'}
export function controls(sky,light,preview){
  const {city,weather,minute}=sky
  const reading=hhmm(minute)
  const clock=$('clock')
  if(clock.textContent!==reading)clock.textContent=clock.dateTime=reading
  const label=labels[weather]
  const forecast=$('forecast')
  const clearIcon=light.night>.5?'moon':light.dusk>.4?'sun':'noon'
  const glyph=weather==='sun'?clearIcon:weather
  if(forecast.dataset.glyph!==glyph){
    forecast.dataset.glyph=glyph
    const cloud='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19a5 5 0 0 1-1-10 6 6 0 0 1 11.7-1.2A5.6 5.6 0 1 1 18 19Z"/></svg>'
    forecast.innerHTML=(weather==='cloud'?cloud:icon(glyph))+label
  }
  $('weather').title=(city?city+' · ':'')+label+' · '+reading
  if(!$('sunDial'))return
  const caption=reading+' · '+light.phase
  if($('lightLabel').textContent!==caption)$('lightLabel').textContent=caption
  $('sunDial').value=Math.floor(minute)
  $('realTime').disabled=preview===null
  for(const button of document.querySelectorAll('.weather button')){
    button.setAttribute('aria-pressed',String(!city&&button.textContent===label))
  }
}
