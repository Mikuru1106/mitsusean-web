import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const limits={rounds:12,focus:120,rest:60,long:90}
const names={focus:'专注',rest:'短休息',long:'长休息'}

export function studyClock(state,save,render){
  const dial=document.querySelector('.dial')
  let breakKey='rest'
  function change(key,n){
    if(state.end || state.mode!=='focus' || state.left!==state.focus*60000)return
    const value=Math.max(1,Math.min(limits[key],Math.round(n)))
    if(!Number.isFinite(value)||state[key]===value)return
    state[key]=value
    if(key==='focus')state.left=value*60000
    save()
    render()
  }
  function column(type){
    const key=()=>type==='focus'?'focus':breakKey
    const box=document.createElement('div')
    box.className='stepper'
    box.innerHTML=`<button>${icon('down')}</button>
      <input inputmode="numeric" type="number" min="1" step="1" required>
      <button>${icon('down')}</button>`
    $('quick').querySelector('.quick-fields').append(box)
    const input=box.querySelector('input')
    const [up,down]=box.querySelectorAll('button')
    up.onclick=()=>change(key(),state[key()]+1)
    down.onclick=()=>change(key(),state[key()]-1)
    input.onfocus=()=>input.select()
    input.onchange=()=>{
      change(key(),input.valueAsNumber)
      input.value=state[key()]
    }
    input.onkeydown=e=>{
      if(e.key==='Escape')input.value=state[key()]
      if(e.key==='Escape'||e.key==='Enter'){
        e.preventDefault()
        input.blur()
      }
    }
    return ()=>{
      const name=names[key()]
      const minutes=state[key()]
      input.max=limits[key()]
      if(input!==document.activeElement)input.value=minutes
      input.setAttribute('aria-label',name+'分钟')
      up.disabled=minutes>=limits[key()]
      down.disabled=minutes<=1
      up.setAttribute('aria-label','增加一分钟'+name)
      down.setAttribute('aria-label','减少一分钟'+name)
    }
  }
  $('fewer').onclick=()=>change('rounds',state.rounds-1)
  $('more').onclick=()=>change('rounds',state.rounds+1)
  const fields=[column('focus'),column('break')]

  function show(phase,count){
    const setup=phase==='focus' && !state.end && state.left===state.focus*60000
    dial.classList.toggle('setup',setup)
    $('quick').hidden=!setup
    const index=phase==='focus'?count+1:Math.max(1,count)
    $('rounds').dataset.index=index+' / '+state.rounds
    const started=!!state.end||state.left!==state[phase]*60000
    const status=phase==='focus'?'专注':names[phase]
    $('period-name').textContent=started?(state.end?status+'中':'已暂停'):status
    if(!setup)return
    breakKey=index===state.rounds?'long':'rest'
    $('cycles').textContent=state.rounds+' 轮'
    $('fewer').disabled=state.rounds<=1
    $('more').disabled=state.rounds>=limits.rounds
    $('break-caption').textContent=names[breakKey]
    for(const update of fields)update()
  }
  return {show}
}
