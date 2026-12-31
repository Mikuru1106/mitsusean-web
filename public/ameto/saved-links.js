import {icon} from './icons.js'
import {numericId,parseMusicLink,providers,resolveNeteaseShare} from './music-links.js'

// Old, manually saved shares stay in their own view. They are never mixed
// with a visitor's synced playlists or used to infer an account.
const qqList=item=>item.provider==='qq'&&item.type==='playlist'&&numericId(item.resourceId)
const ready=item=>item.embed||qqList(item)

export function openSavedLinks(view,state,save,player,showTracks){
  view.innerHTML=`
    <div class="saved-view">
      <form class="online-form">
        <input name="share" type="text" aria-label="音乐分享链接" placeholder="粘贴分享链接或网易云歌单 ID" maxlength="4096" autocomplete="off" required>
        <div class="row"><input type="text" name="label" placeholder="自定义名称（可选）" aria-label="自定义名称" maxlength="72" autocomplete="off">
          <button type="submit">${icon('add')}保存链接</button></div>
        <small class="profile-message" role="status"></small>
      </form>
      <div class="stream-links"></div>
      <p>支持 QQ 音乐、网易云音乐、Spotify 和 Apple Music 的分享链接。手动添加的链接仅保存在此浏览器，不会合并到绑定的主页。</p>
    </div>`
  const form=view.querySelector('form')
  const share=form.elements.namedItem('share')
  const title=form.elements.namedItem('label')
  const submit=form.querySelector('button')
  const hint=form.querySelector('[role=status]')
  const list=view.querySelector('.stream-links')
  let replacing
  let saved=new Map()
  for(const row of Array.isArray(state.studyLinks)?state.studyLinks:[]){
    const item=parseMusicLink(row?.url)
    if(item)saved.set(item.id,{item,name:String(row.name||item.name).slice(0,72)})
  }
  function persist(){
    state.studyLinks=Array.from(saved.values(),({item,name})=>({name,url:item.url}))
    save()
    render()
  }
  function render(){
    list.replaceChildren()
    for(const {item,name} of saved.values()){
      const row=document.createElement('div')
      row.className='stream-entry'
      row.innerHTML=`<span class="list-caption"><strong></strong><small></small></span>
        <button class="launch"></button><button class="remove-link" title="移除链接">${icon('close')}</button>`
      row.querySelector('strong').textContent=name
      row.querySelector('small').textContent=providers[item.provider]
      const launch=row.querySelector('.launch')
      const active=player.current?.owner==='saved'&&player.current.id===item.id
      launch.textContent=qqList(item)?'查看歌单':active?'返回播放器':ready(item)?'站内打开':'更新链接'
      launch.onclick=()=>{
        if(qqList(item))showTracks({id:item.resourceId,title:name})
        else if(item.embed)player.show(item,name,'saved')
        else{
          replacing=item.id
          title.value=name
          share.value=item.url
          hint.textContent='请换成可在站内打开的分享链接。'
          share.focus()
          share.select()
        }
      }
      const remove=row.querySelector('.remove-link')
      remove.setAttribute('aria-label','移除链接 '+name)
      remove.onclick=()=>{
        if(active)player.stop()
        saved.delete(item.id)
        persist()
        hint.textContent='已移除链接'
      }
      list.append(row)
    }
  }
  share.oninput=()=>{
    const item=parseMusicLink(share.value)
    hint.textContent=item?.provider==='netease'&&!item.embed?
      '保存时会向网易云查询分享短链接对应的地址。':item?providers[item.provider]:''
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled)return
    const raw=share.value
    let item=parseMusicLink(raw)
    if(item?.provider==='netease'&&!item.embed){
      submit.disabled=true
      hint.textContent='正在查询网易云分享链接…'
      item=await resolveNeteaseShare(item)
      submit.disabled=false
      if(share.value!==raw||!form.closest('dialog[open]'))return
    }
    if(!item||!ready(item)){
      hint.textContent=item?.provider==='qq'?'请改用 QQ 音乐歌单链接、单曲分享短链接或带 songid 的链接。':
        '暂时无法识别，请填写完整分享链接或公开歌单 ID。'
      share.focus()
      return
    }
    const old=saved.get(item.id)
    const name=title.value.trim()||old?.name||raw.match(/[《「]([^》」]{1,72})[》」]/)?.[1]||item.name
    if(replacing)saved.delete(replacing)
    replacing=null
    saved.delete(item.id)
    saved=new Map([[item.id,{item,name}],...saved])
    persist()
    form.reset()
    hint.textContent=old?'已更新链接':'已保存'
  }
  render()
}
