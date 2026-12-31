import {painting} from './observatory/painting.js'
import {movement} from './observatory/motion.js'

// The film uses a rolled camera. Coordinates are measured on its 1440 x 810
// reference frame. Only the joinery follows the convergence of the bookshelves.
const angle=21*Math.PI/180
const views={
  side:{width:504,height:510,right:397,base:221,depth:1,lean:0,foot:346,crop:[226,57,588,580]},
  high:{width:924,height:322,right:747,base:-39,depth:.68,lean:.11,crop:[40,202,1038,435]},
}

// The books are stationary throughout the loop. Preserve the stepped spines,
// the inset between the covers and the top of the bottom book.
const books=new Path2D(`
  M311.6 169.1 L430 192.7 L527 281 V510 H170 L173.2 481.6
  Q173.9 476.6 180.2 478.5 L186.6 461.5 L184.1 458.4
  Q181.1 454.6 192.5 455 L193.9 453.4 L197.6 453.4
  Q201.5 446.6 205.2 435.7 L202.1 433.1
  Q200.6 427.3 207.6 426.5 L270.6 425.5 L273.4 405.4 L256.6 368
  Q255 361 260 362 L266.6 349 Q265 341 269 338.6 L279.5 340.1
  L277.4 328 Q277 323 282.7 325 L289.4 314.1 Q287 311 289 306.5
  Q285.5 300 288.8 292.4 L282.2 284.1 Q280.3 278.5 292.6 252.3
  L306.9 253.1 L293.1 236.7 Q292.2 232 304 208.1 L297.4 198.6
  Q294.5 182 311.6 169.1 Z`)

function texture(w,h){
  const sheet=document.createElement('canvas')
  sheet.width=w
  sheet.height=h
  return sheet.getContext('2d')
}
function palette(light,weather){
  const {night,dusk}=light
  const cloud=weather==='sun'?0:.16
  const k=night+(1-night)*cloud
  const z=dusk*(1-2*cloud)
  const mix=(a,b,c)=>'rgb('+[16,8,0].map(s=>Math.round((a>>s&255)*(1-k-z)+(b>>s&255)*z+(c>>s&255)*k)).join(',')+')'
  return [
    mix(0x151421,0x271625,0x060a1d),
    mix(0x392d30,0x53302c,0x10132b),
    mix(0x5f4743,0x84503b,0x1a1c38),
    mix(0x907466,0xbc8061,0x343455),
    mix(0xc6af94,0xffbf80,0x5f638d),
    mix(0xceefff,0xffdeac,0x84b7ff)
  ]
}

function surround(g,part,light,weather){
  const {right:R,base:B}=part
  const [ink,shadow,wood,polish,brass,edge]=palette(light,weather)
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)}
  function gradient(x,y,w,h,stops){
    const color=g.createLinearGradient(x,y,x+w,y+h)
    stops.forEach(([t,c])=>color.addColorStop(t,c))
    return color
  }
  // Interior reveal, recessed sash, sill and apron.
  rect(R,-414,60,B+432,ink)
  rect(R+2,-414,17,B+432,gradient(R,0,19,0,[[0,polish],[.15,wood],[.75,shadow],[1,ink]]))
  rect(R+17,-414,1.7,B+432,brass)
  rect(R+21,-414,27,B+432,gradient(R+21,0,27,0,[[0,polish],[.12,wood],[1,shadow]]))
  rect(R+46,-414,2,B+432,polish)
  rect(R+51,-414,7,B+432,shadow)
  g.save()
  g.translate(0,B)
  g.scale(1,part.depth)
  g.translate(0,-B)
  rect(-30,B,R+31,47,ink)
  rect(-30,B+1,R+36,8,wood)
  rect(-30,B+2,R+36,1.8,edge)
  rect(-30,B+7,R+36,1.4,shadow)
  rect(-30,B+11,R+49,5,polish)
  rect(-30,B+12,R+49,1.7,brass)
  rect(-30,B+18,R+96,16,gradient(0,B+18,0,16,[[0,wood],[.2,polish],[.7,polish],[1,brass]]))
  rect(-30,B+33,R+96,2,brass)
  rect(-30,B+35,R+96,5,wood)
  rect(-30,B+40,R+96,2,ink)
  rect(-30,B+42,R+90,5,shadow)
  if(part===views.side){
    // The window sits forward of the rear bookshelves. The wood below its
    // sill ends in a skirting board, with a shadow that stops before the desk.
    const top=B+46,foot=part.foot,post=240
    // Extend behind the stacked books so the angled wall can't end in a gap.
    const band=(y,h,c)=>rect(-18,y,R+60,h,c)
    band(top,foot-top,shadow)
    band(top,foot-top-11,gradient(0,top,0,foot-top-11,[
      [0,ink],[.24,shadow],[.91,wood],[1,shadow]
    ]))
    rect(post-6,top,12,foot-top-11,ink)
    rect(post-5,top,10,foot-top-11,wood)
    rect(post+3,top,1,foot-top-11,polish)
    band(foot-16,1.4,wood)
    band(foot-13,13,ink)
    band(foot-12,10,wood)
    band(foot-12,1.8,polish)
    band(foot-8,3,shadow)
    band(top,foot-top,gradient(82,top,220,28,[
      [0,'#807acc0a'],[.68,'#18172c18'],[1,'#110e2087']
    ]))
    band(foot,20,gradient(0,foot,0,20,[
      [0,'#08081ac9'],[.35,'#110a1861'],[1,'#09071100']
    ]))
  }
  rect(-30,B+48,R+90,2,ink)
  rect(-30,B+50,R+89,22,gradient(0,B+50,0,22,[[0,'#04081a88'],[1,'#04081a00']]))
  g.restore()
  const v=gradient(R-49,0,49,0,[[0,'#16193100'],[1,'#11153073']])
  rect(R-49,-410,49,B+410,v)
  rect(-30,B-32,R+30,32,gradient(0,B-32,0,32,[[0,'#16193100'],[1,'#14204673']]))
  // Reflected rails of the opposite bookcase in the glass
  g.save()
  g.beginPath()
  g.rect(-32,-400,R+32,B+400)
  g.clip()
  g.globalAlpha=.06
  g.transform(1,0,-.34,1,0,0)
  rect(258,-380,8,690,edge)
  rect(276,-380,58,690,edge)
  rect(350,-380,14,690,edge)
  rect(575,-380,33,690,edge)
  g.restore()
}

