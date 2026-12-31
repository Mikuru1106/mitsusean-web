// Coordinates follow the uncut 1440 × 810 illustration. Paint low-frequency
// light, never the movie frames. The original lines and moving details stay sharp.
const W=1440,H=810
const fill=(g,color)=>{g.fillStyle=color;g.fillRect(0,0,W,H)}
function pool(g,x,y,rx,ry,color,angle=0,core=0){
  g.save()
  g.translate(x,y)
  g.rotate(angle)
  g.scale(rx,ry)
  const gradient=g.createRadialGradient(0,0,core,0,0,1)
  gradient.addColorStop(0,color)
  gradient.addColorStop(1,color.slice(0,7)+'00')
  g.fillStyle=gradient
  g.fillRect(-1,-1,2,2)
  g.restore()
}

// A shallow angle at golden hour casts long bars of light across the books.
function windowLight(g,slope,color,stops){
  const d=(H+W*slope)/(1+slope*slope)
  const gradient=g.createLinearGradient(0,0,d*slope,d)
  for(const [at,alpha] of stops)gradient.addColorStop(at,color+alpha)
  fill(g,gradient)
}

function noon(tint,light){
  fill(tint,'#deefff')
  pool(tint,925,345,645,540,'#fffcf6',0,.24)
  pool(tint,132,735,488,280,'#fff6de',-.3)
  pool(tint,940,321,146,122,'#fff6ec',.37,.28)
  fill(light,'#050a12')
  pool(light,248,70,665,643,'#4a7c98')
  pool(light,1235,-66,550,541,'#fbe6bd9e',-.25)
  pool(light,126,732,515,435,'#ffecb647')
  windowLight(light,1.16,'#fff5d6',[
    [.06,'00'],[.16,'30'],[.26,'0a'],[.30,'08'],[.32,'25'],[.43,'2c'],[.45,'00'],
    [.48,'00'],[.5,'21'],[.58,'15'],[.68,'00'],
  ])
}

function sunset(tint,light){
  fill(tint,'#775975')
  pool(tint,1350,56,795,765,'#ffba78',-.3,.18)
  pool(tint,525,378,609,259,'#ffc386',-.48)
  pool(tint,260,749,537,272,'#f39a55',-.42)
  pool(tint,680,610,333,310,'#ffd598')
  windowLight(tint,.49,'#ffcb82',[
    [.25,'00'],[.33,'73'],[.384,'b4'],[.397,'00'],[.435,'00'],[.451,'e0'],
    [.547,'e0'],[.56,'00'],[.572,'00'],[.585,'8a'],[.628,'65'],[.65,'00'],
  ])
  pool(tint,946,316,174,133,'#ffe4c9',.5,.30)
  pool(tint,582,322,138,142,'#ffd6aa')
  fill(light,'#0f0418')
  pool(light,1389,38,675,455,'#ff82279c',-.4,.16)
  pool(light,794,55,821,298,'#fc6b1b61',-.47)
  pool(light,323,552,430,303,'#f8761b39',-.4)
  windowLight(light,.49,'#ff9b34',[
    [.13,'00'],[.30,'16'],[.38,'29'],[.4,'00'],[.433,'00'],[.452,'42'],
    [.517,'2f'],[.548,'30'],[.564,'00'],[.567,'00'],[.585,'1e'],[.633,'0e'],[.65,'00'],
  ])
  pool(light,963,304,282,253,'#100418bc',.4,.36)
  pool(light,573,326,126,92,'#13051a6e',.21,.4)
}

