// Accept copied share text or the src of a provider's iframe. Never inject the
// pasted markup or use an arbitrary URL as the source of an embedded player.
export const providers={
  qq:'QQ 音乐',netease:'网易云音乐',spotify:'Spotify',apple:'Apple Music'
}
const types={song:'单曲',playlist:'歌单',album:'专辑',track:'单曲',program:'电台节目'}
const numeric=value=>/^[1-9]\d{0,19}$/.test(value||'')
export const numericId=value=>typeof value==='string'&&numeric(value)
const code=value=>/^[\w-]{2,100}$/.test(value||'')
const qqPlayer='https://i.y.qq.com/n2/m/outchain/player/index.html'
const qqWeb='https://y.qq.com/n/ryqq_v2/'
const neteasePlayer='https://music.163.com/outchain/player'

function entry(provider,type,id,url,embed='',height=100){
  return {provider,type,resourceId:id,id:provider+'/'+type+'/'+id,url,embed,height,
    name:providers[provider]+' · '+(types[type]||'分享')+' '+id.slice(0,24)}
}

function qq(url){
  const p=url.searchParams
  const id=p.get('songid')||p.get('songId')
  const short=p.get('__')||p.get('shorttag')
  if(numeric(id)){
    return entry('qq','song',id,'https://i.y.qq.com/v8/playsong.html?songid='+id,
      qqPlayer+'?songid='+id+'&songtype=0',76)
  }
  if(code(short)&&/\/(?:fcgi-bin\/u|outchain\/player\/index\.html)\/?$/i.test(url.pathname)){
    const host=/^c\d*\.y\.qq\.com$/.test(url.hostname)?url.hostname:'c.y.qq.com'
    return entry('qq','share',short,'https://'+host+'/base/fcgi-bin/u?__='+short,
      qqPlayer+'?shorttag='+short,76)
  }
  // Preserve saved web links for identification, never load an entire music site.
  const route=url.pathname.match(/\/(songDetail|song|playlist|albumDetail|album|playsquare)\/([\w-]+)\/?$/i)
  const kind=route?.[1].toLowerCase()
  const type=kind?.startsWith('album')?'album':kind?.startsWith('play')?'playlist':'song'
  const playlist=p.get('disstid')||(/\/taoge\.html$/i.test(url.pathname)?p.get('id'):null)
  const value=route?.[2]||playlist||p.get('songmid')||p.get('songMid')
  if(!code(value))return null
  const resource=!route&&playlist?'playlist':type
  if(resource==='song'&&numeric(value))return qq(new URL('https://i.y.qq.com/?songid='+value))
  const page={song:'songDetail',playlist:'playlist',album:'albumDetail'}[resource]
  const address=qqWeb+page+'/'+value
  return entry('qq',resource,value,address)
}

export function playerFor(provider,type,id){
  if(!numeric(id))return null
  if(provider==='qq'&&type==='song')return qq(new URL('https://i.y.qq.com/v8/playsong.html?songid='+id))
  if(provider==='netease'&&(type==='song'||type==='playlist')){
    return netease(new URL('https://music.163.com/'+type+'?id='+id))
  }
  return null
}

function netease(url){
  if(url.hostname==='163cn.tv'){
    const tag=url.pathname.split('/')[1]
    return code(tag)?entry('netease','share',tag,'https://163cn.tv/'+tag):null
  }
  const route=url.hash.startsWith('#/')?new URL(url.origin+url.hash.slice(1)):url
  const match=route.pathname.match(/\/(song|playlist|album|program)(?:\/(\d+))?\/?$/i)
  const kinds=['playlist','album','song','program']
  const type=route.pathname==='/outchain/player'?kinds[route.searchParams.get('type')]:match?.[1].toLowerCase()
  const id=route.searchParams.get('id')||match?.[2]
  if(!kinds.includes(type)||!numeric(id))return null
  const height=type==='playlist'||type==='album'?330:66
  return entry('netease',type,id,'https://music.163.com/#/'+type+'?id='+id,
    neteasePlayer+'?type='+kinds.indexOf(type)+'&id='+id+'&auto=0&height='+height,height+20)
}

export function parseMusicLink(text){
  if(typeof text!=='string'||text.length>4096)return null
  const raw=text.trim().replaceAll('&amp;','&')
  // An ID can also be copied from a NetEase playlist, without leaving the room.
  if(numeric(raw))return netease(new URL('https://music.163.com/playlist?id='+raw))
  const src=raw.match(/<iframe\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i)?.[1]||
    raw.match(/https?:\/\/[^\s<>"'，。！？、【】）「」》]+|^\/\/\S+/i)?.[0]?.replace(/[.,)!;]+$/,'')
  if(!src)return null
  let url
  try{url=new URL(src.startsWith('//')?'https:'+src:src)}catch{return null}
  if(!/^https?:$/.test(url.protocol)||url.username||url.password||url.port)return null
  const host=url.hostname
  if(host==='y.qq.com'||host.endsWith('.y.qq.com'))return qq(url)
  if(['music.163.com','y.music.163.com','m.music.163.com','163cn.tv'].includes(host))return netease(url)
  if(host==='open.spotify.com'){
    const match=url.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|playlist|album)\/([a-zA-Z0-9]{22})\/?$/i)
    if(!match)return null
    const [,type,id]=match
    return entry('spotify',type,id,'https://open.spotify.com/'+type+'/'+id,
      'https://open.spotify.com/embed/'+type+'/'+id,type==='track'?152:352)
  }
  if(['music.apple.com','embed.music.apple.com'].includes(host)){
    const match=url.pathname.match(/^\/[a-z]{2}\/(album|song|playlist)\/(?:[^/]+\/)?([\w.-]{2,90})\/?$/i)
    if(!match)return null
    const track=url.searchParams.get('i')
    const path=url.pathname+(numeric(track)?'?i='+track:'')
    const type=numeric(track)?'song':match[1]
    return entry('apple',type,numeric(track)?track:match[2],'https://music.apple.com'+path,
      'https://embed.music.apple.com'+path,type==='song'?175:350)
  }
  return null
}

// Resolve on explicit save only. The server gets just the short code, never
// the pasted caption, a user-supplied URL or the visitor's credentials.
export async function resolveNeteaseShare(item,send=fetch){
  if(item?.provider!=='netease'||item.embed)return null
  try{
    const tag=new URL(item.url).pathname.slice(1)
    if(!code(tag))return null
    const response=await send(new URL('../api/ameto/netease-share',import.meta.url),{
      method:'POST',headers:{'X-Ameto-Share':tag},credentials:'omit',
      referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(6500)
    })
    if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return null
    const resolved=parseMusicLink((await response.json())?.url)
    return resolved?.provider==='netease'&&resolved.embed?resolved:null
  }catch{
    return null
  }
}
