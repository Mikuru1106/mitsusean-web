import type { Room, Terrain } from './routes.ts'
import type { Species } from './enemies.ts'

// The five pools are explicit, including sites within the same province.
// Story rooms, summons and the doors of a boss arena are never replaced.
export const sites = {
  tent: [3.34, 2.62],
  wagon: [3.16, 2.36],
  arch: [3.05, 2.25],
  elder: [2.44, 1.59],
  pikes: [2.52, 2.39],
  palisade: [2.91, 2.38],
  nest: [2.43, 1.5],
  fountain: [2.59, 2.34],
  cellar: [2.58, 2.16],
  ore: [2.48, 1.99],
  briar: [2.64, 2.15],
  cage: [2.09, 2.34],
} as const
export type SiteArt = keyof typeof sites
type Band = 'scouts' | 'escort' | 'archers' | 'beasts' | 'hunters' | 'hawks' | 'crypt' | 'sentries'
const bands: Record<Band, Species[]> = {
  scouts: ['knight', 'slime'],
  escort: ['knight', 'knight', 'slime'],
  archers: ['knight', 'mage'],
  beasts: ['slime', 'slime', 'knight'],
  hunters: ['knight', 'bat', 'slime'],
  hawks: ['bat', 'bat', 'knight'],
  crypt: ['slime', 'mage', 'slime'],
  sentries: ['knight', 'knight', 'mage'],
}
type Leaf = [name: string, terrain: Terrain, scenery: SiteArt, band: Band]
type District = '宁姆格福' | '关卡前废墟' | '风暴山丘' | '史东薇尔城下层' | '史东薇尔王庭'
export interface LocalSite {
  region: District
  art: SiteArt
  band: Band
  target?: boolean
}
type Catalogue = [District, Record<number, Leaf[]>][]
export const districts: Catalogue = [
  [
    '宁姆格福',
    {
      23: [
        ['废营篝火', 'meadow', 'tent', 'scouts'],
        ['王道辎重营', 'meadow', 'wagon', 'escort'],
        ['林缘哨卡', 'meadow', 'palisade', 'archers'],
      ],
      24: [
        ['王道墓地', 'meadow', 'briar', 'beasts'],
        ['墓碑断垣', 'meadow', 'arch', 'scouts'],
        ['石棺小径', 'meadow', 'briar', 'hunters'],
      ],
      25: [
        ['林间小径', 'meadow', 'elder', 'beasts'],
        ['林下旧道', 'meadow', 'wagon', 'hunters'],
        ['猎人营火', 'meadow', 'tent', 'archers'],
      ],
    },
  ],
  [
    '关卡前废墟',
    {
      27: [
        ['哨兵营地', 'meadow', 'pikes', 'sentries'],
        ['军帐前哨', 'meadow', 'tent', 'escort'],
        ['拒马防线', 'meadow', 'palisade', 'archers'],
      ],
      28: [
        ['荒废车队', 'meadow', 'wagon', 'escort'],
        ['军用运粮道', 'meadow', 'tent', 'scouts'],
        ['车辙泥道', 'meadow', 'wagon', 'archers'],
      ],
      30: [
        ['浅滩暗道', 'grotto', 'briar', 'beasts'],
        ['湖北浅滩', 'meadow', 'elder', 'hunters'],
        ['浅滩断桥', 'meadow', 'arch', 'archers'],
      ],
      31: [
        ['地下石室', 'grotto', 'cellar', 'crypt'],
        ['地窖暗牢', 'grotto', 'cage', 'sentries'],
        ['矿石库房', 'grotto', 'ore', 'escort'],
      ],
    },
  ],
  [
    '风暴山丘',
    {
      33: [
        ['风车遗址', 'meadow', 'arch', 'archers'],
        ['风蚀残垣', 'coast', 'arch', 'scouts'],
        ['山丘哨站', 'meadow', 'tent', 'sentries'],
      ],
      34: [
        ['群狼坡', 'meadow', 'elder', 'beasts'],
        ['狼群林隙', 'meadow', 'briar', 'hunters'],
        ['猎狼小径', 'meadow', 'tent', 'scouts'],
      ],
      35: [
        ['山崖墓窟', 'grotto', 'briar', 'crypt'],
        ['山腹石阁', 'grotto', 'cage', 'beasts'],
        ['山崖矿道', 'grotto', 'ore', 'scouts'],
      ],
      36: [
        ['风暴断桥', 'coast', 'arch', 'sentries'],
        ['断桥栖地', 'coast', 'nest', 'hawks'],
        ['桥头防线', 'coast', 'palisade', 'archers'],
      ],
      37: [
        ['悬崖栈道', 'coast', 'palisade', 'hunters'],
        ['风口营地', 'meadow', 'tent', 'archers'],
        ['崖边鸟巢', 'coast', 'nest', 'hawks'],
      ],
    },
  ],
  [
    '史东薇尔城下层',
    {
      19: [
        ['石墙夹道', 'keep', 'pikes', 'sentries'],
        ['箭楼甬道', 'keep', 'palisade', 'archers'],
        ['牢房通道', 'keep', 'cage', 'escort'],
      ],
      39: [
        ['地下水道', 'grotto', 'briar', 'crypt'],
        ['沉降水牢', 'grotto', 'cage', 'beasts'],
        ['排水暗渠', 'grotto', 'fountain', 'crypt'],
      ],
      41: [
        ['鹰巢屋顶', 'coast', 'nest', 'hawks'],
        ['残塔鹰巢', 'coast', 'arch', 'hawks'],
        ['鹰猎哨台', 'coast', 'pikes', 'hunters'],
      ],
    },
  ],
  [
    '史东薇尔王庭',
    {
      43: [
        ['城堡中庭', 'keep', 'fountain', 'sentries'],
        ['王庭驻兵处', 'keep', 'pikes', 'escort'],
        ['中庭防栅', 'keep', 'palisade', 'archers'],
      ],
      44: [
        ['接客大厅', 'keep', 'fountain', 'sentries'],
        ['宴厅酒窖', 'keep', 'cellar', 'crypt'],
        ['内堡粮仓', 'keep', 'cellar', 'escort'],
      ],
      45: [
        ['庭院墓道', 'spire', 'briar', 'hunters'],
        ['教堂柱廊', 'spire', 'arch', 'sentries'],
        ['庭院旧泉', 'spire', 'fountain', 'archers'],
      ],
      46: [
        ['王庭外廊', 'keep', 'pikes', 'sentries'],
        ['王庭禁牢', 'keep', 'cage', 'escort'],
        ['内城门廊', 'keep', 'arch', 'archers'],
      ],
    },
  ],
]

export function settle(rooms: Room[], seed: number, random: (n: number) => () => number) {
  for (const [ix, [region, catalogue]] of districts.entries()) {
    const ids = Object.keys(catalogue).map(Number)
    const rand = random(seed ^ Math.imul(ix + 1, 0x1bc3411))
    const target = ids[Math.floor(rand() * ids.length)]
    const used = new Set<SiteArt>()
    for (const id of ids) {
      const list = catalogue[id],
        r = rooms[id]
      // Prefer a new silhouette. A restricted pool never borrows a site
      // from the next region to satisfy the preference.
      const fresh = list.filter((row) => !used.has(row[2]))
      const pick = fresh.length > 0 && rand() < 0.81 ? fresh : list
      const [name, terrain, art, band] = pick[Math.floor(rand() * pick.length)]
      used.add(art)
      r.local = { region, art, band, target: id === target }
      r.name = name
      r.icon = name[0]
      r.terrain = terrain
    }
  }
}
export function roster(site: LocalSite) {
  return bands[site.band].slice()
}
export const bounty = (layer: number) => 5 + layer * 2
