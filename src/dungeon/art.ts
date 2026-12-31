const palette: Record<string, string> = {
  k: '#130f23',
  v: '#392345',
  s: '#5a5179',
  a: '#9285ab',
  h: '#c4c5eb',
  w: '#fff9e8',
  b: '#acdff2',
  c: '#55e7ec',
  t: '#1988af',
  n: '#205984',
  o: '#bd5923',
  g: '#ffac31',
  y: '#ffe48a',
  e: '#692b36',
  r: '#ef4060',
  p: '#ff8982',
  d: '#922c4a',
  m: '#a860e2',
  u: '#7252b2',
  l: '#d6a0fe',
  f: '#ffcab4',
}
const sprites = {
  close: [
    'ww.......ww',
    'www.....www',
    '.www...www.',
    '..www.www..',
    '...wwwww...',
    '....www....',
    '...wwwww...',
    '..www.www..',
    '.www...www.',
    'www.....www',
    'ww.......ww',
  ],
  play: [
    'yy.......',
    'yyyy.....',
    'yyyyyy...',
    'yyyyyyyy.',
    'yyyyyyyyy',
    'yyyyyyyy.',
    'yyyyyy...',
    'yyyy.....',
    'yy.......',
  ],
  arrow: ['ww......', 'wwww....', 'wwwwww..', 'wwwwwwww', 'wwwwwwww', 'wwwwww..', 'wwww....', 'ww......'],
  retry: [
    'y...yyyyy...',
    'yy.yyyyyyy..',
    'yyyy.....yy.',
    'yyy.......yy',
    'yyyy......yy',
    'yyyyy.....yy',
    '..........yy',
    '..........yy',
    'yy.......yy.',
    '.yy.....yy..',
    '..yyyyyyy...',
    '...yyyyy....',
  ],
  home: [
    '.....g.....',
    '....gyg....',
    '...gyyyg...',
    '..gyyyyyg..',
    '.ggggggggg.',
    'ggyyyyyyegg',
    '.gyyyyydeg.',
    '.gyydddyeg.',
    '.gyydddyeg.',
    '.gggeeeegg.',
  ],
  sword: [
    '...........kkkk',
    '..........kwwwk',
    '.........kwwbhk',
    '........kwwbhhk',
    '.......kwwbhhk.',
    '......kwwbhhk..',
    '..kk.kwwbhhk...',
    '..kgkwwbhhk....',
    '..kygbbhhk.....',
    '...kygshk......',
    '....kgygkk.....',
    '...korkgygk....',
    '..kork.kkk.....',
    '.kygk..........',
    '.kgk...........',
  ],
  book: [
    '....kkkkkkkkk..',
    '...kyyyyyyyygk.',
    '..kgdddddddgdk.',
    '.kgrrrrrrrrgdk.',
    '.kgrryyyrrrgdk.',
    '.kgrrrrrrrrgdk.',
    '.kgrryyyyrrgdk.',
    '.kgrrrrrrrrgdk.',
    '.kgrrrrrrrrgdk.',
    '.kgrrrrrrrrgdk.',
    '.kkkkkkkkkkkdk.',
    '.kywwwwwwwwyk..',
    '.kgfffrdfffykk.',
    '..kkkkrdkkkkk..',
    '......rd.......',
  ],
  gear: [
    '......kkk......',
    '.....kwhhk.....',
    '..kk.kwhak.kk..',
    '.kwhkwwhhhkwhk.',
    '.khwhhhhhhhhak.',
    '..khhhkkkhhak..',
    '.kwhhkssskhhhk.',
    'kwhhkskvvksahhk',
    'khhakskvvksahak',
    '.khhhkssskahak.',
    '..khhhkkkahak..',
    '.khahhhaahaahk.',
    '.kaakhaaaakask.',
    '..kk.khaak.kk..',
    '......kkk......',
  ],
  sound: [
    '.......w.......',
    '......ww...w...',
    '.....www....w..',
    '....wwww.w...w.',
    'wwwwwwww..w..w.',
    'wwwwwwww..w...w',
    'wwwwwwww..w...w',
    'wwwwwwww..w...w',
    'wwwwwwww..w..w.',
    '....wwww.w...w.',
    '.....www....w..',
    '......ww...w...',
    '.......w.......',
  ],
  muted: [
    '.......w.......',
    '......ww.......',
    '.....www.......',
    '....wwww..p...p',
    'wwwwwwww...p.p.',
    'wwwwwwww....p..',
    'wwwwwwww...p.p.',
    'wwwwwwww..p...p',
    '....wwww.......',
    '.....www.......',
    '......ww.......',
    '.......w.......',
  ],
  full: [
    'wwwww.....wwwww',
    'wwwww.....wwwww',
    'ww...........ww',
    'ww...........ww',
    'ww...........ww',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    'ww...........ww',
    'ww...........ww',
    'ww...........ww',
    'wwwww.....wwwww',
    'wwwww.....wwwww',
  ],
  pause: [
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
    '.wwww...wwww.',
  ],
  heart: [
    '..kkk...kkk..',
    '.kpppkkkpppk.',
    'krwwwprrrrrrk',
    'krwwrrrrrrrrk',
    'krrrrrrrrrrdk',
    'krrrrrrrrrrdk',
    '.kdrrrrrrrdk.',
    '..kdrrrrrdk..',
    '...kdrrrdk...',
    '....kdddk....',
    '.....kdk.....',
    '......k......',
  ],
  coin: [
    '...kkk...',
    '..kyyyk..',
    '.kywwygk.',
    'kywyogygk',
    'kyygogygk',
    'kyygogygk',
    'kgygogygk',
    '.kgyyyok.',
    '..kggok..',
    '...kkk...',
  ],
  diamond: [
    '.....k.....',
    '....kwk....',
    '...kwbck...',
    '..kwbccck..',
    '.kwbcccttk.',
    'kwbccctttnk',
    '.kcctttnnk.',
    '..kcttnnk..',
    '...ktnnk...',
    '....knk....',
    '.....k.....',
  ],
  bolt: [
    '......yyyg',
    '.....yyyg.',
    '....yyyg..',
    '...yyyg...',
    '..yyyg....',
    '.yyyyyyyyg',
    'ggggyyysg.',
    '...yyyg...',
    '..yyyg....',
    '.yyyg.....',
    '.yyg......',
    'yg........',
  ],
  star: [
    '.....w.....',
    '.....w.....',
    '....wyw....',
    '....wyw....',
    '..wwyyyww..',
    'wwyyyyyyyww',
    '..wwyyyww..',
    '....wyw....',
    '....wyw....',
    '.....w.....',
    '.....w.....',
  ],
  paw: [
    '....gg...gg....',
    '...gyyg.gyyg...',
    '...gyyg.gyyg...',
    '...gyyg.gyyg...',
    '.gg.gg...gg.gg.',
    'gyyg.......gyyg',
    'gyyg..ggg..gyyg',
    'gyyg.gyyyg.gyyg',
    '.gg.gyyyyyg.gg.',
    '...gyyyyyyyg...',
    '..gyyyyyyyyyg..',
    '..gyyyyyyyyyg..',
    '..gggyyyyyggg..',
    '...ggg...ggg...',
  ],
  gun: [
    '.....g.....gg...',
    '....gy...kgygkk.',
    '...kyygkkyywgyyk',
    '...kgoygggyygygk',
    '..kgggckkvgygkk.',
    '.kgokggg..ggk...',
    '.kok..kk........',
    'kggk............',
  ],
  motor: [
    '...................',
    '.......kskk....kk..',
    '...kkkkhwhkkkkkhk..',
    '..kwggssaaakkvvak..',
    '.kgoodhhssssahhskk.',
    'kwovoggggwggsssshk.',
    'korkkggkkkvgkkkkkk.',
    '.kk.kokkkgogk......',
    '....kvk.kogvk......',
    '....kk...kkk.......',
  ],
  bow: [
    '..........kk...',
    '.........kwck..',
    '.....khkkcck...',
    '.....khgkck....',
    '.....kgbggkk...',
    '.kkkkghhgghhkk.',
    'kwhhgwhcgkkkhk.',
    '.kkggccgk..gk..',
    '...kggkk..gk...',
    '..kgok...gk....',
    '.kgokk..gk.....',
    'kkok..ggk......',
    '.kk..kkk.......',
  ],
  disc: [
    '......kkk....',
    '....kbwhk....',
    '...kbcckk..k.',
    '...kctggkkhk.',
    '.kkkwgyggbck.',
    'kwctgkkkgcck.',
    'khbcgkkkgck..',
    '.kkkgyggwkkk.',
    '..kctwgcthwk.',
    '.kbcctkckkk..',
    '.khbkkkcwk...',
    '.kkk...khk...',
    '........kk...',
  ],
  scatter: [
    '...........h..h.',
    '.......ggahhhha.',
    '....gggyasssssa.',
    '..gooogggahhhha.',
    '.gookgg..assssa.',
    '.ok..kk.........',
    'gok.............',
  ],
  dash: [
    '.........ccc...',
    '..cc....cwwwc..',
    '.......cwwccc..',
    'cccc..cwwcttt..',
    '.....cwwcttt...',
    '....cwwwwwwwwc.',
    '..cc.cwwcttt...',
    '......cwwcttt..',
    '.ccc...cwwccc..',
    '........cwwwc..',
    '.........ccc...',
  ].map((l) => l.split('').reverse().join('')),
  shield: [
    '......w......',
    '....wwcww....',
    '..wwccccbww..',
    'wwcccttttttww',
    'wcccttcttttnw',
    'wccttccctttnw',
    'wcccccwccccnw',
    '.wcttcccttnw.',
    '.wccttctttnw.',
    '..wctttttnw..',
    '...wctttnw...',
    '....wctnw....',
    '.....wnw.....',
    '......w......',
  ],
}
export type Icon = keyof typeof sprites
const icons = new Map<Icon, string>()

