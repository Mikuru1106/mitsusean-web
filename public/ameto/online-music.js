import {icon} from './icons.js'
import {numericId,playerFor,providers} from './music-links.js'
import {musicSessions} from './music-session.js'
import {createOnlinePlayer} from './online-player.js'
import {openSavedLinks} from './saved-links.js'

const services=['qq','netease']
const ownerKey=profile=>profile.provider+'/'+profile.session
function scanMessage(provider,reason){
  const name=providers[provider]
  switch(reason){
    case 'authorization':return name+'未完成授权，暂时无法读取歌单。'
    case 'identity':return '扫码身份与音乐平台返回的账号不一致，已停止登录。'
    case 'missingAuthorization':return '手机 QQ 已确认，但未收到 QQ 音乐的登录授权，无法同步歌单。'
    case 'authorizationPage':return '手机 QQ 已确认。QQ 互联的网页没有返回可用的音乐授权，歌单尚未同步。'
    case 'account':return '手机 QQ 已确认，但 QQ 音乐返回的账号标识无效，已停止登录。'
    case 'unverified':return '手机 QQ 已确认，但 MusicForUrl 未能验证 QQ 音乐的登录状态，暂时无法读取歌单。'
    case 'redirect':return '手机 QQ 已确认，QQ 互联的授权跳转未通过安全检查。'
    case 'callbackTarget':return 'QQ 互联返回的地址与预期的音乐授权地址不一致，已停止登录。'
    case 'callbackState':return 'QQ 音乐的回调未匹配本次扫码会话，已停止登录。'
    case 'callbackCode':return 'QQ 音乐回调缺少有效授权码，无法同步歌单。'
    case 'callbackRejected':return 'QQ 互联拒绝了当前的登录回调地址（100010）。'
    case 'applicationRequired':return '本站尚未配置 QQ 音乐应用授权。'
    case 'applicationRejected':return 'QQ 音乐未通过本站的应用验证。'
    case 'libraryDenied':return 'QQ 音乐未授权读取个人歌单，本次登录未保存。'
    case 'providerDenied':return 'QQ 音乐未批准此次授权，无法同步歌单。'
    case 'providerHttp':return '手机 QQ 已确认，QQ 互联的授权请求失败。'
    case 'callbackHttp':return 'QQ 互联已回跳，QQ 音乐未能完成授权请求。'
    case 'network':return '已扫码，连接 QQ 音乐授权服务时中断。请检查网络后重试。'
    case 'timeout':return '已扫码，等待 QQ 音乐授权超时。请稍后重新扫码。'
    case 'unexpected':return '手机 QQ 已确认，MusicForUrl 处理授权时出错。'
    case 'forbidden':return name+'拒绝了此次授权，请查看手机上的安全提示。'
    case 'incomplete':return '未能建立'+name+'登录会话，请稍后重试。'
    case 'cancelled':return '已取消授权，可重新扫码。'
    case 'interrupted':return '网页的扫码会话已中断。请允许本站使用 Cookie，再重新获取二维码。'
    default:return ''
  }
}

