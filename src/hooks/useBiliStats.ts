import { useEffect, useMemo, useState } from 'react';
import { profile } from '../data/content';
import { snapshots as staticSnaps, snapshotUpdated, type BiliSnapshot } from '../data/history';
import { asset } from '../lib/asset';
import {
  calendarDays, chinaTime, followerGrowth, HISTORY_START, loadHistory, mergeLive,
  type HistoryFile, type LiveInfo,
} from '../lib/fanHistory';

/** 大数缩写:98.7万 / 1.2亿 */
export function formatNum(n: number): string {
  if (n >= 100000000) return `${(n / 100000000).toFixed(1)}亿`;
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`;
  return n.toLocaleString('zh-CN');
}

export function formatDateCN(date: string): string {
  const [, m, d] = date.split('-');
  return `${Number(m)}月${Number(d)}日`;
}

export interface BiliStats {
  latest: BiliSnapshot;
  prev: BiliSnapshot;
  updated: string;
  /** true = 已用 B站实时接口覆盖「今日」快照;false = 仅历史快照 */
  live: boolean;
  today: string;
  /** 北京时间今日较昨日的增量，缺少对照时为 null */
  rate1: number | null;
  /** 近7日涨粉 */
  rate7: number | null;
  /** 粉丝按自然日对比，其他指标沿用采集间隔日均 */
  daily: { followers: number | null; views: number | null; likes: number | null; videos: number | null };
  snapshots: BiliSnapshot[];
}

const localHistory = asset('/data/fans-history.json');
const sources = import.meta.env.DEV
  ? ['https://raw.githubusercontent.com/Mikuru1106/mitsusean-web/main/public/data/fans-history.json', localHistory]
  : [localHistory];

const initialHistory: HistoryFile = {
  updatedAt: snapshotUpdated,
  snapshots: staticSnaps.filter(s => s.date >= HISTORY_START),
};

// 导航、成长记录、页脚共用进行中的请求。只读远端文件，不写入本地采集目录。
let pendingHistory: Promise<HistoryFile | null> | null = null;
function fetchHistory() {
  return pendingHistory ??= loadHistory(sources).finally(() => { pendingHistory = null; });
}

/** 快照序列里该指标最后一次读到的有效值(采集器某天没采到时用它保底) */
function lastKnownValue(snaps: BiliSnapshot[], key: MetricKey): number | null {
  for (let i = snaps.length - 1; i >= 0; i--) {
    const v = snaps[i][key] as number;
    if (Number.isFinite(v)) return v;
  }
  return null;
}

/** 总量展示兜底:某日播放/获赞/稿件缺失(采集器未读到,记为 NaN)时,
 *  优先沿用历史上最后一次真实采集到的值;整段历史都没有再退回静态表。 */
function applyStaticFallback(s: BiliSnapshot, snaps: BiliSnapshot[]): BiliSnapshot {
  const statByDate = new Map(staticSnaps.map((x) => [x.date, x]));
  const stat = statByDate.get(s.date) ?? staticSnaps[staticSnaps.length - 1];
  return {
    ...s,
    views: Number.isNaN(s.views) ? lastKnownValue(snaps, 'views') ?? stat.views : s.views,
    likes: Number.isNaN(s.likes) ? lastKnownValue(snaps, 'likes') ?? stat.likes : s.likes,
    videos: Number.isNaN(s.videos) ? lastKnownValue(snaps, 'videos') ?? stat.videos : s.videos,
  };
}

type MetricKey = 'views' | 'likes' | 'videos';

/**
 * 某指标最新快照相对最近一条「有效」快照的每日增长(日均)。
 * 数据有缺口时按日历日数分摊,使「每日增长」反映真实日均水平,而非把 N 天累计标成「每日」。
 * 最新值缺失、或该指标从未出现过两次有效记录时返回 null。
 */
function dailyDelta(snaps: BiliSnapshot[], key: MetricKey): number | null {
  if (snaps.length < 2) return null;
  const last = snaps[snaps.length - 1];
  const lastV = last[key] as number;
  if (Number.isNaN(lastV)) return null;
  for (let i = snaps.length - 2; i >= 0; i--) {
    const s = snaps[i];
    const sv = s[key] as number;
    if (Number.isNaN(sv)) continue;
    const gap = calendarDays(s.date, last.date);
    if (gap <= 0) return null;
    return Math.round((lastV - sv) / gap);
  }
  return null;
}

/* ==================================================
   实时兜底(设计方案 B)
   经代理请求 B站公开接口,取实时粉丝数覆盖「今日」快照;
   任何失败都静默回退快照。结果写入 localStorage,30 分钟内不重复请求。

   代理地址来源,按优先级:
   1. VITE_LIVE_API —— 可用环境变量覆盖。
   2. dev 下的 Vite 代理 /api/bili。
   3. 生产环境用已部署的 Cloudflare Worker(workers/bili-proxy.ts):
      浏览器直接请求 B站会被 Referer 校验挡成 403,所以线上必须有这一层转发。
   ================================================== */
const LIVE_CACHE_KEY = 'mitsusean-bili-live';
const LIVE_TTL = 30 * 60 * 1000;

/**
 * 线上实时接口地址。默认留空:Cloudflare 边缘节点被 B 站整段风控(实测 -412),
 * 指向 Worker 只会让每次加载都打一个必然失败的请求。
 * 日后若有未被封的代理(自建 VPS 等),用 VITE_LIVE_API 注入即可。
 */
const DEFAULT_LIVE_API = '';

export const BILI_API_BASE = (
  (import.meta.env as Record<string, string | undefined>).VITE_LIVE_API ||
  (import.meta.env.DEV ? '/api/bili' : DEFAULT_LIVE_API)
).replace(/\/+$/, '');

const LIVE_API_AVAILABLE = BILI_API_BASE.length > 0;

/** 数据新鲜度窗口:采集工作流每小时一次,留出延迟余量按 3 小时计 */
const FRESH_WINDOW = 3 * 60 * 60 * 1000;

function readLiveCache(): LiveInfo | null {
  try {
    const raw = localStorage.getItem(LIVE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveInfo;
    if (!Number.isSafeInteger(parsed.follower) || !Number.isFinite(parsed.ts)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLiveCache(info: LiveInfo) {
  try {
    localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(info));
  } catch {
    /* 隐私模式等场景下忽略 */
  }
}

async function fetchLiveFollower(): Promise<number | null> {
  if (!LIVE_API_AVAILABLE) return null;
  try {
    const res = await fetch(`${BILI_API_BASE}/x/relation/stat?vmid=${profile.mid}`);
    if (!res.ok) return null;
    const json = await res.json();
    const follower = json?.data?.follower;
    return typeof follower === 'number' && json?.code === 0 ? follower : null;
  } catch {
    return null;
  }
}

let pendingLive: Promise<number | null> | null = null;

export function useBiliStats(): BiliStats {
  const [history, setHistory] = useState(initialHistory);
  const [live, setLive] = useState<LiveInfo | null>(null);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let cancelled = false;
    function refresh() {
      const time = Date.now();
      setNow(time);
      fetchHistory().then(file => {
        if (cancelled || !file) return;
        // 远端短暂不可用时，保留已经载入的较新历史。
        setHistory(old => Date.parse(file.updatedAt) >= Date.parse(old.updatedAt) ? file : old);
      });

      const cached = readLiveCache();
      if (cached && cached.ts <= time && time - cached.ts < LIVE_TTL &&
          chinaTime(cached.ts).slice(0, 10) === chinaTime(time).slice(0, 10)) {
        setLive(cached);
        return;
      }
      pendingLive ??= fetchLiveFollower().finally(() => { pendingLive = null; });
      pendingLive.then(follower => {
        if (cancelled || follower === null) return;
        const info = { follower, ts: Date.now() };
        setLive(info);
        writeLiveCache(info);
      });
    }
    refresh();
    const timer = import.meta.env.DEV ? window.setInterval(refresh, 3_600_000) : undefined;
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return useMemo(() => {
    const today = chinaTime(now).slice(0, 10);
    const freshLive = live && now - live.ts < LIVE_TTL ? live : null;
    const { snapshots, updatedAt } = mergeLive(history, freshLive, today);
    const latest = snapshots[snapshots.length - 1];
    const rate1 = followerGrowth(snapshots, today, 1);
    const timestamp = Date.parse(updatedAt);
    return {
      today,
      latest: applyStaticFallback(latest, snapshots),
      prev: snapshots[snapshots.length - 2] ?? latest,
      updated: chinaTime(timestamp),
      live: latest.date === today && now - timestamp < FRESH_WINDOW,
      rate1,
      rate7: followerGrowth(snapshots, today, 7),
      daily: {
        followers: rate1,
        views: dailyDelta(snapshots, 'views'),
        likes: dailyDelta(snapshots, 'likes'),
        videos: dailyDelta(snapshots, 'videos'),
      },
      snapshots,
    };
  }, [history, live, now]);
}

/** 数字滚动动画(1.2s ease-out) */
export function useCountUp(target: number, duration = 1200): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      // 首帧的时间戳可能早于 effect 执行时间，避免加载快照时短暂显示负数。
      const p = Math.max(0, Math.min(1, (t - t0) / duration));
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}
