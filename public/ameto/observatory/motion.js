import { pane, glow, W, H } from './painting.js'
const {sin,cos,PI}=Math
const frac=n=>n-Math.floor(n)

function texture(w,h,paint){
  const sheet=document.createElement('canvas')
  sheet.width=w
  sheet.height=h
  paint(sheet.getContext('2d'))
  return sheet
}
const bead=texture(32,44,c=>{
  const rim=c.createLinearGradient(0,3,0,40)
  rim.addColorStop(0,'#e6faff88')
  rim.addColorStop(.24,'#0e2047aa')
  rim.addColorStop(.68,'#9ecdeb35')
  rim.addColorStop(.93,'#f4fcffc0')
  c.fillStyle=rim
  c.strokeStyle='#030d2c77'
  c.fill(new Path2D('M16 2 C21 3 29 17 29 25 Q29 40 15 40 Q3 40 3 25 C3 14 10 4 16 2'))
  c.fillStyle='#e7ffff'
  c.beginPath()
  c.ellipse(9,18,1.85,4,.32,0,2*PI)
  c.fill()
})
const flake=texture(40,40,c=>{
  const frost=c.createRadialGradient(20,20,0,20,20,20)
  for(const [d,color] of [[0,'#fff'],[.38,'#f6fbff'],[.58,'#c0e6ffbb'],[.75,'#79b1f837'],[1,'#78beff00']])frost.addColorStop(d,color)
  c.fillStyle=frost
  c.fillRect(0,0,40,40)
})
function motes(count,make){
  return Array.from({length:count},(_,i)=>make(i,Math.random(),Math.random(),Math.random()))
}
export function movement(g,platform){
  const streaks=motes(810,(_,x,y,z)=>({x:x*1510,y,z}))
  const drops=motes(176,(i,x,y,z)=>({x:7+x*1326,y:y*640,z,t:i*.769,slides:i%6===0}))
  const flakes=motes(386,(_,x,y,z)=>({x:x*1420-42,y,z:z*z,phase:x*197+y*7}))
  const stars=motes(130,(_,x,y,z)=>({x:10+1322*x,y:20+404*y,z,phase:y*510}))
  const ripples=motes(87,(_,x,y,z)=>({x:515+364*x,y:575+27*y,z}))
  const windows=[
    [83,573],[105,571],[201,598],[293,605],[444,600],[527,600],[604,535],
    [707,553],[899,539],[929,559],[949,558],[1006,530],[1068,508],[1100,449],
    [1148,468],[1215,589],[1102,606],[1092,374],[1037,459],[1148,556],
  ]

  function snow(g,t){
    for(const {x,y,z,phase} of flakes){
      const age=frac(y+t*(.041+.12*z))
      const wind=sin(phase+t*.68)+.35*sin(t*.27+phase*.01)
      const sx=x+(6+16*z)*wind-28*age
      const sy=age*657+2.5*cos(phase+t*.84)
      const r=(1.55+z*6.8)*(.9+.18*sin(phase+2*t))
      g.globalAlpha=.49+.42*z
      g.drawImage(flake,sx-r,sy-r,2*r,2*r)
    }
  }

  function rain(g,t,night,glass=true){
    // Batch the distant rain, using different rates and inclinations per drop.
    const gust=.105+.019*sin(.8*t)+.013*sin(.34*t)
    for(let layer=0;layer<7;layer++){
      g.beginPath()
      g.strokeStyle='#c4e3ff'
      g.globalAlpha=(.14+.016*layer)*(night?1:1.2)
      g.lineWidth=.65+.085*layer
      for(let i=layer;i<streaks.length;i+=7){
        const {x,y,z}=streaks[i]
        const sy=frac(y+t*(.85+.24*layer+.18*z))*700-24
        const sx=x-75-sy*gust+6*sin(t*.6+x)
        const len=9+layer*2.2+9*z
        g.moveTo(sx,sy)
        g.lineTo(sx-gust*len,sy+len)
      }
      g.stroke()
    }
    if(!glass)return
    // Local condensation. Beads cling, gather weight, then slip along the pane.
    for(const drop of drops){
      const {x,y,z,slides}=drop
      const u=frac(drop.t+t/(6+16*z))
      const slip=slides?Math.max(0,(u-.55)/.45):0
      const length=slip*slip*(110+z*138)
      const bx=x+2*sin(.045*length+drop.t),by=y+length
      if(by>651)continue
      const d=(slides?9:3)+z*5
      g.globalAlpha=Math.min(1,u*7,(1-u)*11)*.76
      if(slip>.045){
        const top=Math.max(y,by-122)
        const trail=g.createLinearGradient(0,top,0,by)
        trail.addColorStop(0,'#c3e4ff00')
        trail.addColorStop(1,'#bde4ff4f')
        g.strokeStyle=trail
        g.lineWidth=1.5+z
        g.beginPath()
        for(let h=top;h<by;h+=5)g.lineTo(x+2*sin(.045*(h-y)+drop.t),h)
        g.lineTo(bx,by)
        g.stroke()
      }
      g.drawImage(bead,bx-d/2,by-d*.69,d,1.38*d)
    }
  }

  function starfield(t,night){
    for(const star of stars){
      const {x,y,z,phase}=star
      const pulse=.5+.5*sin(phase+t*(.55+z*.85))
      const radius=(.45+1.05*z)*(.66+.44*pulse)
      g.globalAlpha=(.18+.76*pulse)*night
      g.beginPath()
      g.arc(x,y,radius,0,PI*2)
      g.fillStyle=z<.21?'#fff3c8':'#d4efff'
      g.fill()
      if(z>.962){
        const r=3+2*pulse
        g.fillRect(x-r,y-.44,2*r,.88)
        g.fillRect(x-.44,y-r,.88,2*r)
        glow(g,x,y,11,'#77bfff74')
      }
    }
    const u=(t+32)%36/1.24
    if(u<=1){
      const x=1006-344*u,y=61+178*u
      g.globalAlpha=night*sin(u*PI)**2
      const tail=g.createLinearGradient(x,y,x+118,y-61)
      tail.addColorStop(0,'#fcfeff')
      tail.addColorStop(1,'#8bceff00')
      g.strokeStyle=tail
      g.lineWidth=1.45
      g.beginPath()
      g.moveTo(x,y)
      g.lineTo(x+118,y-61)
      g.stroke()
      glow(g,x,y,10,'#a7d8ffb5')
    }
  }

  function bay(t,night,dusk,weather){
    g.save()
    g.globalCompositeOperation='lighter'
    const lit=.08+.21*dusk+.57*night+(weather==='sun'?0:.14)
    for(const [i,[x,y]] of windows.entries()){
      const pulse=.51+.29*sin(.83*t+i*8)+.19*sin(.31*t+i*3)
      g.globalAlpha=lit*pulse
      glow(g,x,y,i<6?12:9,i%3===1?'#7cc8ffc8':'#ffb461bd')
    }
    for(const {x,y,z} of ripples){
      g.globalAlpha=(.13+.28*lit)*(.5+.5*sin(t*(1.27+1.83*z)+x))
      g.fillStyle=z>.42?'#fff5d7':'#b9e1ff'
      g.fillRect(x+3*sin(t*.46+y),y,.8+5*z,.9)
    }
    // A small ferry crossing the channel, with a separate flickering wake.
    const travel=frac(.27+t/116)
    const x=475+294*travel,y=578+3*travel+.54*sin(2*t)
    g.globalAlpha=lit*Math.min(1,(1-travel)*9,travel*9)
    g.fillStyle='#ffcb85'
    g.fillRect(x,y,6,1.1)
    g.fillRect(x+4,y-1.4,1,1)
    glow(g,x+2,y,8,'#ffe1a09b')
    for(let i=0;i<6;i++){
      g.globalAlpha*=.77
      g.fillRect(x+2+sin(i*2+t*3),y+2.1*i+2,2+.6*cos(t+i),1)
    }
    g.restore()
  }

  function steam(t){
    for(let n=0;n<2;n++){
      g.beginPath()
      for(let i=0;i<=30;i++){
        const p=i/30
        const phase=7*p-t*(.72+.09*n)+n*2
        g.lineTo(1516+n*15+p*(9*sin(phase)+4*cos(t*.5)+4),746-98*p)
      }
      const fog=g.createLinearGradient(0,647,0,746)
      fog.addColorStop(0,'#fff3dd00')
      fog.addColorStop(.68,'#fff3dda3')
      fog.addColorStop(1,'#fff3dd00')
      g.strokeStyle=fog
      g.globalAlpha=.39+.13*sin(t*.57+n)
      g.lineWidth=1.6
      g.stroke()
      g.globalAlpha=.13
      g.lineWidth=5.7
      g.stroke()
    }
  }

  const particles={starfield,snow,rain}
  return function draw(t,light,weather,still,surface){
    const {night,dusk}=light
    // A full-bleed local video uses its own pane, separate from the room.
    // Reuse the same particles and timeline instead of starting a second loop.
    if(surface){
      surface.clearRect(0,0,1336,640)
      surface.save()
      if(weather==='snow')snow(surface,t)
      else if(weather==='rain')rain(surface,t,night>.5,!surface.canvas.hasAttribute("data-outdoor"))
      surface.restore()
      return
    }
    if(platform)return platform(g,t,light,weather,particles)
    g.clearRect(0,0,W,H)
    g.save()
    g.clip(pane)
    if(weather==='sun'&&night>.01)starfield(t,night)
    bay(t,night,dusk,weather)
    if(weather==='snow')snow(g,t)
    else if(weather==='rain')rain(g,t,night>.5)
    g.restore()
    g.save()
    if(!still){
      steam(t)
      g.globalAlpha=.23+.68*(.5+.5*cos(5.6*t))
      g.beginPath()
      g.moveTo(1385,729)
      g.lineTo(1383,736)
      g.lineWidth=1.6
      g.strokeStyle='#bdf4ff'
      g.stroke()
    }
    g.restore()
  }
}
