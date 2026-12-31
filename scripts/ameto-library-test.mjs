import {test} from 'node:test'
import assert from 'node:assert/strict'
import {musicSession} from '../functions/api/ameto/music-session.ts'
import {musicLibrary} from '../functions/api/ameto/music-library.ts'
import {musicSessions} from '../public/ameto/music-session.js'

const origin='https://ameto.test'
const secret=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
const sample=()=>({
  start:{qr:'qqmusic://qq.com/other/openid?p=offline-test',challenge:'challenge-placeholder',token:'anonymous-placeholder',expiresIn:300},
  poll:{state:'authorized',token:'account-placeholder',expiresIn:4000},
  lists:{items:[{id:'internal-list-id',title:'测试歌单',cover:'https://unrelated.example/e',count:3,private:'ignore'}],total:1},
  tracks:{items:[{title:'测试曲目',artist:'测试作者',webId:'89',audioUrl:'ignore'},{title:'不可播放',webId:'opaque-id'}],total:2},
  logout:{state:'signedOut'}
})
function fixture(values=sample()){
  const calls=[]
  const env={AMETO_MUSIC_SESSION_KEY:secret(),AMETO_QQ_MUSIC:{async fetch(url,init){
    const op=new URL(url).pathname.slice(1)
    assert.equal(new URL(url).origin,'https://qq-music.internal')
    calls.push({op,args:JSON.parse(init.body)})
    return Response.json(values[op])
  }}}
  return {env,values,calls}
}
async function call(env,action,params={},opts={}){
  const {provider='qq',cookie='',headers={},method='POST',send=()=>{throw new Error('No network in tests')}}=opts
  const req=new Request(origin+'/api/ameto/music-session',{method,headers:{
    origin,cookie,'X-Ameto-Session':JSON.stringify({provider,action,...params}),...headers
  }})
  const res=await musicSession(req,env,send)
  const data=await res.json()
  assert.equal(res.headers.get('Cache-Control'),'private, no-store')
  const raw=res.headers.get('Set-Cookie')||''
  assert.doesNotMatch(JSON.stringify(data)+raw,/account-placeholder|challenge-placeholder|anonymous-placeholder|internal-list-id|private-key|refresh-placeholder|audioUrl/)
  return {status:res.status,data,raw,cookie:raw.split(';')[0]}
}
async function authorize(env,opts={}){
  const started=await call(env,'start',{},opts)
  assert.equal(started.data.state,'waiting')
  const id={session:started.data.session}
  const success=await call(env,'poll',id,{...opts,cookie:started.cookie})
  assert.equal(success.data.state,'authorized')
  return {id,cookie:success.cookie}
}

test('no credentials disables both logins immediately, without a sample or outgoing request',async()=>{
  for(const provider of ['qq','netease']){
    for(const action of ['status','start']){
      const out=await call({},action,{},{provider})
      assert.deepEqual(out.data,{state:'unavailable'})
      assert.equal(out.raw,'')
    }
  }
  assert.equal((await call({AMETO_MUSIC_SESSION_KEY:secret()},'start')).data.state,'unavailable')
  assert.equal((await call({...fixture().env,AMETO_MUSIC_SESSION_KEY:'bad'},'start')).data.state,'unavailable')
})

test('only same-origin POST is accepted and visitors cannot submit IDs, login links or credentials',async()=>{
  const {env,calls}=fixture()
  assert.equal((await call(env,'start',{},{method:'GET'})).status,405)
  assert.equal((await call(env,'start',{},{headers:{origin:'https://untrusted.example'}})).status,403)
  assert.equal((await call(env,'start',{},{headers:{'sec-fetch-site':'cross-site'}})).status,403)
  for(const args of [{id:'123'},{profile:'any'},{userId:'123'},{token:'injected'},{qr:'https://example.org'}, {offset:-1}]){
    assert.equal((await call(env,'lists',args)).status,400)
  }
  assert.equal((await call(env,'search')).status,400)
  assert.equal((await call(env,'poll')).status,400)
  assert.equal(calls.length,0)
})

