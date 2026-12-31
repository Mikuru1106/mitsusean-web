import { localMinute, hhmm, lightAt } from './light.js'
import { focusControls } from './focus-controls.js'
import { icon } from './icons.js'
import { createPlayer, chime, unlockAudio } from './sound.js'

const library=document.body.dataset.room==='library'
const observatory=document.body.dataset.room==='observatory'
const classic=!library&&!observatory
const scene=library ? await import('./library.js') :
  observatory ? await import('./observatory/scene.js') : await import('./scene.js')
const {showScene,updateLight,previewTime}=scene
const $ = id=>document.getElementById(id)
const key='ameto.study.1'
// 草稿留在各自的标签页，提交后才进入跨页共享的任务列表。
const draftKey=key+'.taskDraft'
let taskDraft='',resumeTasks=false
try{taskDraft=sessionStorage.getItem(draftKey)||''}catch{ /* 仍可在本页保留 */ }
function setDraft(value){
  taskDraft=value
  try{
    if(value)sessionStorage.setItem(draftKey,value)
    else sessionStorage.removeItem(draftKey)
  }catch{ /* 仍可在本页保留 */ }
}
const dialog=document.querySelector('dialog')
const panel=$('panel')
const autoHide=focusControls(dialog)
const places={
  sun:['晴天','海风来信','今天的海很亮。电车开过的时候，车窗把阳光一格一格送到了我们的书桌上。'],
  rain:['下雨','雨中的慢车','窗户上有两颗雨滴在比赛。左边那颗快到终点，又等了等右边的。'],
  snow:['落雪','白色的小镇','屋顶都变白了。小猫睡在窗台上，像一小块舍不得化的雪。'],
}
const chats=[
  ['刚刚那班车经过的时候，猫耳朵动了一下。','它在等谁？','可能是傍晚送鱼来的那班车吧。','让我摸摸它','轻一点哦。它醒了会先看看你。'],
  ['我在给窗边的小猫做个网页。要加点什么？','让它追着光斑跑','好呀，等太阳出来，我就试试。','让它在键盘上睡觉','那今天的代码就交给它来敲啦。'],
  ['我给这本手帐留了一页空白。要放点什么呢？','一张车票','就放来雨灯町的那张吧。你还记得第一次来时的天气吗？','一片落叶','夹在书里，等下次翻到这一页，应该已经压平了。'],
  ['休息的时候要不要一起出去走走？','沿着海堤走吧','好呀，走到灯塔就回来。','想去车站','我也想去。那边有一台卖橘子汽水的机器。']
]
const day=ms=>new Date(ms).toLocaleDateString('sv-SE')
const pad=n=>String(n).padStart(2,'0')
const drinks=[
  ['橘子汽水','#ff9856','我喜欢开罐那声轻响，好像给今天画了个句号。'],
  ['抹茶牛奶','#85c19e','先摇三下。上次我忘了，最后一口全是抹茶！'],
  ['热可可','#bf8077','先捧在手心里暖一会儿。窗边的风有点凉。'],
]
const state={focus:25,rest:5,long:15,rounds:4,mode:'focus',place:'sun',motion:true,autoHide:true,end:0,left:1500000,tasks:[],log:[],conversation:0,track:0,vol:34,rainVol:40,drinks:[]}
try { Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}')) } catch { /* local mode */ }
let tipTimer,view='',answer='',question=0
function notice(text){
  $('notice').textContent=text
  $('notice').hidden=false
  clearTimeout(tipTimer)
  tipTimer=setTimeout(()=>$('notice').hidden=true,3600)
}
function save(){
  try {localStorage.setItem(key,JSON.stringify(state))}
  catch {notice('本次进度只能保存在当前页面。')}
}
const music=createPlayer(state,save,notice)
const period=()=>state.mode==='rest'&&state.longBreak?'long':state.mode
const duration=()=>state[period()]*60000
function entriesOn(at=Date.now()){
  const date=new Date(at)
  const midnight=date.setHours(0,0,0,0)
  const tomorrow=date.setDate(date.getDate()+1)
  return state.log.filter(e=>e.at>=midnight&&e.at<tomorrow)
}
let newDay
const picker=$('period-picker')
const face=library?scene.studyClock(state,save,render):null
function updateModes(){
  for(const btn of document.querySelectorAll('[data-period]')){
    const selected=btn.dataset.period===period()
    btn.setAttribute('aria-pressed',String(selected))
    btn.querySelector('time').textContent=pad(state[btn.dataset.period])+':00'
    if(selected)$('period-name').textContent=btn.firstChild.textContent
  }
  const today=entriesOn()
  newDay=new Date().setHours(24,0,0,0)
  $('today').textContent='今日专注 '+today.reduce((s,e)=>s+e.minutes,0)+' 分钟'
  $('daily').title=$('today').textContent+' · 查看记录'
  const count=today.length%state.rounds||(!today.length||state.mode==='focus'?0:state.rounds)
  const rounds=$('rounds')
  if(rounds.childElementCount!==state.rounds){
    rounds.replaceChildren(...Array.from({length:state.rounds},()=>document.createElement('i')))
  }
  rounds.title='本组已完成 '+count+' / '+state.rounds+' 轮，点击设置'
  rounds.setAttribute('aria-label',rounds.title)
  Array.from(rounds.children).forEach((dot,i)=>{
    dot.classList.toggle('filled',i<count)
    dot.classList.toggle('current',i===count && state.mode==='focus')
  })
  face.show(period(),count)
}
const task=()=>state.tasks.find(item=>!item.done)?.title
const active=()=>!!state.end || state.left!==duration()
function greeting(){
  if(state.mode==='rest')return '手停一会儿吧，要不要聊两句？'
  if(state.end)return '我也开始敲代码啦，等会儿见。'
  if(active())return '代码存好啦，歇一会儿吧。'
  if(state.place==='snow')return '看，海那边也开始飘雪了。'
  if(state.place==='rain')return '雨声和键盘声，听起来还挺搭的。'
  const hour=new Date().getHours()
  if(hour<5 || hour>=23)return '还没睡呀？这段跑通我就去休息。'
  if(hour<9)return '早呀，刚泡了茶。要来一杯吗？'
  if(hour>=16 && hour<19)return '快看，晚霞把键盘都染成橘色了。'
  if(hour>=19)return '灯开好了，靠窗的位置留给你。'
  return state.log.length?'老位置，今天也给你留着。':'你来啦。今天想一起学点什么？'
}
function render(){
  const study=state.mode==='focus'
  const live=state.end!==0
  const next=study?'专注':'休息'
  if(library)updateModes()
  else $('phase').innerHTML=next+' · '+state[period()]+' 分钟 '+icon('down')
  const label=(live?'暂停':active()?'继续':'开始')+next
  $('start').innerHTML=icon(live?'pause':'play')+(library?'<span class="sr-only">'+label+'</span>':label)
  $('start').title=label
  if(classic)$('forecast').innerHTML=icon(state.place)+places[state.place][0]
  $('task').innerHTML=icon(library?'tasks':'code')+'<span></span>'
  $('task').lastChild.textContent=task() || (library?'添加本轮任务':'这次想做什么？')
  if(library)$('task').hidden=!task()
  if(classic)$('line').textContent=greeting()
  // Opening a conversation leaves the coding posture and pace alone.
  const pace=!study ? 0 : live ? 1 : active() ? 0 : .68
  autoHide(state.autoHide && (library || (study && live)))
  showScene(state.place,pace,state.motion)
  updateTime()
}
let previousEnd,previousMs
function updateTime(){
  const now=Date.now()
  // Moving the system clock backwards must not add minutes to a running round.
  const ceiling=previousEnd===state.end?previousMs:state.left
  if(state.end && state.end-now>ceiling){
    state.end=now+ceiling
    save()
  }
  if(library && now>=newDay)updateModes()
  const ms=Math.max(0,state.end?state.end-now:state.left)
  previousEnd=state.end
  previousMs=ms
  const left=Math.ceil(ms/1000)
  const display=library
    ?pad(Math.floor(left/3600))+':'+pad(Math.floor(left/60)%60)+':'+pad(left%60)
    :pad(Math.floor(left/60))+':'+pad(left%60)
  if($('time').textContent!==display)$('time').textContent=display
  const remaining=Math.min(1,ms/duration())
  if(library){
    $('time').classList.toggle('wide-time',display.length>5)
    $('elapsed').style.strokeDashoffset=remaining
    $('tip').style.transform='rotate('+((1-remaining)*360)+'deg)'
  }else{
    if($('mini-time').textContent!==display)$('mini-time').textContent=display
    $('elapsed').style.strokeDashoffset=remaining
  }
  if($('wake').firstChild.textContent!==display)$('wake').firstChild.textContent=display
  if(classic && !state.end && $('line').textContent!==greeting())$('line').textContent=greeting()
  updateLight()
  const title=display+' · '+(classic?'雨灯町':scene.title)
  if(document.title!==title)document.title=title
}
function tick(){
  if(state.end && Date.now()>=state.end){
    const study=state.mode==='focus'
    if(study){
      state.log.push({at:state.end,minutes:state.focus,place:scene.weatherForLog?.()??state.place,task:task()||'自由自习'})
    }
    const completed=library&&study?entriesOn(state.end).length:0
    state.longBreak=completed>0 && completed%state.rounds===0
    state.mode=study?'rest':'focus'
    state.left=duration()
    state.end=0

    save()
    document.body.classList.remove('quiet')
    chime()
    if(study){
      resumeTasks=dialog.open && view==='tasks' && !!taskDraft
      openView('reward')
    }else{
      if(view!=='tasks')dialog.close()
      notice('休息结束，准备好再开始下一轮。')
    }
    render()
  } else updateTime()
}
$('start').onclick=()=>{
  if(state.end && state.end<=Date.now()) return tick()
  unlockAudio()
  if(state.end){
    state.left=Math.max(1,state.end-Date.now())
    state.end=0
  }else state.end=Date.now()+state.left

  save()
  render()
}
function reset(mode,longBreak=state.longBreak){
  if(active() && !confirm('结束当前计时？未完成的时间不会计入记录。'))return false
  state.mode=mode
  state.longBreak=mode==='rest' && !!longBreak
  state.end=0
  state.left=duration()

  return true
}
$('reset').onclick=()=>{if(reset(state.mode)){save();render()}}
if(library){
  function closePicker(){
    if(!picker.open)return
    picker.open=false
    picker.querySelector('summary').focus({preventScroll:true})
  }
  document.addEventListener('pointerdown',e=>{if(!picker.contains(e.target))picker.open=false})
  document.addEventListener('focusin',e=>{if(!picker.contains(e.target))picker.open=false})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePicker()})
  function switchTo(target){
    closePicker()
    if(target===period()||!reset(target==='focus'?'focus':'rest',target==='long'))return
    save()
    render()
  }
  for(const btn of document.querySelectorAll('[data-period]'))btn.onclick=()=>switchTo(btn.dataset.period)
  $('skip').onclick=()=>switchTo(state.mode==='focus'?'rest':'focus')
  $('film-toggle').onclick=()=>{state.motion=scene.toggleMotion();save();render()}
  document.addEventListener('keydown',e=>{
    if(e.code!=='Space'||e.repeat||dialog.open||document.body.matches('.quiet,[data-idle]')||e.defaultPrevented||
      e.target.closest('button,input,a,select,textarea,summary'))return
    e.preventDefault()
    $('start').click()
  })
}
function button(text,action,cls='wide'){
  const b=document.createElement('button')
  b.className=cls
  b.textContent=text
  b.onclick=action
  return b
}
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)')
function syncMotionOption(){
  if(!$('motion'))return
  $('motion').checked=state.motion && !motionQuery.matches
  $('motion').disabled=motionQuery.matches
  $('motion-reduced').hidden=!motionQuery.matches
}
motionQuery.addEventListener('change',syncMotionOption)
function renderTaskRows(){
  // 只更新已提交的行，避免打断输入法、光标和选区。
  panel.querySelectorAll('div.entry').forEach(row=>row.remove())
  const commit=()=>{save();renderTaskRows();render()}
  state.tasks.forEach((item,i)=>{
    const row=document.createElement('div')
    row.className='entry'
    const check=document.createElement('input')
    check.type='checkbox'
    check.checked=item.done
    check.setAttribute('aria-label','完成 '+item.title)
    check.onchange=()=>{item.done=check.checked;commit()}
    const remove=button('×',()=>{state.tasks.splice(i,1);commit()},'')
    remove.setAttribute('aria-label','删除 '+item.title)
    row.append(check,button(item.title,()=>{
      state.tasks.splice(i,1)
      state.tasks.unshift(item)
      commit()
    },item.done?'done':''),remove)
    panel.append(row)
  })
}
function openView(name){
  if(view==='scenes' && name!=='scenes')previewTime()
  view=name
  dialog.dataset.page=name
  const titles={settings:'计时设置',tasks:'今日清单',sound:'窗边电台',scenes:'窗外光景',companion:'伴学画面',journal:'陪伴手帐',talk:'小满',reward:'专注完成',vending:'街角自动售货机'}
  if(library){titles.sound='音量与雨声';titles.playlist='音乐列表';titles.scenes='光线与时间'}
  $('heading').textContent=!classic && name==='journal'?'专注记录':titles[name]
  panel.replaceChildren()
  if(name==='settings'){
    panel.innerHTML='<div class="choice"></div><form><label class="row">专注分钟<input type="number" min="1" max="120" required></label><label class="row">休息分钟<input type="number" min="1" max="60" required></label><label class="row hide-option">专注时自动隐藏控件<input type="checkbox" id="auto-hide"></label><small>静置 3 秒后只显示倒计时。移动鼠标或轻触画面即可恢复。</small><button class="primary">保存</button></form>'
    const [f,r]=panel.querySelectorAll('input')
    if(library){
      r.closest('label').firstChild.textContent='短休息分钟'
      r.closest('label').insertAdjacentHTML('afterend',`
        <label class="row">长休息分钟<input id="long-rest" type="number" min="1" max="90" required></label>
        <label class="row">每组专注轮数<input id="cycle-size" type="number" min="1" max="12" required></label>
        <small>每组专注结束后进入长休息。</small>`)
      const option=$('auto-hide').parentElement
      option.firstChild.textContent='自动隐藏控件'
      option.nextElementSibling.textContent='静置 3 秒收起，移动鼠标或轻触画面唤回。'
      $('cycle-size').value=state.rounds
      $('long-rest').value=state.long||15
      panel.insertAdjacentHTML('beforeend','<div class="other-rooms"><a href="./bay.html">雨灯町</a><a href="./observatory.html">星见台</a><a href="./observatory.html?scene=station">海湾站</a></div>')
    }
    f.value=state.focus
    r.value=state.rest
    for(const n of [15,25,50,90]) panel.firstChild.append(button(n+' 分',()=>{f.value=n},''))
    $('auto-hide').checked=state.autoHide
    panel.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      const times={
        focus:Number(f.value),rest:Number(r.value),
        long:library?Number($('long-rest').value):state.long
      }
      const changed=times[period()]!==state[period()]
      if(changed&&!reset(state.mode))return
      Object.assign(state,times)
      state.autoHide=$('auto-hide').checked
      if(library)state.rounds=Number($('cycle-size').value)
      if(changed)state.left=duration()
      done()
    }
    const other=state.mode==='focus'?'rest':'focus'
    if(!library)panel.append(button(other==='rest'?'切换到休息':'跳过休息，继续专注',()=>{if(reset(other))done()}))
  }
  if(name==='tasks'){
    panel.innerHTML='<small>第一项未完成的任务会显示在自习室里，点任务名可置顶。</small><form class="entry"><input type="text" placeholder="例如，调试首页动画" maxlength="60" aria-label="新任务" required><button>添加</button></form>'
    const input=panel.querySelector('input')
    input.value=taskDraft
    input.oninput=()=>setDraft(input.value)
    panel.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      const title=input.value.trim()
      if(!title)return
      state.tasks.push({title,done:false})
      input.value=''
      setDraft('')
      save()
      renderTaskRows()
      render()
      input.focus()
    }
    renderTaskRows()
  }
  if(observatory && name==='companion')scene.companionSettings(panel)
  if(name==='scenes'){
    const minute=localMinute()
    panel.innerHTML=`
      ${library?'':'<div class="choice weather"></div>'}
      <div class="row lightHead">
        <output id="lightLabel" for="sunDial">${hhmm(minute)} · ${lightAt(minute).phase}</output>
        <button id="realTime" disabled>跟随本地时间</button>
      </div>
      <input id="sunDial" type="range" min="0" max="1439" value="${Math.floor(minute)}" aria-label="预览一天中的光照">
      <div class="row times"></div>
      <small id="time-hint">拖动预览光线，关闭后恢复本地时间。</small>
      <div class="row extras"><label><input type="checkbox" id="motion">场景动画<span id="motion-reduced" hidden>（系统已减弱）</span></label>${!classic?'':'<button id="pet">摸摸猫</button>'}</div>`
    const weather=panel.querySelector('.weather')
    if(weather)for(const [id,[title]] of Object.entries(places)){
      const card=button('',()=>{
        scene.manualWeather?.()
        state.place=id
        for(const item of weather.children) item.setAttribute('aria-pressed',String(item===card))
        save()
        render()
      },'card')
      card.innerHTML=icon(id)+title
      card.setAttribute('aria-pressed',String(state.place===id))
      weather.append(card)
    }
    const nightHour=library?23:22
    for(const [hour,name] of [[6,'晨曦'],[12,'正午'],[17,'傍晚'],[nightHour,'深夜']]){
      panel.querySelector('.times').append(button(name,()=>previewTime(hour*60),''))
    }
    $('sunDial').oninput=e=>previewTime(Number(e.target.value))
    $('realTime').onclick=()=>previewTime()
    syncMotionOption()
    $('motion').onchange=e=>{state.motion=e.target.checked;save();render()}
    if(!classic)scene.weatherSettings(panel)
    else $('pet').onclick=()=>{dialog.close();scene.wakeCat()}
  }
  if(name==='sound')music.open(panel)
  if(library&&name==='playlist')music.openPlaylist(panel)
  if(name==='vending'){
    const balance=state.log.length-state.drinks.length
    panel.innerHTML='<small>每轮专注获得 1 枚代币 · 余 '+balance+' 枚</small><p>“我请你找座位，你来挑饮料吧。”</p>'
    const shelf=document.createElement('div')
    shelf.className='shelf'
    drinks.forEach(([title,color,reply],index)=>{
      const can=button('',()=>{
        if(state.log.length<=state.drinks.length)return
        state.drinks.push(index)
        save()
        chime()
        panel.innerHTML='<h3>收到 '+title+'</h3><p>小满：“'+reply+'”</p>'
        panel.append(button('打开手帐',()=>openView('journal')),button('回到座位',()=>dialog.close(),'primary'))
      },'can')
      can.style.setProperty('--drink',color)
      can.innerHTML='<i>✦</i>'+title+'<small>1 枚</small>'
      can.disabled=balance<1
      shelf.append(can)
    })
    panel.append(shelf,button('返回手帐',()=>openView('journal')))
  }
  if(name==='journal'){
    const today=entriesOn()
    const sum=entries=>entries.reduce((s,e)=>s+e.minutes,0)
    if(!classic){
      panel.innerHTML='<p>今天专注了 '+sum(today)+' 分钟</p><small>累计 '+sum(state.log)+' 分钟 · 共 '+state.log.length+' 次</small>'
    }else{
      const cards=new Set(state.log.map(e=>e.place))
      panel.innerHTML='<p>今日 '+sum(today)+' 分钟　·　累计 '+sum(state.log)+' 分钟</p><small>一起自习 '+state.log.length+' 次　·　进度保存在本机</small><h3>窗景明信片　'+cards.size+' / 3</h3>'
      for(const [id,[title,caption,text]] of Object.entries(places)){
        const a=document.createElement('article')
        a.innerHTML=cards.has(id)?'<b>'+caption+'</b><p>'+text+'</p>':'<small>未收到 · 在「'+title+'」完成一轮专注</small>'
        panel.append(a)
      }
      panel.insertAdjacentHTML('beforeend','<h3>饮料收藏　'+new Set(state.drinks).size+' / 3</h3><small>'+drinks.map(([title],i)=>title+' × '+state.drinks.filter(id=>id===i).length).join('　')+'</small>')
      panel.append(button('街角自动售货机 · '+(state.log.length-state.drinks.length)+' 枚代币',()=>openView('vending')))
    }
    panel.insertAdjacentHTML('beforeend','<h3>最近的自习</h3>')
    if(!classic&&!state.log.length)panel.insertAdjacentHTML('beforeend','<small>完成第一轮专注后，记录会出现在这里。</small>')
    for(const entry of state.log.slice(-10).reverse()){
      const a=document.createElement('article')
      a.textContent=day(entry.at)+'　'+entry.minutes+' 分钟 · '+entry.task
      panel.append(a)
    }
  }
  if(name==='reward'){
    const e=state.log.at(-1)
    if(!classic){
      panel.innerHTML='<p>完成了 '+e.minutes+' 分钟专注，休息一下吧。</p>'
      panel.append(button('查看记录',()=>openView('journal')))
    }else{
      const first=state.log.filter(row=>row.place===e.place).length===1
      panel.innerHTML='<p>一起专注了 '+e.minutes+' 分钟。'+(first?'小满留给你一张明信片。':'这次的时间也记在手帐里了。')+'</p>'
      if(first)panel.insertAdjacentHTML('beforeend','<h3>✦ '+places[e.place][1]+'</h3><p>'+places[e.place][2]+'</p>')
      panel.append(button('聊一会儿',talk),button('去挑饮料 · 代币 +1',()=>openView('vending')))
    }
    panel.append(button((state.longBreak?'开始长休息 · ':'开始休息 · ')+state[period()]+' 分钟',()=>{
      resumeTasks=false
      dialog.close()
      if(state.mode==='rest'&&!state.end)$('start').click()
    },'primary'))
  }
  if(name==='talk'){
    const q=chats[question]
    panel.innerHTML='<p>'+(answer||q[0])+'</p>'
    if(!answer)for(const i of [1,3])panel.append(button(q[i],()=>{
      answer=q[i+1]
      state.conversation++
      save()
      openView('talk')
    }))
    else if(question===0 && answer===q[4]) panel.append(button('摸摸猫',()=>{dialog.close();scene.wakeCat()},'primary'))
    else panel.append(button('回到座位',()=>dialog.close(),'primary'))
  }
  if(!dialog.open)dialog.showModal()
  render()
}
function talk(){
  question=state.conversation%Math.min(chats.length,2+state.log.length)
  answer=''
  openView('talk')
}
function done(){save();dialog.close();render()}
document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>openView(el.dataset.view))
if(classic){
  $('person').onclick=$('greet').onclick=talk
  $('cat').onclick=scene.wakeCat
}
$('close').onclick=()=>dialog.close()
dialog.onclick=e=>{
  const box=dialog.getBoundingClientRect()
  if(e.detail && (e.clientX<box.left||e.clientY<box.top||e.clientX>box.right||e.clientY>box.bottom))dialog.close()
}
dialog.onclose=()=>{
  if(dialog.open)return
  const restore=resumeTasks && view==='reward'
  resumeTasks=false
  if(restore){
    openView('tasks')
    panel.querySelector('input').focus()
    return
  }
  if(view==='scenes') previewTime()
  view=''
  render()
}
$('zen').onclick=()=>document.body.classList.add('quiet')
$('wake').onclick=()=>document.body.classList.remove('quiet')
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('quiet')})
$('full').hidden=!document.fullscreenEnabled
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.addEventListener('visibilitychange',tick)
window.addEventListener('pageshow',tick)
window.addEventListener('storage',e=>{
  if(e.key!==key || !e.newValue)return
  const next=JSON.parse(e.newValue)
  const tasksChanged=JSON.stringify(next.tasks)!==JSON.stringify(state.tasks)
  // 未变的任务沿用原对象，以免已打开清单的按钮操作到旧数据。
  if(!tasksChanged)delete next.tasks
  Object.assign(state,next)
  music.sync()
  if(dialog.open && view==='tasks' && tasksChanged)renderTaskRows()
  render()
})
render()
tick()
if(observatory){
  function openCompanion(){
    if(location.hash!=='#companion'||dialog.open)return
    history.replaceState(history.state,'',location.pathname+location.search)
    openView('companion')
  }
  window.addEventListener('hashchange',openCompanion)
  openCompanion()
}
setInterval(tick,300)
