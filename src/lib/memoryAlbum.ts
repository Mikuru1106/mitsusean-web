import { songs } from '../data/content';
import type { BiliVideo } from '../hooks/useBiliVideos';
import { asset } from './asset';

const editions = ['经典款', '闪光款', '时光款', '隐藏款'] as const;
type Video = Pick<BiliVideo, 'bvid' | 'title' | 'plays' | 'thumbnail' | 'publishedAt'>;
export type Memory = Video & {
  kind: typeof editions[number];
  note: string;
  favorite: boolean;
};

const localCovers = new Map(songs.map(song => [song.bvid, song.thumbnail]));
for (const id of [
  'BV13ajx6NEGy', 'BV13Hhy6REHp', 'BV13QyPzcEQR', 'BV1Cvgv6aE7r',
  'BV1h3Ej6yE4i', 'BV1qwUkzQESe', 'BV1RCJF6rEbE', 'BV1rD3i6PEAy', 'BV1ugo5BwE9W',
  'BV1YctB6PEGr', 'BV1ZqK46WECG',
]) localCovers.set(id, asset('/images/poster/' + id + '.jpg'));

export function createPool(videos: BiliVideo[]) {
  const source: Video[] = videos.length ? videos : songs.map(song => ({ ...song, publishedAt: song.date }));
  const all = Array.from(new Map(source.filter(v => v.bvid).map(v => [v.bvid, v])).values())
    .map(({ bvid, title, plays, publishedAt, thumbnail }) => ({
      bvid, title, plays, publishedAt,
      thumbnail: localCovers.get(bvid) ?? thumbnail?.replace(/^http:/, 'https:') ?? '',
    }));
  const dated = all.filter(v => v.publishedAt).sort((a, b) => Date.parse(a.publishedAt!) - Date.parse(b.publishedAt!));
  const oldest = new Set(dated.slice(0, Math.ceil(dated.length / 4)));
  return all.map(video => ({
    ...video,
    kind: video.plays >= 100000 ? '闪光款' : oldest.has(video) ? '时光款' : '经典款',
  } as const));
}

const notes = [
  '今天辛苦啦，这一刻留给自己吧。',
  '今天遇到什么好玩的事了吗？想听你讲讲。',
  '又见面啦，今天心情怎么样？',
];
const hiddenNotes = [
  '如果今天没人夸你，那就让我来吧。你超棒的！',
  '有句话想小声说，能遇见你真好。',
];
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

export function drawMemory(pool: ReturnType<typeof createPool>, album: Memory[]): Memory {
  const seen = new Map(album.map(card => [card.bvid, card]));
  const fresh = pool.filter(v => !seen.has(v.bvid));
  const candidates = fresh.length ? fresh : pool.filter(v => v.bvid !== album[0]?.bvid);
  const video = pick(candidates.length ? candidates : pool);
  const prior = seen.get(video.bvid);
  // 隐藏款是带专属寄语的镭射版，重抽同一投稿时保留已获得的稀有版本。
  const kind = prior?.kind === '隐藏款' || Math.random() < .06 ? '隐藏款' : video.kind;
  return {
    ...video, kind, favorite: prior?.favorite ?? false,
    note: pick(kind === '隐藏款' ? hiddenNotes : notes),
  };
}

// 沿用旧版的存储键，保留已解锁的版本和收藏。
export const albumKey = 'mitsusean:memory-gacha:v1';
export function readAlbum(): Memory[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(albumKey) ?? '[]');
    if (Array.isArray(data)) {
      return data.filter(v => v && typeof v.bvid === 'string' && /^BV[a-z0-9]+$/i.test(v.bvid) && typeof v.title === 'string'
        && (v.publishedAt == null || typeof v.publishedAt === 'string')
        && typeof v.note === 'string' && typeof v.thumbnail === 'string' && typeof v.favorite === 'boolean'
        && Number.isFinite(v.plays) && editions.includes(v.kind))
        .map(v => v.note.includes('扭蛋') ? { ...v, note: notes[2] } : v);
    }
  } catch { /* 存储不可用时，仍允许在本页抽取。 */ }
  return [];
}
