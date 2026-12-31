import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createOrder} from '../public/ameto/music-order.js'
import {parseMusicLink,playerFor,resolveNeteaseShare} from '../public/ameto/music-links.js'
import {neteaseShare} from '../functions/api/ameto/netease-share.ts'

test('list wraps in both directions, single repeat only changes automatic advance',()=>{
  const order=createOrder()
  const q=['a','b','c']
  assert.equal(order.step(q,'c','list',1,true),'a')
  assert.equal(order.step(q,'a','list',-1),'c')
  assert.equal(order.step(q,'a','one',1,true),'a')
  assert.equal(order.step(q,'a','one',1),'b')
  assert.equal(order.step(q,'a','one',-1),'c')
  for(const mode of ['one','list','shuffle'])assert.equal(order.step(['b'],'b',mode,1,true),'b')
})

test('shuffle plays each song once per round, including short favorites lists',()=>{
  for(const count of [2,3,5,26,63]){
    for(const random of [()=>0,()=>.5,()=>.999999]){
      const q=Array.from({length:count},(_,i)=>i)
      const order=createOrder(random)
      let last=q.at(-1)
      for(let round=0;round<5;round++){
        const heard=new Set(round?[]:[last])
        for(let i=heard.size;i<count;i++){
          const next=order.step(q,last,'shuffle',1,true)
          assert.notEqual(next,last)
          heard.add(next)
          last=next
        }
        assert.deepEqual(heard,new Set(q))
      }
    }
  }
})

test('shuffle back/forward retraces history and reset discards the former queue',()=>{
  const order=createOrder(()=>.4)
  const q=['a','b','c','d']
  let song=q[1]
  const history=[song]
  for(let i=0;i<7;i++)history.push(song=order.step(q,song,'shuffle',1))
  for(const prev of history.slice(0,-1).reverse()){
    song=order.step(q,song,'shuffle',-1)
    assert.equal(song,prev)
  }
  for(const next of history.slice(1)){
    song=order.step(q,song,'shuffle',1)
    assert.equal(song,next)
  }
  order.reset()
  assert.equal(order.step(['x','y'],'y','shuffle',1),'x')
})

test('shared text and iframe markup become canonical provider links',()=>{
  const links=[
    ['分享《测试》 https://c6.y.qq.com/base/fcgi-bin/u?__=xyz_Ab-2&from=mobile','qq/share/xyz_Ab-2','i.y.qq.com'],
    ['https://i.y.qq.com/n2/m/outchain/player/index.html?shorttag=ABC123','qq/share/ABC123','i.y.qq.com'],
    ['(https://y.qq.com/n/ryqq/songDetail/123456).','qq/song/123456','i.y.qq.com'],
    ['https://i.y.qq.com/v8/playsong.html?songid=1234567890&songtype=0','qq/song/1234567890','i.y.qq.com'],
    ['https://music.163.com/#/song?id=1234567890&userid=900','netease/song/1234567890','music.163.com'],
    ['https://y.music.163.com/m/playlist?id=1234567890','netease/playlist/1234567890','music.163.com'],
    ['https://music.163.com/#/playlist?id=12345678901234567890','netease/playlist/12345678901234567890','music.163.com'],
    ['https://music.163.com/song/789456','netease/song/789456','music.163.com'],
    ['<iframe src="//music.163.com/outchain/player?type=1&amp;id=321&amp;auto=1"></iframe>','netease/album/321','music.163.com'],
    ['https://open.spotify.com/intl-zh/track/abcdefghijklmnopqrstuv?si=remove','spotify/track/abcdefghijklmnopqrstuv','open.spotify.com'],
    ['https://music.apple.com/cn/album/example/11111?i=2222','apple/song/2222','embed.music.apple.com']
  ]
  for(const [raw,id,host] of links){
    const item=parseMusicLink(raw)
    assert.equal(item.id,id)
    assert.equal(new URL(item.embed).hostname,host)
    assert.equal(new URL(item.embed).protocol,'https:')
    assert.doesNotMatch(item.url+item.embed,/userid=|auto=1|from=|si=remove/)
    assert.deepEqual(parseMusicLink(item.url),item)
  }
})

test('QQ account pages are never player destinations',()=>{
  assert.equal(parseMusicLink('https://y.qq.com/n/ryqq_v2/profile'),null)
  assert.equal(parseMusicLink('https://y.qq.com/login?next=https://example.org/'),null)
  assert.equal(playerFor('qq','playlist','123'),null)
  assert.equal(playerFor('qq','profile','123'),null)
  assert.equal(playerFor('qq','song','https://example.org'),null)
  assert.match(playerFor('qq','song','456').embed,/outchain\/player\/index.html\?songid=456/)
  assert.match(playerFor('netease','song','123').embed,/outchain\/player\?type=2&id=123/)
})

