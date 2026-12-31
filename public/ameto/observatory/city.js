import { localMinute } from '../light.js'

const key='ameto.observatory.city'
const library=document.body.dataset.room==='library'
const interval=15*60*1000
let city, report, clock, controller, searching, waiting=false
let due=0, offline=false
let repaint=()=>{}

export function weatherCode(n){
  if((n>=71 && n<=77) || n===85 || n===86)return 'snow'
  if(n>=50)return 'rain'
  return n>=2?'cloud':'sun'
}
function minutes(iso){
  if(!iso)return NaN
  const [h,m]=iso.split('T').at(-1).split(':').map(Number)
  return h*60+m
}
// Anchor the painted dawn and dusk at the city's actual sunrise and sunset.
// The displayed wall clock and the Pomodoro timer never use this mapped time.
export function lightMinute(value,sunrise,sunset){
  if(!(sunrise>0 && sunset>sunrise && sunset<1440))return value
  if(value<sunrise)return 360*value/sunrise
  if(value<sunset)return 360+720*(value-sunrise)/(sunset-sunrise)
  return 1080+360*(value-sunset)/(1440-sunset)
}
export function localSky(preview,manual){
  if(!clock || !report){
    const minute=preview??localMinute()
    return {minute,artTime:minute,weather:manual}
  }
  const time=Object.fromEntries(clock.formatToParts(new Date()).map(n=>[n.type,n.value]))
  const minute=preview??(+time.hour*60 + +time.minute + +time.second/60)
  const date=[time.year,time.month,time.day].join('-')
  const i=report.daily.time.indexOf(date)
  return {
    minute,date,weather:weatherCode(report.current.weather_code),
    artTime:lightMinute(minute,minutes(report.daily.sunrise[i]),minutes(report.daily.sunset[i])),
    city:city.name,
  }
}

async function json(url,signal){
  const response=await fetch(url,{signal,referrerPolicy:'no-referrer'})
  if(!response.ok)throw new Error('Weather data unavailable')
  return response.json()
}
function status(){
  const message=document.getElementById('city-report')
  if(!message)return
  message.textContent=city?city.name+' · '+(waiting?'正在同步天气…':offline?
    (report?'暂时离线，沿用上次数据':library?'同步失败，暂用本地时间':'同步失败，暂用本地时间和手动天气'):
    library?'跟随当地日出日落，天气仅在时钟旁显示':'按日出日落和天气变化，每 15 分钟更新'):''
  message.hidden=!city
  document.getElementById('city-leave').hidden=!city
  document.getElementById('city-toggle').textContent=city?'切换城市':library?'跟随城市时间':'跟随城市天气'
  const hint=document.getElementById('time-hint')
  hint.textContent='拖动预览光线，关闭后恢复'+(report?'城市时间。':'本地时间。')
  document.getElementById('realTime').textContent=report?'跟随城市时间':'跟随本地时间'
}
export async function checkCity(){
  if(!city || waiting || document.hidden || Date.now()<due)return
  waiting=true
  status()
  const request=new AbortController()
  controller=request
  const timeout=setTimeout(()=>request.abort(),10000)
  try{
    const params=new URLSearchParams({
      latitude:city.lat,longitude:city.lon,current:'weather_code',
      daily:'sunrise,sunset',timezone:'auto',forecast_days:2,
    })
    const data=await json('https://api.open-meteo.com/v1/forecast?'+params,request.signal)
    if(controller!==request)return
    if(!Number.isFinite(data.current?.weather_code)||!data.daily?.time?.length)throw Error('Invalid forecast')
    clock=new Intl.DateTimeFormat('en-GB',{
      timeZone:data.timezone,hourCycle:'h23',year:'numeric',month:'2-digit',
      day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',
    })
    report=data
    offline=false
  }catch{
    if(controller===request)offline=true
  }finally{
    clearTimeout(timeout)
    if(controller===request){
      due=Date.now()+(offline?60000:interval)
      waiting=false
      status()
      repaint()
    }
  }
}
function choose(next){
  controller?.abort()
  controller=null
  searching?.abort()
  city=next
  report=clock=null
  waiting=offline=false
  due=0
  try{
    if(city)localStorage.setItem(key,JSON.stringify(city))
    else localStorage.removeItem(key)
  }catch{ /* Private browsing still supports a one-session selection. */ }
  const form=document.getElementById('city-form')
  if(form)form.hidden=true
  status()
  repaint()
  if(city)checkCity()
}
export function manualWeather(){choose(null)}
export function initCity(onUpdate){
  repaint=onUpdate
  try{city=JSON.parse(localStorage.getItem(key))}catch{city=null}
  if(!city||!Number.isFinite(city.lat)||!Number.isFinite(city.lon))city=null
  window.addEventListener('online',()=>{due=0;checkCity()})
}

export function weatherSettings(panel){
  const btn=document.createElement('button')
  btn.id='city-toggle'
  btn.className='city-toggle'
  panel.querySelector('.extras').append(btn)
  const info=document.createElement('div')
  info.className='city-info'
  info.innerHTML=`
    <div class="row"><small id="city-report" role="status"></small><button id="city-leave" hidden>取消同步</button></div>
    <form id="city-form" hidden>
      <div class="entry"><input type="text" maxlength="48" placeholder="输入城市名" aria-label="输入城市名" required><button>查找</button></div>
      <small id="city-message" role="status"></small><div id="city-options"></div>
      <small>仅查询填写的城市，无需定位。选择后在此设备记住城市。${library?'取消同步后恢复本地时间。':'点上方天气可改回手动。'}</small>
    </form>
    <small id="city-source">天气数据由 <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> 提供</small>`
  panel.append(info)
  const form=info.querySelector('form')
  const field=form.querySelector('input')
  const results=form.querySelector('#city-options')
  const msg=form.querySelector('#city-message')
  btn.onclick=()=>{
    form.hidden=!form.hidden
    if(!form.hidden)field.focus()
  }
  info.querySelector('#city-leave').onclick=manualWeather
  form.onsubmit=async e=>{
    e.preventDefault()
    const name=field.value.trim()
    if(name.length<2){msg.textContent='请至少输入两个字。';return}
    results.replaceChildren()
    msg.textContent='查找中…'
    searching?.abort()
    const request=new AbortController()
    searching=request
    const timeout=setTimeout(()=>request.abort(),10000)
    try{
      const params=new URLSearchParams({name,count:4,language:'zh',format:'json'})
      const data=await json('https://geocoding-api.open-meteo.com/v1/search?'+params,request.signal)
      if(searching!==request||!form.isConnected)return
      msg.textContent=data.results?.length?'请选择城市':'没有找到这个城市，可以试试拼音。'
      for(const item of data.results??[]){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=[...new Set([item.name,item.admin1,item.country].filter(Boolean))].join(' · ')
        button.onclick=()=>choose({name:item.name,lat:+item.latitude.toFixed(2),lon:+item.longitude.toFixed(2)})
        results.append(button)
      }
      results.lastChild?.scrollIntoView({block:'nearest'})
    }catch{
      if(searching===request)msg.textContent='城市查询失败，可以稍后重试或选择手动天气。'
    }finally{clearTimeout(timeout)}
  }
  status()
}
