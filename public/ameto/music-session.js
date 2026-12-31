// Credentials stay in HttpOnly cookies. Only the random reference for this
// tab is kept here. Loading the page never starts a login or requests a code.
export function musicSessions(browser,send=fetch){
  const handles=new Map()
  const key=provider=>'ameto.music.scan.1.'+provider
  const valid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value)
  function get(provider){
    if(handles.has(provider))return handles.get(provider)
    try{
      const ref=browser.sessionStorage.getItem(key(provider))
      if(valid(ref))return ref
    }catch{ /* temporary storage can be disabled */ }
  }
  function save(provider,ref){
    if(ref&&!valid(ref))throw new Error('无效的扫码会话。')
    handles.set(provider,ref)
    try{
      if(ref)browser.sessionStorage.setItem(key(provider),ref)
      else browser.sessionStorage.removeItem(key(provider))
    }catch{ /* keep this page usable with temporary memory only */ }
  }
  async function request(query,signal){
    const manual=query.kind==='tracks'
    const path=manual?'music-library':'music-session'
    const header=manual?'X-Ameto-Library':'X-Ameto-Session'
    const url=new URL('../api/ameto/'+path,import.meta.url)
    let response
    try{
      response=await send(url,{
        method:'POST',credentials:manual?'omit':'same-origin',referrerPolicy:'same-origin',
        cache:'no-store',redirect:'error',headers:{[header]:JSON.stringify(query)},signal,
        keepalive:query.action==='cancel'||query.action==='logout'
      })
    }catch{
      throw new Error('网络连接失败，请重试。')
    }
    if(!response.headers.get('content-type')?.includes('application/json')){
      throw new Error('当前站点未启用音乐服务。')
    }
    const data=await response.json().catch(()=>null)
    if(response.status===429)throw new Error('扫码请求过于频繁，请稍后重试。')
    if(!response.ok||!data)throw new Error(manual&&data?.message||'音乐服务暂时不可用，请稍后重试。')
    if(manual&&(data.id!==query.id||data.provider!=='qq'||!Array.isArray(data.items)))throw new Error('曲目数据不完整。')
    if(!manual&&!['waiting','confirm','authorized','signedOut','expired','denied','unavailable'].includes(data.state)){
      throw new Error('平台返回的登录状态无效。')
    }
    return data
  }
  function forget(provider,session,action='cancel'){
    if(get(provider)===session)save(provider,undefined)
    if(session)void request({provider,session,action},AbortSignal.timeout(8500)).catch(()=>{})
  }
  return {get,save,forget,request}
}