test('official QR stays server-generated and expires, waiting and confirmation do not grant access',async()=>{
  const {env,values,calls}=fixture()
  values.start.expiresIn=900
  const {data,cookie,raw}=await call(env,'start')
  assert.match(data.image,/^data:image\/gif;base64,R0lG/)
  assert.deepEqual(Object.keys(data).sort(),['expiresIn','image','session','state'])
  assert.match(raw,/HttpOnly; SameSite=Strict; Path=\/api\/ameto\/music-session; Max-Age=300; Secure/)
  const id={session:data.session}
  for(const state of ['waiting','confirm']){
    values.poll={state}
    assert.deepEqual((await call(env,'poll',id,{cookie})).data,{state})
    assert.equal((await call(env,'lists',id,{cookie})).data.state,'signedOut')
  }
  values.poll={state:'expired'}
  const expired=await call(env,'poll',id,{cookie})
  assert.equal(expired.data.state,'expired')
  assert.match(expired.raw,/Max-Age=0/)
  assert.equal(calls.some(c=>c.op==='lists'),false)
})

test('visitors are isolated, including list selections; arbitrary and altered cookies grant nothing',async()=>{
  const {env,calls}=fixture()
  const a=await authorize(env),b=await authorize(env)
  assert.notEqual(a.id.session,b.id.session)
  assert.equal((await call(env,'lists',a.id,{cookie:b.cookie})).data.state,'expired')
  const reassigned=a.cookie.replace(a.id.session,b.id.session)
  assert.equal((await call(env,'lists',b.id,{cookie:reassigned})).data.state,'expired')
  assert.equal((await call(env,'lists',a.id,{cookie:a.cookie.slice(0,-5)+'ABCD='})).data.state,'expired')
  const list=await call(env,'lists',a.id,a)
  const entry=list.data.items[0]
  assert.equal(entry.title,'测试歌单')
  assert.equal(entry.cover,'')
  assert.equal(entry.private,undefined)
  assert.equal((await call(env,'tracks',{...b.id,list:entry.list},b)).status,400)
  const tracks=await call(env,'tracks',{...a.id,list:entry.list},a)
  assert.deepEqual(tracks.data.items,[{title:'测试曲目',artist:'测试作者',id:'89'},{title:'不可播放',artist:'',id:''}])
  assert.equal(calls.at(-1).args.id,'internal-list-id')
  assert.equal(calls.at(-1).args.token,'account-placeholder')
  const logout=await call(env,'logout',a.id,a)
  assert.deepEqual(logout.data,{state:'signedOut'})
  assert.match(logout.raw,/Max-Age=0/)
  assert.equal((await call(env,'status',a.id)).data.state,'expired')
  assert.equal((await call(env,'status',b.id,b)).data.state,'authorized')
})

test('untrusted QR, denial and cancellation never produce a login',async()=>{
  const {env,values}=fixture()
  for(const qr of ['https://y.qq.com.example.org/login','https://y.qq.com@evil.example','javascript:alert(1)','data:image/png,hello']){
    values.start.qr=qr
    assert.equal((await call(env,'start')).status,502)
  }
  values.start=sample().start
  const s=await call(env,'start')
  const id={session:s.data.session}
  values.poll={state:'denied'}
  assert.equal((await call(env,'poll',id,s)).data.state,'denied')
  const closed=await call(env,'cancel',id,s)
  assert.equal(closed.data.state,'signedOut')
  assert.match(closed.raw,/Max-Age=0/)
})

test('saved QQ playlist shares reject profile queries, hidden lists and mismatched results',async()=>{
  let n=0
  const query=(value,record)=>musicLibrary('POST',JSON.stringify(value),async()=>{
    n++
    return Response.json({code:0,cdlist:[record]})
  })
  for(const provider of ['qq','netease']){
    assert.equal((await query({provider,kind:'lists',id:'1'})).status,400)
  }
  assert.equal(n,0)
  const track={kind:'tracks',provider:'qq',id:'776'}
  const list={disstid:776,dir_show:1,songlist:[{songid:3,songname:'曲目',singer:[{name:'歌手'}],url:'ignore'}]}
  assert.equal((await query(track,{...list,dir_show:0})).status,422)
  assert.equal((await query(track,{...list,disstid:456})).status,422)
  assert.deepEqual((await (await query(track,list)).json()).items,[{id:'3',title:'曲目',artist:'歌手'}])
})

