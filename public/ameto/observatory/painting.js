// All paths are in the coordinates of studio.webp. The telescope is in front
// of the glass. The four small panes are the gaps in its tripod and finder.
export const W=1672,H=941
export const pane=new Path2D(`
  M8 19 H1335 V415 L1332 418 L1327 415 L1326 411 L1314 402
  L1314 395 L1292 380 L1291 375 L1286 372 L1291 362 L1311 372
  Q1319 370 1318 360 L1304 350 L1300 345 L1295 345 L1265 327
  Q1256 328 1256 341 L1281 357 L1279 366 L1264 358 L1258 358
  L1179 308 L1177 304 L1130 275 L1128 272
  C1115 259 1095 278 1093 296 Q1092 309 1104 313
  L1157 344 L1161 344 L1203 370 Q1197 378 1201 384
  L1218 395 L1213 404 L1218 406 L1212 420 L1211 427
  Q1199 423 1200 435 Q1201 449 1215 442 L1229 446 L1229 452
  L1224 453 L1224 465 L1215 467 L1208 489 L1164 639 H7 Z
  M1276 366 L1284 359 L1281 366 Z
  M1335 433 L1330 437 L1315 431 Q1308 441 1301 431 L1302 428
  L1297 426 L1290 427 L1264 411 L1269 417 L1283 425
  Q1288 432 1281 432 L1258 418 L1249 419 L1247 424
  L1255 431 L1255 452 L1258 452 L1258 465 L1267 466 L1273 481
  L1300 573 Q1302 559 1309 558 L1335 559 Z
  M1231 487 L1231 608 L1194 607 Z
  M1191 617 L1229 619 L1231 639 H1185 Z
  M1252 489 L1290 602 L1289 608 H1252 Z
  M1253 620 L1285 617 L1279 639 H1253 Z`)

// The low blue ridgeline is the first cool edge below the peach horizon.
// Sample it once, then protect the narrow outlines of the high-rise buildings.
function skyline(art){
  const y0=477
  const data=art.getImageData(0,y0,1336,56).data
  const sky=new Path2D('M7 18V490')
  function ridge(a,b,threshold){
    for(let x=a;x<=b;x++){
      let row=0
      while(row<55&&data[(row*1336+x)*4]>threshold)row++
      sky.lineTo(x,y0+row+.4)
    }
  }
  ridge(7,999,133)
  const towers=[
    [1001,500],[1014,500],[1023,499],
    [1023,459],[1044.5,452],[1044.5,499],[1054,499],[1054,488],[1070,486],[1070,493],
    [1077,494],[1080,447],[1080,412],[1086,400],[1092,397],[1092,373],
    [1094,373],[1094,396],[1108,389],[1108,462],[1110,492],[1119,490],
    [1119,477],[1136,475],[1137,492],[1144,492],[1144,445],[1166,444],[1167,490],
  ]
  for(const [x,y] of towers)sky.lineTo(x,y)
  ridge(1168,1335,121)
  sky.lineTo(1336,18)
  sky.closePath()
  return sky
}

export function glow(g,x,y,r,color){
  const halo=g.createRadialGradient(x,y,0,x,y,r)
  halo.addColorStop(0,color)
  halo.addColorStop(1,color.slice(0,7)+'00')
  g.fillStyle=halo
  g.fillRect(x-r,y-r,2*r,2*r)
}

// Build a light map from the lit windows only. At noon they reflect sky light.
// After sunset they become small, saturated sources with a soft outer bloom.
function windowLights(g,horizon){
  const lamps=g.getImageData(0,383,1336,258)
  const values=lamps.data
  const off=new ImageData(lamps.width,lamps.height)
  for(let i=0;i<values.length;i+=4){
    const red=values[i],green=values[i+1],blue=values[i+2]
    values[i+3]=Math.max(0,Math.max(red,green)-133)*2.4
    if(blue>red+22 && green>152){
      values[i]=38
      values[i+1]=210
      values[i+2]=255
    }else if(blue>green && red>green+4){
      values[i]=255
      values[i+1]=40
      values[i+2]=182
    }else{
      values[i]=255
      values[i+1]=green*.91
      values[i+2]=blue*.62
    }
    off.data[i]=115
    off.data[i+1]=160
    off.data[i+2]=199
    off.data[i+3]=values[i+3]*.84
  }
  function map(image){
    const canvas=document.createElement('canvas')
    canvas.width=image.width
    canvas.height=image.height
    const c=canvas.getContext('2d')
    c.putImageData(image,0,0)
    c.save()
    c.globalCompositeOperation='destination-out'
    c.translate(0,-383)
    c.fill(horizon)
    c.restore()
    return canvas
  }
  const lampsAtNight=map(lamps),dayGlass=map(off)
  const blur=lampsAtNight.cloneNode()
  const b=blur.getContext('2d')
  b.clearRect(0,0,blur.width,blur.height)
  b.filter='blur(4px)'
  b.drawImage(lampsAtNight,0,0)
  return (day,night)=>{
    g.save()
    if(day>.001){
      g.globalAlpha=Math.min(day,1)
      g.drawImage(dayGlass,0,383)
    }
    if(night>0){
      g.globalCompositeOperation='lighter'
      g.globalAlpha=night*.57
      g.drawImage(lampsAtNight,0,383)
      g.globalAlpha=night*.60
      g.drawImage(blur,0,383)
      glow(g,1106,544,82,'#3cacf258')
      glow(g,924,548,68,'#ff41ac49')
      glow(g,790,568,72,'#947aef40')
    }
    g.restore()
  }
}
export async function plates(name){
  return Promise.all([name,'sky','clouds'].map(async file=>{
    const img=new Image()
    img.src=new URL('./'+file+'.webp',import.meta.url)
    await img.decode()
    return img
  }))
}

