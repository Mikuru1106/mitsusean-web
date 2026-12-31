import {icon} from './icons.js'
import {playerFor,providers} from './music-links.js'

// Only provider widgets are embedded, never a login page or a main website.
// Closing the playlist leaves playback intact. Closing the widget unloads it.
export function createOnlinePlayer(local){
  let widget,current
  function stop(){
    widget?.remove()
    widget=current=null
  }
  local.addEventListener('play',()=>{if(!local.paused)stop()})

  function show(item,name,owner='',queue=null){
    if(!item?.embed)return
    local.pause()
    document.querySelector('dialog[open]')?.close()
    if(current?.id===item.id&&current.owner===owner){
      const fold=widget.querySelector('.fold')
      if(widget.querySelector('iframe').hidden)fold.click()
      fold.focus({preventScroll:true})
      return
    }
    stop()
    current={id:item.id,owner}
    widget=document.createElement('aside')
    widget.id='online-player'
    widget.setAttribute('aria-label','在线音乐播放器')
    widget.innerHTML=`
      <div class="stream-bar">
        <span></span>
        <button class="stream-prev" title="上一首" aria-label="在线上一首">${icon('skip')}</button>
        <button class="stream-next" title="下一首" aria-label="在线下一首">${icon('skip')}</button>
        <button class="reload-stream">${icon('reset')}</button>
        <button class="fold" title="收起播放器" aria-label="收起播放器" aria-expanded="true" aria-controls="online-frame">${icon('down')}</button>
        <button class="stop-stream" title="关闭在线播放器" aria-label="关闭在线播放器">${icon('close')}</button>
      </div>`
    const label=widget.querySelector('span')
    label.textContent=label.title=name
    const frame=document.createElement('iframe')
    frame.id='online-frame'
    frame.title=providers[item.provider]+'官方播放器'
    frame.height=item.height
    frame.referrerPolicy='strict-origin-when-cross-origin'
    const fromAccount=owner.startsWith(item.provider+'/')
    frame.allow=(fromAccount?'autoplay; ':'')+'encrypted-media; picture-in-picture'
    frame.sandbox='allow-scripts allow-same-origin allow-forms'
    // Only a deliberate click in the user's own library can request playback.
    // Login, synchronization, and saved links keep their previous behaviour.
    const source=new URL(item.embed)
    if(fromAccount&&item.provider==='netease')source.searchParams.set('auto','1')
    frame.src=source.href
    const prev=widget.querySelector('.stream-prev')
    const next=widget.querySelector('.stream-next')
    const reload=widget.querySelector('.reload-stream')
    const fold=widget.querySelector('.fold')
    const close=widget.querySelector('.stop-stream')
    prev.hidden=next.hidden=!(queue?.songs.length>1)
    prev.onclick=()=>select(queue,queue.index-1)
    next.onclick=()=>select(queue,queue.index+1)
    reload.title=item.type==='playlist'?'刷新歌单':'重新加载'
    reload.setAttribute('aria-label',reload.title)
    reload.onclick=()=>{frame.src=source.href}
    fold.onclick=()=>{
      frame.hidden=!frame.hidden
      reload.hidden=frame.hidden
      fold.title=frame.hidden?'展开播放器':'收起播放器'
      fold.setAttribute('aria-label',fold.title)
      fold.setAttribute('aria-expanded',String(!frame.hidden))
    }
    close.onclick=()=>{
      stop()
      document.getElementById('playlist').focus({preventScroll:true})
    }
    widget.append(frame)
    document.body.append(widget)
    fold.focus({preventScroll:true})
  }

  function select(queue,index){
    const {provider,songs,owner}=queue
    index=(index+songs.length)%songs.length
    const song=songs[index]
    show(playerFor(provider,'song',song.id),song.title,owner,{...queue,index})
  }
  return {show,select,stop,get current(){return current}}
}
