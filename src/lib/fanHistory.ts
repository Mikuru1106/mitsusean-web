import type { BiliSnapshot } from '../data/history';

export const HISTORY_START = '2026-09-01';
const DAY = 86_400_000;

export function chinaTime(timestamp: number) {
  return new Date(timestamp + 8 * 3_600_000).toISOString().slice(0, 19) + '+08:00';
}

export function shiftDay(date: string, offset: number) {
  return new Date(Date.parse(date) + offset * DAY).toISOString().slice(0, 10);
}

export function calendarDays(from: string, to: string) {
  return (Date.parse(to) - Date.parse(from)) / DAY;
}

export interface HistoryFile {
  updatedAt: string;
  snapshots: BiliSnapshot[];
}

// 采集器只保证粉丝数。其他指标缺失时保留 NaN，显示总量时再单独兜底。
function parseHistory(json: unknown): HistoryFile {
  const data = json as HistoryFile;
  if (!Array.isArray(data?.snapshots) || !Number.isFinite(Date.parse(data.updatedAt))) {
    throw new Error('快照格式错误');
  }
  const byDate = new Map<string, BiliSnapshot>();
  for (const row of data.snapshots) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row?.date) || shiftDay(row.date, 0) !== row.date ||
        !Number.isSafeInteger(row.followers) || row.followers < 0) {
      throw new Error('快照记录无效');
    }
    if (row.date < HISTORY_START) continue;
    byDate.set(row.date, {
      date: row.date,
      followers: row.followers,
      views: Number.isFinite(row.views) ? row.views : NaN,
      likes: Number.isFinite(row.likes) ? row.likes : NaN,
      videos: Number.isFinite(row.videos) ? row.videos : NaN,
    });
  }
  if (!byDate.size) throw new Error('快照为空');
  return {
    updatedAt: data.updatedAt,
    snapshots: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export async function loadHistory(urls: string[]): Promise<HistoryFile | null> {
  for (const url of urls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(url, { cache: 'no-cache', signal: controller.signal });
      if (response.ok) return parseHistory(await response.json());
    } catch {
      // 请求失败、超时或数据损坏，尝试下一份快照。
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export interface LiveInfo {
  follower: number;
  ts: number;
}

// 实时值只属于北京时间当天，不能把本地最后一个历史点改成今天的粉丝数。
export function mergeLive(history: HistoryFile, live: LiveInfo | null, today: string): HistoryFile {
  const { snapshots, updatedAt } = history;
  const last = snapshots[snapshots.length - 1];
  if (!live || !Number.isSafeInteger(live.follower) || live.follower < 0 ||
      live.ts <= Date.parse(updatedAt) || chinaTime(live.ts).slice(0, 10) !== today ||
      last.date > today) return history;

  const next = snapshots.slice();
  if (last.date === today) {
    next[next.length - 1] = { ...last, followers: live.follower };
  } else {
    next.push({ date: today, followers: live.follower, views: NaN, likes: NaN, videos: NaN });
  }
  return { snapshots: next, updatedAt: chinaTime(live.ts) };
}

export function followerGrowth(snaps: BiliSnapshot[], today: string, days: 1 | 7) {
  const last = snaps.at(-1);
  if (!last || last.date !== today) return null;
  const baseline = shiftDay(today, -days);
  const prev = snaps.findLast(s => s.date === baseline);
  return prev ? last.followers - prev.followers : null;
}

export function recentSnapshots(snaps: BiliSnapshot[], range: 30 | 'all', today: string) {
  if (range === 'all') return snaps;
  const start = shiftDay(today, 1 - range);
  return snaps.filter(s => s.date >= start && s.date <= today);
}

export function dailyDeltas(snaps: Pick<BiliSnapshot, 'date' | 'followers'>[]) {
  const out: { date: string; delta: number }[] = [];
  for (let i = 1; i < snaps.length; i++) {
    if (calendarDays(snaps[i - 1].date, snaps[i].date) === 1) {
      out.push({ date: snaps[i].date, delta: snaps[i].followers - snaps[i - 1].followers });
    }
  }
  return out;
}

// 今天还没结束。只统计截至昨天的七个完整自然日，有断档就不报日均。
export function lastWeekAverage(deltas: ReturnType<typeof dailyDeltas>, today: string) {
  const start = shiftDay(today, -7);
  const week = deltas.filter(d => d.date >= start && d.date < today);
  return week.length === 7 ? Math.round(week.reduce((sum, d) => sum + d.delta, 0) / 7) : null;
}
