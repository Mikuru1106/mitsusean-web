import roundTable from '../../output/tarnished-studies/plates/02-圆桌厅堂-近景.png';
import axe from '../../output/tarnished-studies/plates/04-接肢葛瑞克-持斧近景.png';
import dragon from '../../output/tarnished-studies/plates/06-接肢葛瑞克-龙臂近景.png';
import maidSheet from '../dungeon/maid-sheet.png';
import { songs } from './content';

export type CreationKind = 'image' | 'video';

export const kindLabel = { image: '插画', video: '视频' } as const;

export interface Creation {
  id: string;
  kind: CreationKind;
  title: string;
  credit: string;
  date?: string;
  cover: string;
  /** 图片组的原图，单张作品可直接用 cover。 */
  images?: string[];
  /** 视频使用原投稿的 BV 号。 */
  bvid?: string;
  url?: string;
  ratio?: number;
  focus?: string;
  featured?: boolean;
}

// 按选图顺序展示。画集及游戏说明均标明使用图像生成工具。
const illustrations: Creation[] = [
  { id: 'round-table', title: '圆桌厅堂', cover: roundTable, featured: true, ratio: 1.04 },
  { id: 'godrick-axe', title: '接肢葛瑞克 · 持斧', cover: axe, ratio: 1.54, focus: '52% center' },
  { id: 'godrick-dragon', title: '接肢葛瑞克 · 龙臂', cover: dragon, ratio: 1.36, focus: '65% center' },
  { id: 'maid-sheet', title: '犬耳褪色者 · 角色三视图', cover: maidSheet, ratio: 2.1 },
].map(item => ({ ...item, kind: 'image', credit: 'AI 生成' }));

// 这四条投稿的作者均为 B 站 UID 17385659，按站长指定的昵称署名。
const clipAuthor = '@知辰';
const clips: Creation[] = [
  ...songs.filter(song => ['BV1cxVf6qEzw', 'BV1bY3m6LEDh'].includes(song.bvid))
    .map(song => ({ ...song, ratio: 16 / 9 })),
  {
    bvid: 'BV18znu6FEuM',
    title: '【水聖安】Numb Little Bug',
    ratio: 1.5,
    thumbnail: 'https://i2.hdslb.com/bfs/archive/bc5ba9fb5f086753c7ee41663f774be716dbb79e.jpg',
    date: '2026-10-18',
  },
  {
    bvid: 'BV1YD9uBmELm',
    title: '【水聖安|切片】极其温柔又治愈的小安',
    ratio: 16 / 9,
    thumbnail: 'https://i0.hdslb.com/bfs/archive/e77edf3ae1bbc95310dc8774057e61daeeaa9a9d.jpg',
    date: '2026-04-04',
  },
]
  .sort((a, b) => b.date.localeCompare(a.date))
  .map(({ bvid, title, thumbnail, date, ratio }) => ({
    id: bvid,
    kind: 'video',
    bvid,
    title,
    credit: clipAuthor,
    cover: thumbnail,
    ratio,
    url: `https://www.bilibili.com/video/${bvid}/`,
    date,
    featured: true,
  }));

export const creations = [...clips, ...illustrations];
export const creationFeatured = creations.filter(item => item.featured);