export function createOnlineMusic(state,save,local){
  const player=createOnlinePlayer(local)
  const sessions=musicSessions(window)
  const timeouts=new Map()
  let selected=services.find(provider=>sessions.get(provider))||'qq'
  let pending,panel,view,scan,musicForUrl=false
  const scanner=provider=>provider==='netease'?'网易云音乐 App':musicForUrl?'手机 QQ':' QQ 音乐 App'
  function abort(){
    pending?.abort()
    pending=null
  }
  function hide(){
    abort()
    if(scan){
      clearTimeout(scan.poll)
      clearTimeout(scan.expiry)
      clearTimeout(scan.slow)
      view.querySelector('.scanning img')?.remove()
      sessions.forget(scan.provider,scan.session)
      scan=null
    }
  }
  function replace(html){
    hide()
    view.innerHTML=html
    view.scrollTop=0
  }
  function signOut(provider){
    clearTimeout(timeouts.get(provider))
    timeouts.delete(provider)
    const session=sessions.get(provider)
    if(player.current?.owner===provider+'/'+session)player.stop()
    if(session)sessions.forget(provider,session,'logout')
  }
  function watchSession(provider,session,seconds){
    if(!(seconds>0))return
    clearTimeout(timeouts.get(provider))
    timeouts.set(provider,setTimeout(()=>{
      if(sessions.get(provider)!==session)return
      signOut(provider)
      if(selected===provider&&view?.isConnected&&panel.querySelector('.manual-toggle')?.hidden)login('expired')
    },Math.min(seconds,14400)*1000))
  }
  async function request(query,success,failure){
    abort()
    const controller=pending=new AbortController()
    const timeout=setTimeout(()=>controller.abort(),query.action==='poll'?33000:13000)
    const current=()=>pending===controller&&panel.isConnected&&!panel.hidden&&panel.closest('dialog[open]')
    try{
      const data=await sessions.request(query,controller.signal)
      if(!current()){
        if(query.action==='start'&&data.session)sessions.forget(query.provider,data.session)
        return
      }
      if(query.action==='status')musicForUrl=data.service==='musicforurl'
      if(query.action!=='poll'&&['expired','signedOut','unavailable'].includes(data.state)){
        signOut(query.provider)
        login(data.state)
        return
      }
      success(data)
    }catch(error){
      if(current())failure(controller.signal.aborted?'连接超时，请重试。':error.message)
    }finally{
      clearTimeout(timeout)
      if(pending===controller)pending=null
    }
  }
  function tabState(manual=false){
    for(const button of panel.querySelectorAll('[data-provider]')){
      button.setAttribute('aria-pressed',String(!manual&&button.dataset.provider===selected))
    }
    panel.querySelector('.manual-toggle').setAttribute('aria-pressed',String(manual))
    panel.querySelector('.manual-toggle').hidden=!manual&&!!sessions.get(selected)
  }
  function status(text,retry){
    replace('<div class="cloud-status"><p role="status"></p></div>')
    view.querySelector('p').textContent=text
    if(retry){
      const button=document.createElement('button')
      button.textContent='重试'
      button.onclick=retry
      view.firstChild.append(button)
    }
  }
  function login(reason='signedOut',message=''){
    tabState()
    const name=providers[selected]
    const unavailable=reason==='unavailable'
    const needsGrant=reason==='needsGrant'
    const rejected=['callbackRejected','applicationRequired','applicationRejected'].includes(reason)
    const detail=rejected?'暂时无法同步个人歌单，无需重复扫码。':
      needsGrant?'本次未建立音乐会话，无需重复扫码。':
      musicForUrl&&!unavailable&&selected==='qq'?'只同步本人创建的歌单。登录最长 4 小时。<br>本浏览器的随机设备标识保留 30 天。':
      musicForUrl&&!unavailable?'本站自托管的 MusicForUrl 会读取账号资料与自建歌单。<br>登录状态加密保存，4 小时后失效。':''
    const caption=unavailable?'本站尚未开通'+name+'的扫码授权。':
      reason==='expired'?'登录已过期，请重新扫码。':reason==='denied'?'未完成授权，可重新扫码。':
      '用'+scanner(selected)+' 扫码确认，查看我的歌单。'
    replace('<div class="login-card"><span class="scan-icon">'+icon('scan')+'</span>'+
      '<strong>'+name+'扫码登录</strong><p role="status"></p>'+
      (detail?'<small class="login-privacy">'+detail+'</small>':'')+
      '<button class="scan-action"></button></div>')
    view.querySelector('p').textContent=rejected?scanMessage(selected,reason):message||caption
    const action=view.querySelector('.scan-action')
    if(rejected){
      action.textContent='重新检查'
      action.onclick=start
      return
    }
    if(needsGrant){
      action.textContent='返回登录'
      action.onclick=()=>login()
      return
    }
    action.textContent=unavailable?'重新检查':reason==='signedOut'?'获取二维码':'重新获取二维码'
    action.onclick=unavailable?()=>visit(selected):start
    if(unavailable)action.classList.add('recheck')
  }
  function start(){
    const provider=selected
    status('正在获取'+providers[provider]+'二维码…')
    const cancel=document.createElement('button')
    cancel.textContent='取消'
    cancel.onclick=()=>login()
    view.firstChild.append(cancel)
    request({provider,action:'start'},data=>{
      if(provider==='qq'&&data.state==='denied'&&['callbackRejected','applicationRequired','applicationRejected'].includes(data.reason)){
        login(data.reason)
        return
      }
      if(data.state!=='waiting'||!data.session||!(data.expiresIn>0)||
        !/^data:image\/(?:gif|png|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(data.image)){
        if(data.session)sessions.forget(provider,data.session)
        login('error','平台暂时没有提供可用的二维码。')
        return
      }
      replace('<div class="login-card scanning"><strong>'+providers[provider]+'扫码登录</strong>'+
        '<img alt="登录二维码" draggable="false"><p role="status"></p><button class="cancel-scan">取消扫码</button></div>')
      const note=view.querySelector('p')
      const picture=view.querySelector('img')
      picture.alt=providers[provider]+'登录二维码'
      const active=scan={provider,session:data.session}
      picture.onerror=()=>{
        if(active===scan)login('error','二维码未能加载，请重试。')
      }
      picture.src=data.image
      view.querySelector('.cancel-scan').onclick=()=>login()
      note.textContent='请用'+scanner(provider)+' 扫码，核对登录信息后确认。'
      const expired=()=>login('expired','二维码已过期，请重新获取。')
      // A poll started before the deadline may still be completing a phone
      // confirmation. Let that one bounded request finish before timing out.
      const until=Date.now()+Math.min(300,data.expiresIn)*1000
      active.expiry=setTimeout(()=>{
        if(active===scan&&!active.checking)expired()
      },until-Date.now())
      function schedule(){
        active.poll=setTimeout(()=>{
          if(active!==scan)return
          if(Date.now()>=until){expired();return}
          if(document.hidden){schedule();return}
          active.checking=true
          const previous=note.textContent
          active.slow=setTimeout(()=>{
            if(active===scan)note.textContent='正在等待'+providers[provider]+'返回授权结果…'
          },3500)
          request({provider,action:'poll',session:active.session},result=>{
            if(active!==scan)return
            clearTimeout(active.slow)
            active.checking=false
            if(result.state==='authorized'&&result.session===active.session){
              clearTimeout(active.expiry)
              scan=null
              sessions.save(provider,active.session)
              watchSession(provider,active.session,result.expiresIn)
              loadLists(provider,active.session)
            }else if(result.state==='confirm'||result.state==='waiting'){
              if(Date.now()>=until){expired();return}
              note.textContent=result.state==='confirm'?'已扫码，请在手机上确认登录。':previous
              schedule()
            }else if(provider==='qq'&&result.reason==='callbackRejected'){
              login('callbackRejected')
            }else if(result.reason){
              const needsGrant=['authorizationPage','missingAuthorization','libraryDenied','callbackTarget',
                'callbackState','callbackCode','providerDenied','redirect'].includes(result.reason)
              const check=/^Q[123][1-6][0-5][012]$/.test(result.check)?'（'+result.check+'）':''
              login(needsGrant?'needsGrant':'denied',scanMessage(provider,result.reason)+check)
            }else if(result.state==='expired')expired()
            else login(result.state==='unavailable'?'unavailable':'denied')
          },message=>login('error',message))
        },3000)
      }
      schedule()
    },message=>login('error',message))
  }
  function visit(provider){
    selected=provider
    tabState()
    status('正在检查扫码服务…')
    const session=sessions.get(provider)
    request({provider,action:'status',session},data=>{
      if(data.state==='authorized'&&session){
        watchSession(provider,session,data.expiresIn)
        loadLists(provider,session)
      }
      else login(data.state)
    },message=>status(message,()=>visit(provider)))
  }
  function loadLists(provider,session){
    tabState()
    status('正在同步我的歌单…')
    request({provider,session,action:'lists'},data=>{
      if(!Array.isArray(data.items))throw new Error('歌单列表暂不可用。')
      showLists({...data,provider,session})
    },message=>{
      status(message,()=>visit(provider))
      const exit=document.createElement('button')
      exit.textContent='退出登录'
      exit.onclick=()=>{signOut(provider);login()}
      view.firstChild.append(exit)
    })
  }
  function showLists(data){
    replace(`
      <div class="profile-heading">
        <strong></strong>
        <button class="refresh-lists" title="刷新歌单" aria-label="刷新歌单">${icon('reset')}</button>
        <button class="manage-profile">退出登录</button>
      </div>
      <small class="profile-message" role="status"></small>
      <div class="cloud-scroll">
        <ul class="cloud-lists" aria-label="我的歌单"></ul>
        <p class="no-public" hidden>这个账号暂时没有可见的自建歌单。</p>
        <button class="more-lists">加载更多歌单</button>
      </div>`)
    const heading=view.querySelector('strong')
    heading.textContent='我的歌单'
    heading.title=heading.textContent
    view.querySelector('.refresh-lists').onclick=()=>visit(selected)
    view.querySelector('.manage-profile').onclick=()=>{signOut(data.provider);login()}
    const message=view.querySelector('[role=status]')
    const list=view.querySelector('ul')
    const region=view.querySelector('.cloud-scroll')
    const more=view.querySelector('.more-lists')
    function append(items){
      for(const entry of items){
        const row=document.createElement('li')
        const button=document.createElement('button')
        button.innerHTML=`<span class="list-art">${icon('playlist')}</span>
          <span class="list-caption"><strong></strong><small></small></span>${icon('down')}`
        button.querySelector('strong').textContent=entry.title
        button.querySelector('small').textContent=entry.count+' 首'
        button.title=entry.title
        if(entry.cover){
          const image=new Image()
          image.alt=''
          image.loading='lazy'
          image.decoding='async'
          image.referrerPolicy='no-referrer'
          image.onerror=()=>image.remove()
          image.src=entry.cover
          button.firstElementChild.append(image)
        }
        button.onclick=()=>{
          data.scroll=region.scrollTop
          showTracks(data.provider,entry,ownerKey(data),()=>showLists(data))
        }
        row.append(button)
        list.append(row)
      }
      view.querySelector('.no-public').hidden=!!list.childElementCount||!!data.next
      more.hidden=!data.next
    }
    append(data.items)
    region.scrollTop=data.scroll||0
    more.onclick=()=>{
      more.disabled=true
      message.textContent='正在读取…'
      request({provider:data.provider,action:'lists',session:data.session,offset:data.next},result=>{
        const seen=new Set(data.items.map(item=>item.key))
        const fresh=result.items.filter(item=>!seen.has(item.key))
        data.items.push(...fresh)
        data.next=result.next
        more.disabled=false
        message.textContent=''
        append(fresh)
      },error=>{more.disabled=false;message.textContent=error})
    }
  }
  function showTracks(provider,entry,owner,back){
    const manual=owner==='saved'
    const all=provider==='netease'&&numericId(entry.webId)
    replace('<div class="profile-heading"><button class="back-lists" aria-label="返回歌单" title="返回歌单">'+icon('down')+
      '</button><strong></strong>'+(all?'<button class="play-collection">整单播放</button>':'')+'</div>'+
      '<small class="profile-message" role="status"></small><div class="cloud-scroll">'+
      '<ul class="cloud-tracks" aria-label="歌单曲目"></ul><button class="more-lists" hidden>加载更多曲目</button></div>')
    view.querySelector('.back-lists').onclick=back
    const heading=view.querySelector('strong')
    heading.textContent=heading.title=entry.title
    if(all)view.querySelector('.play-collection').onclick=()=>player.show(playerFor(provider,'playlist',entry.webId),heading.textContent,owner)
    const message=view.querySelector('[role=status]')
    const list=view.querySelector('ul')
    const more=view.querySelector('.more-lists')
    const queue={provider,songs:[],owner}
    function load(offset){
      more.hidden=true
      message.textContent='正在读取曲目…'
      const query=manual?{provider,kind:'tracks',id:entry.id}:
        {provider,action:'tracks',session:sessions.get(provider),list:entry.list,offset}
      request(query,data=>{
        if(!Array.isArray(data.items))throw new Error('曲目列表暂不可用。')
        if(data.title)heading.textContent=heading.title=data.title
        for(const song of data.items){
          const row=document.createElement('li')
          const playable=numericId(song.id)
          const item=document.createElement(playable?'button':'div')
          item.innerHTML='<span class="cloud-index">'+(list.childElementCount+1)+'</span>'+
            '<span class="list-caption"><strong></strong><small></small></span>'+(playable?icon('play'):'')
          item.querySelector('strong').textContent=song.title
          item.querySelector('small').textContent=song.artist
          if(playable){
            const index=queue.songs.push(song)-1
            item.title=song.title+' · '+song.artist
            item.onclick=()=>player.select(queue,index)
            if(player.current?.id===provider+'/song/'+song.id)item.setAttribute('aria-current','true')
          }else{
            item.className='track-info'
            item.title='平台未提供站内播放器'
          }
          row.append(item)
          list.append(row)
        }
        const count=list.childElementCount
        message.textContent=!count?'该歌单暂无可见曲目。':
          count>queue.songs.length?'没有播放按钮的曲目暂不支持站内播放。':
          !data.next&&data.total>count?'平台仅返回 '+count+' 首可见曲目。':''
        more.hidden=!data.next
        more.onclick=()=>load(data.next)
      },error=>{
        message.textContent=error
        const retry=document.createElement('button')
        retry.textContent='重试'
        retry.onclick=()=>load(offset)
        message.append(retry)
      })
    }
    load(0)
  }
  function manual(){
    replace('')
    tabState(true)
    openSavedLinks(view,state,save,player,item=>showTracks('qq',item,'saved',manual))
  }
  function open(section){
    hide()
    panel=section
    panel.closest('dialog').addEventListener('close',hide,{once:true})
    panel.innerHTML=`
      <div class="profile-tabs" role="group" aria-label="音乐平台">
        <button data-provider="qq">${icon('cloud')}QQ 音乐</button>
        <button data-provider="netease">${icon('playlist')}网易云音乐</button>
        <button class="manual-toggle" title="单独添加与管理歌单链接" aria-label="单独添加与管理歌单链接">${icon('add')}</button>
      </div>
      <div class="profile-view"></div>`
    view=panel.querySelector('.profile-view')
    for(const button of panel.querySelectorAll('[data-provider]')){
      button.onclick=()=>visit(button.dataset.provider)
    }
    panel.querySelector('.manual-toggle').onclick=manual
    if(player.current?.owner==='saved')manual()
    else visit(selected)
  }
  return {open,hide,get active(){return Boolean(player.current)}}
}