test('existing QQ web links retain their IDs but cannot embed the full music site',()=>{
  for(const [link,route] of [
    ['https://y.qq.com/n/ryqq/songDetail/001ExampleMID','songDetail/001ExampleMID'],
    ['https://y.qq.com/n/ryqq/playlist/1234567?from=app','playlist/1234567'],
    ['https://i.y.qq.com/n2/m/share/details/taoge.html?id=123456','playlist/123456'],
    ['https://i2.y.qq.com/a/playlist/1234567','playlist/1234567'],
    ['https://i2.y.qq.com/a/album/abc123','albumDetail/abc123']
  ]){
    const item=parseMusicLink(link)
    assert.equal(item.url,'https://y.qq.com/n/ryqq_v2/'+route)
    assert.equal(item.embed,'')
    assert.equal(item.resourceId,route.split('/')[1])
    assert.deepEqual(parseMusicLink(item.url),item)
  }
})

test('NetEase playlist IDs match full URLs, short links stay editable without navigation',()=>{
  const id='12345678901234567890'
  const playlist=parseMusicLink(id)
  assert.deepEqual(playlist,parseMusicLink('https://music.163.com/#/playlist?id='+id))
  assert.equal(playlist.embed,'https://music.163.com/outchain/player?type=0&id='+id+'&auto=0&height=330')
  const short=parseMusicLink('https://163cn.tv/xyzAbC')
  assert.equal(short.embed,'')
  assert.deepEqual(parseMusicLink(short.url),short)
  for(const value of ['0','-123','12x34',id+'1'])assert.equal(parseMusicLink(value),null)
})

test('NetEase short shares use one HEAD and return just the canonical resource',async()=>{
  const item=parseMusicLink('分享「示例」 https://163cn.tv/example_1?user=ignore')
  const requests=[]
  const resolved=await resolveNeteaseShare(item,async(url,init)=>{
    requests.push({url,init})
    return neteaseShare(init.method,init.headers['X-Ameto-Share'],async(url,init)=>{
      requests.push({url,init})
      return Response.redirect('https://y.music.163.com/m/playlist?id=9999999999999999&userid=8&uct2=tracking',302)
    })
  })
  assert.deepEqual(resolved,parseMusicLink('9999999999999999'))
  assert.equal(requests.length,2)
  const [client,server]=requests
  assert.equal(client.url.pathname.endsWith('/api/ameto/netease-share'),true)
  assert.equal(client.init.credentials,'omit')
  assert.equal(client.init.redirect,'error')
  assert.deepEqual(client.init.headers,{'X-Ameto-Share':'example_1'})
  assert.equal(server.url,'https://163cn.tv/example_1')
  assert.equal(server.init.method,'HEAD')
  assert.equal(server.init.redirect,'manual')
  assert.equal(server.init.headers,undefined)
})

test('short links cannot trigger arbitrary redirects or an extra request',async()=>{
  let calls=0
  const invalid=async()=>{calls++;return new Response(null,{status:404})}
  assert.equal((await neteaseShare('GET','example',invalid)).status,405)
  for(const tag of ['../x','https://other.example','',null,undefined,['test'],'a'.repeat(101)]){
    assert.equal((await neteaseShare('POST',tag,invalid)).status,400)
  }
  assert.equal(calls,0)
  for(const location of ['https://music.163.com.invalid/playlist?id=1','https://163cn.tv/other',
    'https://example.org/playlist?id=1','https://music.163.com:8888/playlist?id=1',
    'https://music.163.com/playlist?id=bad','https://music.163.com/auth?code=abc']){
    const response=await neteaseShare('POST','sample',async()=>Response.redirect(location,302))
    assert.equal(response.status,422)
    assert.deepEqual(await response.json(),{})
  }
  const short=parseMusicLink('https://163cn.tv/demo')
  assert.equal(await resolveNeteaseShare(short,async()=>new Response('<!doctype html>')),null)
  assert.equal(await resolveNeteaseShare(short,async()=>Response.json({url:'https://y.qq.com/playlist/123'})),null)
  assert.equal(await resolveNeteaseShare(short,invalid),null)
  assert.equal(calls,1)
  const timeout=async()=>{throw new Error('network timeout')}
  assert.equal((await neteaseShare('POST','example',timeout)).status,502)
  assert.equal(await resolveNeteaseShare(short,timeout),null)
})

test('invalid and unrelated links never create a player',()=>{
  for(const url of ['','not a link','https://example.org/song?id=123','https://music.163.com.example.org/song?id=1',
    'https://y.qq.com@unrelated.example/?songid=1','https://music.163.com/song?id=-2',
    'ftp://music.163.com/song?id=1234','https://music.163.com:8443/song?id=12','https://y.qq.com/not-music',
    'https://music.163.com/outchain/player?type=7&id=12','<iframe src="javascript:void(0)"></iframe>']){
    assert.equal(parseMusicLink(url),null)
  }
})
