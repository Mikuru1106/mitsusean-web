import {icon} from './icons.js'
import {createOrder,modes} from './music-order.js'
import {createOnlineMusic} from './online-music.js'

const player=document.querySelector('audio')
const tracks=['soft-pillow','happy-sadie','where-im-high','spooky']
const titles=['Soft as a dry pillow','Happy Sadie',"Where I’m High","It’s spooky"]
// The playback order, credits and loudness adjustments live in one catalog.
async function loadStudyTracks(){
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),5000)
  try{
    const response=await fetch(new URL('../audio/study/credits.json',import.meta.url),{signal:controller.signal})
    if(!response.ok)throw new Error('HTTP '+response.status)
    const data=await response.json()
    if(Array.isArray(data)&&data.length)return data
  }catch(error){
    console.warn('伴学曲单加载失败',error)
  }finally{
    clearTimeout(timeout)
  }
  return [{title:'Ease into Night',file:'ease-into-night.mp3',artist:'HoliznaCC0',duration:151.85,gain:.851}]
}
const mixes=document.body.dataset.room==='library'?await loadStudyTracks():[]
let audio,noise,gain
export function unlockAudio(){
  if(!window.AudioContext)return
  audio ??= new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
export function chime(){
  if(!audio||audio.state!=='running')return
  for(const [index,hz] of [659,988].entries()){
    const start=audio.currentTime+index*.19
    const osc=audio.createOscillator(),volume=audio.createGain()
    osc.frequency.value=hz
    volume.gain.setValueAtTime(.001,start)
    volume.gain.exponentialRampToValueAtTime(.11,start+.02)
    volume.gain.exponentialRampToValueAtTime(.001,start+1.3)
    osc.connect(volume).connect(audio.destination)
    osc.start(start)
    osc.stop(start+1.35)
  }
}
function rainBuffer(){
  const buffer=audio.createBuffer(2,audio.sampleRate*6,audio.sampleRate)
  for(let ch=0;ch<2;ch++){
    const samples=buffer.getChannelData(ch)
    let low=0
    for(let i=0;i<samples.length;i++){
      const n=Math.random()*2-1
      low=.974*low+n*.055
      samples[i]=low+.035*n
    }
  }
  return buffer
}
// The dock, playlist and mixer share one audio element and playback queue.
export function createPlayer(state,save,notice){
  const study=document.body.dataset.room==='library'
  const list=study?[...mixes]:titles.map((title,i)=>({title,file:'lofi-0'+(i+1)+'-'+tracks[i]+'.mp3'}))
  const key=study?'studySong':'track'
  const originalArtist='HoliznaCC0'
  const artists=[...new Set(mixes.map(song=>song.artist))]
  const online=study?createOnlineMusic(state,save,player):null
  const order=createOrder()
  const mode=()=>study&&Object.hasOwn(modes,state.studyMode)?state.studyMode:'list'
  const favorites=()=>Array.isArray(state.studyFavorites)?state.studyFavorites:[]
  const liked=song=>favorites().includes(song.file)
  const index=()=>study?list.findIndex(song=>song.file===state[key]):state[key]
  const credit=()=>list[index()].artist??'Loyalty Freak Music'
  const musicVolume=()=>Math.min(1,state.vol/100*(list[index()].gain??1))
  let queue=[]
  function buildQueue(){
    const artist=study&&state.studyArtist
    let next=list.filter(song=>{
      if(!artist)return true
      if(artist==='@favorites')return liked(song)
      if(artist==='@new')return !song.local&&song.artist!==originalArtist
      return song.artist===artist
    })
    if(!next.length){
      state.studyArtist=''
      next=list.slice()
    }
    if(next.length!==queue.length||next.some((song,i)=>song!==queue[i]))order.reset()
    queue=next
  }
  function selectSong(song){
    state[key]=study?song.file:list.indexOf(song)
  }
  const rainLevel=()=>state.rainVol/100*(study?.25:1)
  const $=id=>document.getElementById(id)
  const dock=$('player')
  const toggle=$('music-toggle')
  const seek=$('seek')
  const selected=()=>list[index()].local||'../audio/'+(study?'study/':'')+list[index()].file
  const stamp=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
  let source
  function progress(){
    if(!seek)return
    const length=Number.isFinite(player.duration)?player.duration:0
    const at=length?player.currentTime:0
    seek.disabled=!length
    seek.max=length||1
    seek.value=at
    seek.style.setProperty('--played',(length?100*at/length:0)+'%')
    seek.title=stamp(at)+' / '+stamp(length)
    seek.setAttribute('aria-valuetext',seek.title)
  }
  function update(){
    const name=list[index()].title
    const playing=!player.paused
    if(dock){
      $('track-title').textContent=name
      $('track-title').title=name+' · '+credit()+(study?' · 打开音乐列表':'')
      dock.querySelector('.track').dataset.credit=credit()
      dock.classList.toggle('playing',playing)
      toggle.innerHTML=icon(playing?'pause':'play')
      toggle.title=playing?'暂停音乐':'播放音乐'
      toggle.setAttribute('aria-label',toggle.title)
      $('mixer').innerHTML=icon(state.vol?'volume':'mute')
    }
    if($('study-list'))updatePlaylist(playing)
    if($('sound-title')){
      $('sound-title').textContent=name
      $('sound-credit').textContent='Lo-Fi · '+credit()
      $('sound-toggle').textContent=playing?'暂停':'播放'
    }
    if($('music-volume'))$('music-volume').value=state.vol
    if($('rain-toggle')){
      $('rain-toggle').textContent=noise?'关闭雨声':'开启雨声'
      $('rain-volume').value=state.rainVol
    }
  }
  function play(){
    player.play().catch(e=>{
      if(e.name!=='AbortError'){
        notice('音乐暂时无法播放，请切换曲目。')
        update()
      }
    })
  }
  function sync(){
    // Earlier versions saved the index in the original artist's playlist.
    if(study&&Number.isInteger(state[key])){
      state[key]=mixes.filter(song=>song.artist===originalArtist)[state[key]]?.file
    }
    buildQueue()
    if(!queue.includes(list[index()]))selectSong(queue[0])
    player.loop=mode()==='one'
    player.volume=musicVolume()
    if(noise)gain.gain.setTargetAtTime(rainLevel(),audio.currentTime,.03)
    if(source!==selected()){
      const resume=!player.paused
      source=selected()
      player.src=source
      if(resume)play()
      progress()
    }
    update()
  }
  function togglePlay(){
    if(player.paused)play()
    else player.pause()
  }
  function playSong(song,manual=true){
    if(manual)order.reset()
    if(song===list[index()])player.currentTime=0
    selectSong(song)
    save()
    sync()
    if(player.paused)play()
  }
  function move(direction,ended=false){
    playSong(order.step(queue,list[index()],mode(),direction,ended),false)
  }
  // Rain is opt-in, independent of playback and unaffected by track changes.
  let rain
  function toggleRain(){
    if(noise){
      gain.gain.setTargetAtTime(0,audio.currentTime,.04)
      noise.stop(audio.currentTime+.25)
      noise=null
    }else{
      unlockAudio()
      if(!audio){notice('当前浏览器不支持环境声');return}
      rain??=rainBuffer()
      noise=audio.createBufferSource()
      noise.buffer=rain
      noise.loop=true
      gain=audio.createGain()
      gain.gain.value=0
      noise.connect(gain).connect(audio.destination)
      noise.start()
      gain.gain.setTargetAtTime(rainLevel(),audio.currentTime,.12)
    }
    update()
  }
  function changeVolume(e){
    state.rainVol=Number(e.target.value)
    if(noise)gain.gain.setTargetAtTime(rainLevel(),audio.currentTime,.03)
    save()
  }
  function paintHeart(button,song){
    const active=liked(song)
    button.setAttribute('aria-pressed',String(active))
    button.title=(active?'取消收藏':'收藏')+'《'+song.title+'》'
    button.setAttribute('aria-label',button.title)
  }
  function updatePlaylist(playing){
    const current=list[index()]
    const rows=$('study-list')
    const previous=rows.querySelector('[aria-current]')
    const active=$('song-'+index())
    if(previous!==active){
      previous?.removeAttribute('aria-current')
      active?.setAttribute('aria-current','true')
      active?.scrollIntoView({block:'nearest'})
    }
    if(!rows.contains(document.activeElement)){
      const start=active||rows.querySelector('button')
      const tabStop=rows.querySelector('[tabindex="0"]')
      if(tabStop&&tabStop!==start)tabStop.tabIndex=-1
      if(start)start.tabIndex=0
    }
    rows.classList.toggle('playing',playing)
    $('now-title').textContent=current.title
    $('now-artist').textContent=current.artist
    paintHeart($('like-current'),current)
    $('favorites-count').textContent=list.filter(liked).length
    $('play-mode').value=mode()
    $('mode-icon').innerHTML=icon(mode())
    const button=$('queue-toggle')
    button.innerHTML=icon(playing?'pause':'play')
    button.title=playing?'暂停音乐':'播放音乐'
    button.setAttribute('aria-label',button.title)
  }
  function openPlaylist(panel){
    panel.innerHTML=`
      <div class="queue-tabs" role="group" aria-label="音乐来源">
        <button id="show-library">曲库</button>
        <button id="show-favorites">${icon('heart')}收藏 <span id="favorites-count"></span></button>
        <button id="show-online">${icon('cloud')}在线音乐</button>
        <button id="pick-music" title="添加本地音乐" aria-label="添加本地音乐">${icon('add')}本地</button>
        <input type="file" id="mix-file" accept="audio/*,video/mp4" hidden>
      </div>
      <div id="library-content">
      <div class="queue-filters">
        <label>${icon('search')}<input id="study-search" type="search" placeholder="搜索歌名或作者" aria-label="搜索歌名或作者" autocomplete="off"></label>
        <select id="study-artist" aria-label="按作者筛选"></select>
      </div>
      <div class="row queue-info">
        <span id="study-summary" role="status"></span>
        <label class="mode-control">
          <span id="mode-icon"></span>
          <select id="play-mode" aria-label="播放模式"></select>
        </label>
      </div>
      <ol id="study-list" aria-label="伴学曲单"></ol>
      <div id="no-songs" hidden><span></span><button></button></div>
      <div class="queue-player">
        <button id="locate-song" title="定位当前曲目">
          <span id="now-title"></span><span id="now-artist"></span>
        </button>
        <button id="like-current" class="like-song">${icon('heart')}</button>
        <button id="queue-prev" aria-label="上一首" title="上一首">${icon('skip')}</button>
        <button id="queue-toggle"></button>
        <button id="queue-next" aria-label="下一首" title="下一首">${icon('skip')}</button>
      </div>
      </div>
      <section id="online-library" aria-label="在线音乐" hidden></section>`
    const artist=$('study-artist')
    const search=$('study-search')
    const rows=$('study-list')
    const empty=$('no-songs')
    const playMode=$('play-mode')
    let favoritesOnly=state.studyArtist==='@favorites'
    let author=favoritesOnly?'':state.studyArtist||''
    for(const [value,name] of Object.entries(modes))playMode.add(new Option(name,value))
    playMode.onchange=()=>{
      state.studyMode=playMode.value
      player.loop=mode()==='one'
      order.reset()
      updatePlaylist(!player.paused)
      save()
    }
    artist.add(new Option('全部作者',''))
    if(artists.length>1)artist.add(new Option('新增合辑','@new'))
    for(const name of artists)artist.add(new Option(name,name))

    function tabs(connected=false){
      if(!connected)online.hide()
      $('library-content').hidden=connected
      $('online-library').hidden=!connected
      $('show-library').setAttribute('aria-pressed',String(!connected&&!favoritesOnly))
      $('show-favorites').setAttribute('aria-pressed',String(!connected&&favoritesOnly))
      $('show-online').setAttribute('aria-pressed',String(connected))
    }
    function chooseCollection(onlyLiked){
      favoritesOnly=onlyLiked
      tabs()
      search.value=''
      if(!onlyLiked||list.some(liked)){
        state.studyArtist=onlyLiked?'@favorites':author
        sync()
        save()
      }
      showQueue()
    }
    function toggleFavorite(song){
      const files=new Set(favorites())
      if(files.has(song.file))files.delete(song.file)
      else files.add(song.file)
      state.studyFavorites=[...files]
      if(favoritesOnly){
        const focusedRow=document.activeElement.closest('#study-list li')
        const focusIndex=Array.from(rows.children).indexOf(focusedRow)
        const scrollTop=rows.scrollTop
        const remaining=list.filter(liked)
        if(!remaining.length){
          player.pause()
          state.studyArtist=''
        }else{
          state.studyArtist='@favorites'
          if(!remaining.includes(list[index()])){
            const position=Math.max(0,queue.indexOf(song))
            selectSong(remaining[position%remaining.length])
          }
        }
        sync()
        showQueue()
        // Keep the same place when unliking a song in a long or filtered list.
        if(focusIndex>=0){
          rows.scrollTop=scrollTop
          const row=rows.children[Math.min(focusIndex,rows.children.length-1)]
          const target=row?.querySelector('.like-song')||empty.querySelector('button')
          target.focus({preventScroll:true})
          target.scrollIntoView({block:'nearest'})
        }
      }else{
        const heart=$('song-'+list.indexOf(song))?.nextElementSibling
        if(heart)paintHeart(heart,song)
        updatePlaylist(!player.paused)
      }
      save()
    }
    $('show-library').onclick=()=>chooseCollection(false)
    $('show-favorites').onclick=()=>chooseCollection(true)
    function showOnline(){
      tabs(true)
      online.open($('online-library'))
    }
    $('show-online').onclick=showOnline
    $('like-current').onclick=()=>toggleFavorite(list[index()])
    // Searching narrows the visible rows without changing playback or the saved artist.
    function showQueue(){
      artist.value=author
      artist.hidden=favoritesOnly
      const query=search.value.trim().toLowerCase()
      const collection=favoritesOnly?list.filter(liked):queue
      const results=collection.filter(song=>(song.title+' '+song.artist).toLowerCase().includes(query))
      const minutes=Math.round(results.reduce((sum,song)=>sum+(song.duration||0),0)/60)
      const duration=minutes<60?minutes+' 分钟':Math.floor(minutes/60)+' 小时 '+minutes%60+' 分钟'
      const summary=results.some(song=>song.local)?'含本地音频':duration
      $('study-summary').textContent=results.length+' 首'+(results.length?' · '+summary:'')
      rows.hidden=!results.length
      empty.hidden=!!results.length
      if(!empty.hidden){
        empty.querySelector('span').textContent=collection.length?'没有找到匹配的歌曲':'点击歌曲右侧的爱心即可收藏'
        empty.querySelector('button').textContent=collection.length?'清除搜索':'浏览曲库'
      }
      rows.replaceChildren(...results.map((song,i)=>{
        const row=document.createElement('li')
        const button=document.createElement('button')
        button.id='song-'+list.indexOf(song)
        button.className='song'
        button.tabIndex=-1
        button.innerHTML=`
          <span class="song-index" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>
          <span class="song-info"><span></span><span></span></span>
          <span class="song-duration">${song.duration?stamp(song.duration):'本地'}</span>`
        const info=button.querySelector('.song-info')
        info.firstElementChild.textContent=song.title
        info.lastElementChild.textContent=song.artist
        button.title=song.title+' · '+song.artist
        button.onclick=()=>song===list[index()]?togglePlay():playSong(song)
        const favorite=document.createElement('button')
        favorite.className='like-song'
        favorite.tabIndex=-1
        favorite.innerHTML=icon('heart')
        paintHeart(favorite,song)
        favorite.onclick=()=>toggleFavorite(song)
        row.append(button,favorite)
        return row
      }))
      rows.scrollTop=0
      updatePlaylist(!player.paused)
    }
    // A single Tab stop keeps the transport reachable even in a long playlist.
    rows.onkeydown=e=>{
      const row=e.target.closest('li')
      if(!row)return
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault()
        row.querySelector(e.key==='ArrowRight'?'.like-song':'.song').focus()
        return
      }
      const target={ArrowUp:row.previousElementSibling,ArrowDown:row.nextElementSibling,
        Home:rows.firstElementChild,End:rows.lastElementChild}[e.key]
      if(target===undefined)return
      e.preventDefault()
      target?.querySelector(e.target.matches('.like-song')?'.like-song':'.song').focus()
    }
    rows.onfocusin=e=>{
      const last=rows.querySelector('[tabindex="0"]')
      if(last)last.tabIndex=-1
      e.target.tabIndex=0
    }
    artist.onchange=()=>{
      state.studyArtist=author=artist.value
      sync()
      showQueue()
      save()
    }
    search.oninput=showQueue
    empty.querySelector('button').onclick=()=>{
      if(favoritesOnly&&!list.some(liked))return chooseCollection(false)
      search.value=''
      showQueue()
      search.focus()
    }
    $('locate-song').onclick=()=>{
      if(search.value){search.value='';showQueue()}
      $('song-'+index())?.scrollIntoView({block:'center'})
    }
    $('queue-prev').onclick=()=>move(-1)
    $('queue-toggle').onclick=togglePlay
    $('queue-next').onclick=()=>move(1)
    const input=$('mix-file')
    $('pick-music').onclick=()=>input.click()
    input.onchange=()=>{
      const file=input.files[0]
      if(!file)return
      const previous=list[mixes.length]
      if(previous)URL.revokeObjectURL(previous.local)
      const local={title:file.name,artist:'本地音频',file:'@local/'+file.name+'/'+file.size+'/'+file.lastModified,local:URL.createObjectURL(file)}
      list[mixes.length]=local
      favoritesOnly=false
      state.studyArtist=author=''
      tabs()
      input.value=search.value=''
      playSong(local)
      showQueue()
    }
    if(online.active)showOnline()
    else tabs()
    showQueue()
    requestAnimationFrame(()=>rows.querySelector('[aria-current]')?.scrollIntoView({block:'center'}))
  }
  function open(panel){
    if(!study){
      panel.innerHTML=`
        <small id="sound-credit"></small><h3 id="sound-title"></h3>
        <div class="choice"><button id="sound-toggle"></button><button id="sound-next">下一首</button></div>`
      $('sound-toggle').onclick=togglePlay
      $('sound-next').onclick=()=>move(1)
    }
    panel.insertAdjacentHTML('beforeend',`
      <label class="row">音乐<input id="music-volume" type="range" aria-label="音乐音量"></label>
      <button id="rain-toggle"></button>
      <label class="row">雨声<input id="rain-volume" type="range" aria-label="雨声音量"></label>`)
    $('rain-toggle').onclick=toggleRain
    $('rain-volume').oninput=changeVolume
    $('music-volume').oninput=e=>{
      state.vol=Number(e.target.value)
      player.volume=musicVolume()
      update()
      save()
    }
    update()
  }
  player.onended=()=>move(1,true)
  player.onplay=player.onpause=update
  if(dock){
    toggle.onclick=togglePlay
    $('prev-track').onclick=()=>move(-1)
    $('next-track').onclick=()=>move(1)
    seek.oninput=()=>{
      player.currentTime=Number(seek.value)
      progress()
    }
    player.ontimeupdate=player.ondurationchange=player.onemptied=progress
    player.preload='metadata'
  }
  sync()
  return {open,openPlaylist,sync}
}
