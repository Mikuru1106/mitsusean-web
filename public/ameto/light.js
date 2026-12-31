// Artistic light keys in local civil hours. No geolocation, network or timer drift.
const keys = [
  [0,   'night', 0,    '深夜'],
  [4.5, 'night', 0,    '拂晓'],
  [6,   'dusk',  0.73, '晨光'],
  [8,   'day',   0.84, '早晨'],
  [12,  'day',   1,    '正午'],
  [13,  'day',   0.99, '午后'],
  [15,  'day',   0.94, '午后'],
  [17,  'dusk',  0.87, '黄昏'],
  [18,  'dusk',  0.76, '日落'],
  [19.5,'night', 0,    '入夜'],
  [21,  'night', 0,    '夜晚'],
  [23,  'night', 0,    '深夜'],
  [24,  'night', 0,    '深夜'],
]

export function localMinute(now = new Date()) {
  return now.getHours()*60 + now.getMinutes() + now.getSeconds()/60
}

export function hhmm(minute) {
  return [Math.floor(minute/60), Math.floor(minute%60)].map(n=>String(n).padStart(2,'0')).join(':')
}

export function lightAt(minute) {
  const hour = (minute / 60) % 24
  const i = keys.findIndex(([h]) => h > hour)
  const [start, from, light, phase] = keys[i-1]
  const [end, to, next] = keys[i]
  const t = (hour-start)/(end-start)
  const mix = t*t*(3-2*t)
  const power = light+(next-light)*mix
  const night = (from==='night'?1-mix:0)+(to==='night'?mix:0)
  const dusk = (from==='dusk'?1-mix:0)+(to==='dusk'?mix:0)
  return {hour, phase, from, to, mix, power, night, dusk}
}
