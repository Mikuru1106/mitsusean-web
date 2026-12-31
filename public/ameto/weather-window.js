import {weatherSettings as citySettings} from './observatory/city.js'

// Prior window experiments saved a side or high window. Only restore a
// window if it was explicitly chosen after returning to the original film.
const storageKey='ameto.library.window.v2'
const $=id=>document.getElementById(id)
const views={none:'原书房',side:'桌边侧窗',high:'后墙高窗'}

export function weatherWindow(){
  const film=$('library-art'),frame=$('library-frame'),lamp=$('pendant')
  const canvas=$('ambience'),ctx=canvas.getContext('2d')
  let preference='none',view,compact=false,layoutKey='',caption='',condition=''
  let renderer,loading=false,unavailable=false,light,weather,moving=false
  let animation,last,elapsed=0,prior,fadeStart=null
  try{
    const saved=localStorage.getItem(storageKey)
    if(Object.hasOwn(views,saved))preference=saved
  }catch{}

  function draw(){
    renderer.draw(elapsed,light,weather)
    if(fadeStart!==null){
      const t=Math.min(1,(performance.now()-fadeStart)/650)
      if(t===1||!moving)fadeStart=null
      else{
        ctx.globalAlpha=1-t*t*(3-2*t)
        ctx.drawImage(prior,0,0)
        ctx.globalAlpha=1
      }
    }
  }
  const dynamic=()=>fadeStart!==null||weather==='rain'||weather==='snow'||(weather==='sun'&&light.night>.01)
  function animate(now){
    if(now-last>=15){
      elapsed+=Math.min((now-last)/1000,.08)
      last=now
      draw()
    }
    if(dynamic())animation=requestAnimationFrame(animate)
  }
  function refresh(){
    cancelAnimationFrame(animation)
    if(canvas.hidden||!renderer||!light)return
    draw()
    if(moving&&dynamic()){
      last=performance.now()
      animation=requestAnimationFrame(animate)
    }
  }

  function status(){
    const info=$('outside-label')
    if(info)info.textContent=unavailable&&view!=='none'?'窗景暂时无法加载，点选窗景可重试。':caption
  }
  function buttons(){
    const choices=$('window-choices')
    if(!choices)return
    for(const button of choices.children){
      button.hidden=button.dataset.window==='side'&&compact
      button.setAttribute('aria-pressed',String(button.dataset.window===view))
    }
  }

  function fit(){
    // A portrait crop removes the left wall. Keep the camera on the reader
    // and use the rear wall instead. The compact landscape clock also sits
    // in front of the left wall.
    const art=film.getBoundingClientRect()
    const bounds=frame.getBoundingClientRect()
    if(!art.width)return
    const offset=(bounds.left-art.left)*1440/art.width
    compact=offset>160||(bounds.width<=900&&bounds.width>bounds.height)
    view=compact&&preference==='side'?'high':preference
    canvas.dataset.window=view
    buttons()
    status()
    if(view==='none'){
      canvas.hidden=true
      layoutKey=''
      fadeStart=null
      cancelAnimationFrame(animation)
      return
    }
    if(!renderer){
      if(loading)return
      loading=true
      import('./window-frame.js').then(({roomWindow})=>roomWindow(canvas,lamp)).then(result=>{
        renderer=result
        unavailable=false
        loading=false
        fit()
      },()=>{
        loading=false
        unavailable=true
        canvas.hidden=true
        status()
        window.addEventListener('online',fit,{once:true})
      })
      return
    }
    const scale=Math.min(2,Math.max(1,Math.ceil(devicePixelRatio*art.width/720)/2))
    const key=[view,scale,lamp.style.cssText,lamp.naturalWidth].join('/')
    if(layoutKey===key)return
    layoutKey=key
    fadeStart=null
    renderer.layout(view,scale)
    if(light)renderer.expose(light,weather)
    canvas.hidden=false
    refresh()
  }

  function open(panel){
    const options=document.createElement('div')
    options.className='window-setting'
    options.innerHTML=`<span>窗景</span>
      <div id="window-choices" role="group" aria-label="书房窗景"></div>
      <span id="outside-label" role="status"></span>`
    panel.prepend(options)
    status()
    for(const [id,name] of Object.entries(views)){
      const btn=document.createElement('button')
      btn.type='button'
      btn.dataset.window=id
      btn.textContent=name
      btn.onclick=()=>{
        if(id===view&&!unavailable)return
        preference=compact&&id==='high'?'side':id
        try{localStorage.setItem(storageKey,preference)}catch{}
        fit()
      }
      $('window-choices').append(btn)
    }
    buttons()
    citySettings(panel)
  }

  function label(city,description){
    const next=city?city+' · '+description:''
    if(next===caption&&description===condition)return
    caption=next
    condition=description
    $('weather').setAttribute('aria-label','光线与时间'+(next?'，'+next:''))
    status()
  }

  function update(nextLight,nextWeather){
    // The distant skyline shifts by a fraction of a pixel per minute.
    // Keep the animation clock independent of these slower repaints.
    if(light&&weather===nextWeather&&Math.floor(light.hour*60)===Math.floor(nextLight.hour*60))return
    if(light&&!canvas.hidden&&moving&&(weather!==nextWeather||Math.abs(nextLight.hour-light.hour)>.5)){
      prior??=document.createElement('canvas')
      prior.width=canvas.width
      prior.height=canvas.height
      prior.getContext('2d').drawImage(canvas,0,0)
      fadeStart=performance.now()
    }
    light=nextLight
    weather=nextWeather
    if(renderer&&!canvas.hidden){
      renderer.expose(light,weather)
      refresh()
    }
  }

  lamp.addEventListener('load',fit)
  const size=new ResizeObserver(fit)
  size.observe(frame)
  size.observe(film)
  fit()
  return {open,label,update,motion(on){moving=on;refresh()}}
}