export function icon(name: Icon) {
  if (!icons.has(name)) {
    const rows = sprites[name]
    const width = Math.max(...rows.map((row) => row.length))
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="0 0 ${width} ${rows.length}">`
    const paths: Record<string, string> = {}
    rows.forEach((row, y) =>
      Array.from(row).forEach((c, x) => {
        if (palette[c]) paths[c] = (paths[c] || '') + `M${x} ${y}h1v1h-1z`
      }),
    )
    for (const c in paths) svg += `<path fill="${palette[c]}" d="${paths[c]}"/>`
    icons.set(name, svg + '</svg>')
  }
  return `<i class="ico ${name}" aria-hidden="true">${icons.get(name)}</i>`
}

export const sigil = `<div class="sigil"><b></b>${icon('paw')}<b></b></div>`

// Hand-lettered logotype on a 96 x 30 grid. The same silhouette supplies the
// stepped highlights, bevels, silhouette and extruded side of each glyph.
export function logo() {
  const el = document.createElement('canvas')
  el.width = 96
  el.height = 30
  const ctx = el.getContext('2d')!
  const ink = new Set<number>()
  let offset = 4
  function rect(x: number, y: number, w: number, h: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ink.add((y + j + 4) * 96 + x + i + offset)
  }
  // 地
  rect(2, 1, 3, 15)
  rect(0, 6, 7, 3)
  rect(0, 15, 3, 3)
  rect(3, 14, 2, 3)
  rect(5, 13, 2, 3)
  rect(8, 3, 3, 16)
  rect(9, 17, 12, 3)
  rect(18, 14, 3, 4)
  rect(12, 0, 3, 15)
  rect(17, 3, 3, 9)
  rect(16, 11, 3, 2)
  for (let i = 0; i < 7; i++) rect(6 + 2 * i, 8 - i, 2, 3)
  offset += 23
  // 牢
  rect(9, 0, 4, 3)
  rect(1, 2, 19, 3)
  rect(1, 4, 3, 3)
  rect(17, 4, 3, 3)
  rect(5, 6, 3, 3)
  rect(4, 8, 3, 2)
  rect(3, 10, 3, 2)
  rect(2, 11, 3, 1)
  rect(5, 8, 13, 3)
  rect(9, 6, 4, 14)
  rect(0, 13, 21, 3)
  offset += 23
  // 女
  rect(0, 5, 21, 3)
  for (let i = 0; i < 6; i++) rect(8 - i, 2 * i, 4, 2)
  rect(14, 8, 4, 2)
  rect(13, 10, 4, 2)
  rect(12, 12, 4, 2)
  for (let i = 0; i < 5; i++) rect(10 - i * 2, 14 + i, 5, 2)
  rect(0, 18, 3, 2)
  for (let i = 0; i < 8; i++) rect(3 + i * 2, 11 + i, 4, 2)
  rect(18, 18, 3, 2)
  offset += 23
  // 仆
  for (let i = 0; i < 4; i++) rect(5 - i, 2 * i, 4, 2)
  rect(0, 8, 6, 3)
  rect(3, 7, 4, 13)
  rect(10, 0, 4, 20)
  for (let i = 0; i < 4; i++) rect(14 + i, 6 + i, 3, 3)
  rect(18, 10, 3, 3)
  function layer(radius: number, drop: number, color: string) {
    ctx.fillStyle = color
    for (const i of ink)
      ctx.fillRect((i % 96) - radius, Math.floor(i / 96) - radius + drop, 1 + radius * 2, 1 + radius * 2)
  }
  layer(3, 2, '#0b091c')
  layer(2, 0, '#0b091c')
  layer(2, 2, '#542438')
  layer(1, 3, '#8f3e37')
  layer(1, 0, '#652333')
  for (const i of ink) {
    const x = i % 96,
      y = Math.floor(i / 96)
    ctx.fillStyle = !ink.has(i + 96)
      ? y > 15
        ? '#ed8a28'
        : '#ffbd4e'
      : !ink.has(i - 96)
        ? y > 15
          ? '#fff0a1'
          : '#ffffef'
        : y < 12
          ? '#fff6cc'
          : y < 15
            ? '#ffe794'
            : y < 19
              ? '#ffcf64'
              : '#ffb03c'
    ctx.fillRect(x, y, 1, 1)
  }
  return el.toDataURL()
}