test('the tab stores no account or login data, keeps independent references, and forgets on logout',async()=>{
  const storage=()=>{const map=new Map()
    return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
  }
  const browser={sessionStorage:storage(),localStorage:storage()}
  const mock=async()=>Response.json({state:'signedOut'})
  const one=musicSessions(browser,mock)
  const two=musicSessions({...browser,sessionStorage:storage()},mock)
  const first=crypto.randomUUID(),second=crypto.randomUUID()
  one.save('qq',first)
  two.save('qq',second)
  assert.equal(musicSessions(browser,mock).get('qq'),first)
  one.forget('qq',first,'logout')
  assert.equal(one.get('qq'),undefined)
  assert.equal(two.get('qq'),second)
  assert.equal(two.get('netease'),undefined)
  assert.throws(()=>two.save('qq','not-a-session'))
  await assert.rejects(musicSessions({},async()=>new Response('<html/>')).request({action:'status'}),/未启用/)
})

test('NetEase OpenAPI signs each server call and preserves opaque list IDs without inventing playback URLs',async()=>{
  const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])}
  const pair=await crypto.subtle.generateKey(alg,true,['sign','verify'])
  const env={
    AMETO_MUSIC_SESSION_KEY:secret(), AMETO_NETEASE_APP_ID:'offline-sample',
    AMETO_NETEASE_PRIVATE_KEY:btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('pkcs8',pair.privateKey)))),
    AMETO_NETEASE_DEVICE:JSON.stringify({channel:'test',deviceType:'test',appVer:'1.0.0',os:'test',
      osVer:'1',brand:'test',model:'test',netStatus:'test'})
  }
  const calls=[]
  const send=async(url,init)=>{
    assert.equal(init.method,'POST')
    assert.equal(init.redirect,'error')
    assert.ok(url.startsWith('https://openapi.music.163.com/openapi/music/basic/'))
    assert.equal(new URL(url).search,'')
    const params=new URLSearchParams(init.body)
    const signature=Uint8Array.from(atob(params.get('sign')),c=>c.charCodeAt(0))
    params.delete('sign')
    const canonical=Array.from(params.keys()).sort().map(k=>k+'='+params.get(k)).join('&')
    assert.equal(await crypto.subtle.verify(alg,pair.publicKey,signature,new TextEncoder().encode(canonical)),true)
    const device=JSON.parse(params.get('device'))
    const body=JSON.parse(params.get('bizContent'))
    const token=params.get('accessToken')
    assert.match(device.deviceId,/^[a-f0-9]{32}$/)
    calls.push(device.deviceId)
    const ok=data=>Response.json({code:200,data})
    if(url.endsWith('/oauth2/login/anonymous')){
      assert.equal(token,null)
      assert.equal(body.clientId,env.AMETO_NETEASE_APP_ID)
      return ok({accessToken:'anonymous-placeholder'})
    }
    if(url.endsWith('/oauth2/qrcodekey/get/v2')){
      assert.equal(token,'anonymous-placeholder')
      assert.deepEqual(body,{type:2,expiredKey:'300'})
      return ok({uniKey:'challenge-placeholder',qrCodeUrl:'https://music.163.com/#offline-test'})
    }
    if(url.endsWith('/device/login/qrcode/get')){
      assert.equal(token,'anonymous-placeholder')
      assert.equal(body.key,'challenge-placeholder')
      return ok({status:803,accessToken:{accessToken:'account-placeholder',refreshToken:'refresh-placeholder',expireTime:7200}})
    }
    assert.equal(token,'account-placeholder')
    if(url.endsWith('/playlist/created/get/v2')){
      assert.deepEqual(body,{limit:100,offset:0})
      return ok({recordCount:101,records:[{id:'internal-list-id',name:'自建歌单',trackCount:1}]})
    }
    if(url.endsWith('/playlist/song/list/get/v5')){
      assert.equal(body.playlistId,'internal-list-id')
      return ok({trackCount:1,tracks:[{id:'opaque-id',name:'曲名',artists:[{name:'作者'}]}]})
    }
    assert.fail('Unexpected path')
  }
  const opts={provider:'netease',send}
  const a=await authorize(env,opts)
  const auth={...opts,cookie:a.cookie}
  const lists=await call(env,'lists',a.id,auth)
  assert.equal(lists.data.next,100)
  assert.equal(lists.data.items[0].title,'自建歌单')
  const tracks=await call(env,'tracks',{...a.id,list:lists.data.items[0].list},auth)
  assert.deepEqual(tracks.data.items,[{title:'曲名',artist:'作者',id:''}])
  assert.equal(calls.length,5)
  assert.equal(new Set(calls).size,1)
})