function lamplight(tint,light,{x,y,scale}){
  // Cold ambient light outside the pool. Separate falloffs for the foreground,
  // the face and the shelf keep the whole room from getting an orange tint.
  fill(tint,'#203162')
  pool(tint,1005,397,613,535,'#625f94',.2)
  pool(tint,1213,122,281,136,'#b2a4d3',.77,.16)
  pool(tint,938,726,320,404,'#58547e',.4)
  pool(tint,436,358,233,318,'#da853e',.33)
  pool(tint,269,635,407,225,'#da9148',-.23,.06)
  pool(tint,694,437,450,421,'#feae66',.45)
  pool(tint,918,315,234,222,'#ffc083',.4,.1)
  pool(tint,934,317,144,130,'#ffe6bd',.36,.25)
  pool(tint,545,302,250,191,'#ffdfae',.2,.15)
  pool(tint,699,598,264,260,'#ffc57b',-.41,.14)
  pool(tint,608,565,169,208,'#ffebbe',-.45,.32)
  pool(tint,628,708,149,104,'#f5b37a')
  pool(tint,x,y-17*scale,154*scale,132*scale,'#ffd796',.31,.37)

  fill(light,'#030719')
  pool(light,1385,143,545,650,'#2938785d')
  pool(light,1099,523,283,412,'#293f8522',.44)
  pool(light,185,681,332,143,'#ffa53d31',-.16)
  pool(light,597,556,196,143,'#ff982c36',.43)
  pool(light,616,615,134,30,'#ffca6549',.38)
  pool(light,859,373,157,196,'#ff882733',.19)
  pool(light,574,317,128,109,'#ffab3c22')
  // Light diffused by the opal glass, plus the warmer underside of the shade.
  pool(light,x-54,y+128,233,228,'#fd8b263f',.32)
  light.save()
  light.translate(x,y)
  light.rotate(Math.PI/10)
  light.scale(scale,scale)
  pool(light,0,30,243,208,'#ff92217d')
  pool(light,0,23,152,78,'#ffad48b6')
  pool(light,0,-46,123,66,'#101323dc',0,.33)
  pool(light,0,5,110,20,'#ffe49cce',0,.41)
  pool(light,0,10,56,37,'#fff5da',0,.16)
  light.restore()
}

// Each pair is a multiply pass (incident light) and a screen pass (bounce).
// Cache them so changing time only crossfades textures, even on a 4K film.
function paintPair(paint,fixture){
  const pair=Array.from({length:2},()=>{
    const sheet=document.createElement('canvas')
    sheet.width=960
    sheet.height=540
    const g=sheet.getContext('2d')
    g.scale(sheet.width/W,sheet.height/H)
    return g
  })
  paint(...pair,fixture)
  return pair.map(g=>g.canvas)
}

export function readingLight(film){
  const layers=['tint','light'].map(id=>document.getElementById(id).getContext('2d'))
  const lamp=document.getElementById('pendant')
  const viewport=document.getElementById('library-frame')
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const plates=[paintPair(noon),paintPair(sunset)]
  let current,frame,positionKey

  function render(weights){
    current=weights
    layers.forEach((layer,index)=>{
      layer.globalCompositeOperation='copy'
      weights.forEach((weight,i)=>{
        if(weight<=0)return
        layer.globalAlpha=weight
        layer.drawImage(plates[i][index],0,0)
        layer.globalCompositeOperation='lighter'
      })
    })
  }
  function position(){
    // Keep the shade inside the crop on tall phones and ultrawide monitors.
    const ratio=viewport.clientWidth/viewport.clientHeight
    const key=ratio<.56?0:ratio<.85?1:ratio>2.75?2:ratio>2?3:4
    if(positionKey===key)return
    positionKey=key
    const fixture=[
      {x:786,y:168,scale:.58},{x:742,y:170,scale:.72},
      {x:652,y:231,scale:.62},{x:606,y:188,scale:.78},
      {x:606,y:151,scale:1},
    ][key]
    lamp.style.left=100*fixture.x/W+'%'
    lamp.style.top=100*fixture.y/H+'%'
    lamp.style.width=100*220*fixture.scale/W+'%'
    plates[2]=paintPair(lamplight,fixture)
    if(current)render(current)
  }
  position()
  new ResizeObserver(position).observe(viewport)

  return function illuminate({hour,night,dusk},weather){
    const overcast=weather!=='sun'
    const evening=dusk*(hour<12 ? .58 : 1)*(overcast ? .55 : 1)
    const shade=night+(1-night)*(overcast ? .19 : 0)
    const weights=[1-shade-evening,evening,shade]
    const gain=1.025-.025*evening-.055*shade-(overcast ? .06 : 0)
    film.style.filter='brightness('+gain+') saturate('+(overcast ? .91 : 1.045)+')'
    cancelAnimationFrame(frame)
    if(!current||document.hidden||reduced.matches||weights.every((w,i)=>Math.abs(w-current[i])<.02)){
      render(weights)
      return
    }
    const start=performance.now(),from=current
    function animate(now){
      const t=Math.max(0,Math.min(1,(now-start)/650))
      const k=t*t*(3-2*t)
      render(weights.map((w,i)=>from[i]+(w-from[i])*k))
      if(t<1)frame=requestAnimationFrame(animate)
    }
    frame=requestAnimationFrame(animate)
  }
}