export function skyPainter(g,skies,clouds){
  function wash(color,alpha,mode='source-over'){
    if(alpha<=0)return
    g.save()
    g.globalCompositeOperation=mode
    g.globalAlpha=Math.min(1,alpha)
    g.fillStyle=color
    g.fillRect(0,0,W,H)
    g.restore()
  }

  function skyBand(img,index,count,alpha,offset){
    if(alpha<=0)return
    const height=img.height/count
    g.globalAlpha=alpha
    g.drawImage(img,0,index*height+3,img.width,height-6,-offset,12,1536,519)
    g.globalAlpha=1
  }
  function paintSky({hour,night,dusk},weather){
    // Move the clouds a little with local time, not with each timer session.
    const shift=90+69*Math.sin((hour-11)*Math.PI/12)
    const wet=weather!=='sun'
    const snow=weather==='snow'
    const day=Math.max(0,1-dusk-night)
    if(wet){
      skyBand(clouds,weather==='rain'?0:1,2,1,shift)
      wash('#233d58',weather==='cloud' ? .28:0)
      wash('#d48b90',dusk*.2,'screen')
      wash('#091932',night*(snow ? .61:weather==='cloud' ? .79:.66))
      glow(g,743,516,398,snow?'#b2ccff4e':'#c080bb42')
      return
    }
    // Composite weights add to one across dawn and dusk.
    skyBand(skies,0,3,1,shift)
    if(dusk>0)skyBand(skies,1,3,dusk/(day+dusk),shift)
    skyBand(skies,2,3,night,shift)
    if(dusk>.01){
      const x=hour<12?906:562
      const y=440+26*(hour<12?6-hour:hour-17)
      g.save()
      g.globalAlpha=dusk
      glow(g,x,y,181,'#ffdf8fa0')
      glow(g,x,y,55,'#fff5bbaa')
      g.fillStyle='#fff8d9'
      g.beginPath()
      g.arc(x,y,17,0,2*Math.PI)
      g.fill()
      g.restore()
    }
  }
  return {wash,paintSky}
}

export async function painting(g){
  const [room,skies,clouds]=await plates('studio')
  const {wash,paintSky}=skyPainter(g,skies,clouds)
  g.drawImage(room,0,0)
  const horizon=skyline(g)
  const windows=windowLights(g,horizon)
  const luminous=g.createLinearGradient(0,430,0,644)
  luminous.addColorStop(0,'#c5e6ffcc')
  luminous.addColorStop(.56,'#a3dafa73')
  luminous.addColorStop(1,'#d1e4f21a')
  const pool=g.createRadialGradient(1406,684,110,1406,684,704)
  pool.addColorStop(0,'#0d133100')
  pool.addColorStop(.38,'#0e193e4f')
  pool.addColorStop(1,'#08163aab')
  const haze=g.createLinearGradient(0,420,0,609)
  haze.addColorStop(0,'#a0c6ec00')
  haze.addColorStop(.69,'#99b2cd91')
  haze.addColorStop(1,'#a2cbfa00')
  return function paint(light,weather){
    const {night,dusk,power,hour}=light
    const day=1-dusk-night
    const sunny=weather==='sun'
    const snow=weather==='snow'
    // First light the whole interior. The lamp casts a warm pool at night.
    g.drawImage(room,0,0)
    wash(pool,night*.83+(!sunny ? .3:0))
    wash('#cfeeff',day*(sunny ? .13:.07),'screen')
    wash('#fbb076',dusk*.14,'screen')
    if(sunny && power>0){
      g.save()
      const x=420+60*(hour-11)
      const beam=g.createLinearGradient(x-460,760,x+380,1070)
      beam.addColorStop(0,'#fff1d300')
      beam.addColorStop(.3,'#ffefce6e')
      beam.addColorStop(.6,'#ffffed26')
      beam.addColorStop(1,'#fff4bd00')
      g.globalCompositeOperation='screen'
      g.globalAlpha=power*.72
      g.fillStyle=beam
      g.fillRect(0,643,W,298)
      g.restore()
    }
    // Then re-expose just the view through the glass. The hills and buildings
    // remain on the very same pixels even during fast daylight scrubbing.
    g.save()
    g.clip(pane)
    g.drawImage(room,0,0)
    wash('#09205a',night*.23,'multiply')
    wash('#131a46',night*.115)
    wash(luminous,day*(sunny ? .55:.39),'screen')
    wash('#bea9ae',day*(sunny ? .07:.01))
    wash('#ffc892',dusk*.24,'screen')
    if(!sunny){
      wash('#40516a',snow ? .12:.29,'multiply')
      wash(haze,(snow ? .95:.53)*(1-.63*night))
    }
    windows(day,Math.min(1,night+.4*dusk+(!sunny ? .08:0)))
    g.save()
    g.clip(horizon)
    paintSky(light,weather)
    g.restore()
    if(sunny&&dusk>0){
      g.globalAlpha=dusk
      glow(g,hour<12?906:562,525,191,'#ffbd7a46')
    }
    g.restore()
    g.save()
    g.globalCompositeOperation='screen'
    g.globalAlpha=.35+.55*night
    glow(g,1401,496,108,'#ffbf5c69')
    glow(g,1305,792,255,'#ffa34429')
    g.restore()
  }
}