// Extend the scenery one pixel under the bevel and keep the weather one
// pixel inside. Both layers use the same continuous sheet of glass.
function aperture({right,base},inset){
  const path=new Path2D()
  path.rect(-12,-400,right+12-inset,base+400-inset)
  return path
}

export async function roomWindow(canvas,lamp){
  const bay=texture(1336,641)
  const paint=await painting(bay)
  const g=canvas.getContext('2d')
  let part,scale,background,trim,mask,glass

  function orient(ctx){
    ctx.scale(scale,scale)
    ctx.rotate(angle)
    ctx.transform(1,0,-part.lean,1,0,0)
  }

  function layout(view,resolution){
    part=views[view]
    scale=resolution
    const {width,height}=part
    canvas.style.width=width/1440*100+'%'
    canvas.style.height=height/810*100+'%'
    canvas.width=width*scale
    canvas.height=height*scale
    background=texture(canvas.width,canvas.height)
    trim=texture(canvas.width,canvas.height)
    mask=texture(canvas.width,canvas.height)
    glass=texture(canvas.width,canvas.height)

    // Cut out the same SVG and pivot used by the responsive reading light.
    mask.scale(scale,scale)
    if(view==='side')mask.fill(books)
    else if(lamp.naturalWidth){
      const x=parseFloat(lamp.style.left)*14.4,y=parseFloat(lamp.style.top)*8.1
      const size=parseFloat(lamp.style.width)*14.4/220
      mask.translate(x,y)
      mask.rotate(Math.PI/10)
      mask.scale(size,size)
      mask.filter='blur('+(.65*scale)+'px)'
      mask.drawImage(lamp,-110,-420)
    }

    // Rasterize the aperture once. Every drop and flake shares this stencil.
    glass.save()
    orient(glass)
    glass.fill(aperture(part,1))
    glass.restore()
    glass.globalCompositeOperation='destination-out'
    glass.drawImage(mask.canvas,0,0)
  }

  function expose(light,weather){
    const {right,base,crop,lean}=part
    const width=right+48
    const height=width*crop[3]/crop[2]
    paint(light,weather)
    background.clearRect(0,0,canvas.width,canvas.height)
    background.save()
    orient(background)
    background.clip(aperture(part,-1))
    background.transform(1,0,lean,1,0,0)
    background.filter='blur('+(1.22*scale)+'px)'
    background.drawImage(bay.canvas,...crop,-16,base-height+2,width,height)
    background.restore()

    // Blur the frame once at the focal depth of the rear shelves. The moving
    // glass never needs a full-frame blur or a readback of the video.
    trim.clearRect(0,0,canvas.width,canvas.height)
    trim.save()
    orient(trim)
    surround(trim,part,light,weather)
    trim.restore()
    background.save()
    background.filter='blur('+(.82*scale)+'px)'
    background.drawImage(trim.canvas,0,0)
    background.restore()
    background.save()
    background.globalCompositeOperation='destination-out'
    background.drawImage(mask.canvas,0,0)
    background.restore()
  }

  const animate=movement(g,(ctx,t,light,weather,{snow,rain,starfield})=>{
    ctx.save()
    ctx.scale(scale,scale)
    ctx.rotate(angle)
    ctx.translate(-69,part.base-484)
    ctx.scale(.76,.76)
    if(weather==='rain')rain(ctx,t,light.night>.5)
    if(weather==='snow')snow(ctx,t)
    if(weather==='sun'&&light.night>.01)starfield(t,light.night)
    ctx.restore()
  })
  function draw(time,light,weather){
    g.clearRect(0,0,canvas.width,canvas.height)
    animate(time,light,weather)
    g.globalCompositeOperation='destination-in'
    g.drawImage(glass.canvas,0,0)
    g.globalCompositeOperation='destination-over'
    g.drawImage(background.canvas,0,0)
    g.globalCompositeOperation='source-over'
  }
  return {layout,expose,draw}
}
