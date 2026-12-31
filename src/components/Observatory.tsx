import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { asset } from '../lib/asset';
import { calendarDays, dailyDeltas, lastWeekAverage, recentSnapshots, shiftDay } from '../lib/fanHistory';
import { songs } from '../data/content';
import type { BiliSnapshot } from '../data/history';
import {
  formatNum,
  useBiliStats,
  useCountUp,
  type BiliStats,
} from '../hooks/useBiliStats';
import { useBiliVideos } from '../hooks/useBiliVideos';
import SectionHeading from './SectionHeading';
import '../observatory.css';

gsap.registerPlugin(ScrollTrigger);

/* ==================================================
   工具
   ================================================== */
const fmt = (n: number) => n.toLocaleString('zh-CN');
const fmtSigned = (n: number) => `${n >= 0 ? '+' : '−'}${fmt(Math.abs(n))}`;

/** 2026-10-17 → 10月17日 */
const mdCN = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${Number(m)}月${Number(d)}日`;
};
/** 2026-10-17 → 10/17 */
const mdShort = (iso: string) => iso.slice(5).replace('-', '/');

/** 峰值日：单日涨粉最大的一天 */
function peakOf(deltas: { date: string; delta: number }[]) {
  return deltas.reduce((best, cur) => (cur.delta > best.delta ? cur : best), {
    date: '',
    delta: 0,
  });
}

/** 该指标最后一次真正采到的日期（采集断档时标注数据停在哪天） */
function lastCapturedDate(snaps: BiliSnapshot[], key: 'views' | 'likes' | 'videos') {
  for (let i = snaps.length - 1; i >= 0; i--) {
    if (Number.isFinite(snaps[i][key] as number)) return snaps[i].date;
  }
  return null;
}

function deltaPhrase(delta: number) {
  if (delta === 0) return <>，今天没什么变化。</>;
  return <>，今天{delta > 0 ? '多了' : '少了'} <b>{fmt(Math.abs(delta))}</b> 个。</>;
}

/* ==================================================
   KPI 卡
   ================================================== */
function KpiCard({
  label,
  sub,
  unit,
  value,
  daily,
  week,
  note,
}: {
  label: string;
  sub: string;
  unit?: string;
  value: number;
  daily: number | null;
  week?: number | null;
  note?: string;
}) {
  const shown = useCountUp(value);
  const flat = daily == null;

  return (
    <article className="obs-card obs-kpi">
      <p className="k-lbl">
        {label}
        <span>{sub}</span>
      </p>
      <p className="k-big">
        {fmt(shown)}
        {unit ? <span className="k-unit">{unit}</span> : null}
      </p>
      {flat && week === undefined ? (
        <p className="k-delta is-flat">{note ?? '待采集'}</p>
      ) : (
        <p className="k-delta">
          {flat ? '--' : fmtSigned(daily)}
          <span>
            {' '}/ 日{week !== undefined ? ` · 7日 ${week === null ? '--' : fmtSigned(week)}` : ''}
          </span>
        </p>
      )}
    </article>
  );
}

/* ==================================================
   曲线：粉丝增长
   ================================================== */
const CHART_W = 760;
const CHART_H = 230;
const PAD = { l: 44, r: 10, t: 18, b: 28 };

interface Pt {
  x: number;
  y: number;
  date: string;
  followers: number;
}

function buildPoints(data: BiliSnapshot[]): Pt[] {
  if (!data.length) return [];
  const values = data.map((d) => d.followers);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const iw = CHART_W - PAD.l - PAD.r;
  const ih = CHART_H - PAD.t - PAD.b;
  const days = Math.max(1, calendarDays(data[0].date, data[data.length - 1].date));
  return data.map((d) => ({
    x: +(PAD.l + (calendarDays(data[0].date, d.date) / days) * iw).toFixed(2),
    y: +(PAD.t + (1 - (d.followers - min) / span) * ih).toFixed(2),
    date: d.date,
    followers: d.followers,
  }));
}

function smoothPath(pts: Pt[]): string {
  if (pts.length < 2) return '';
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C ${p1.x + (p2.x - p0.x) / 6} ${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6} ${
      p2.y - (p3.y - p1.y) / 6
    } ${p2.x} ${p2.y}`;
  }
  return d;
}

function GrowthChart({
  stats,
  range,
}: {
  stats: BiliStats;
  range: 30 | 'all';
}) {
  const [hover, setHover] = useState<number | null>(null);
  const lineRef = useRef<SVGPathElement>(null);
  const areaRef = useRef<SVGPathElement>(null);

  const data = useMemo(() => recentSnapshots(stats.snapshots, range, stats.today), [stats, range]);
  const pts = useMemo(() => buildPoints(data), [data]);
  // 保留缺失日期对应的横向距离。线和填充都只在连续日期之间绘制。
  const { line, area, isolated } = useMemo(() => {
    const sections: Pt[][] = [];
    for (const point of pts) {
      const section = sections.at(-1);
      if (!section || calendarDays(section[section.length - 1].date, point.date) > 1) {
        sections.push([point]);
      } else {
        section.push(point);
      }
    }
    const lines: string[] = [];
    const areas: string[] = [];
    const isolated: Pt[] = [];
    for (const section of sections) {
      if (section.length === 1) {
        if (section[0] !== pts.at(-1)) isolated.push(section[0]);
        continue;
      }
      const path = smoothPath(section);
      const bottom = CHART_H - PAD.b;
      lines.push(path);
      areas.push(`${path} L ${section[section.length - 1].x} ${bottom} L ${section[0].x} ${bottom} Z`);
    }
    return { line: lines.join(' '), area: areas.join(' '), isolated };
  }, [pts]);

  const summary = useMemo(() => {
    if (pts.length < 2) return null;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const deltas = dailyDeltas(pts);
    const maxDaily = deltas.length ? Math.max(...deltas.map(d => d.delta)) : null;
    return { first, last, gain: last.followers - first.followers, maxDaily };
  }, [pts]);

  useEffect(() => {
    const path = lineRef.current;
    if (!path || !line) return;
    const len = path.getTotalLength();
    const tl = gsap.timeline();
    tl.fromTo(
      path,
      { strokeDasharray: len, strokeDashoffset: len },
      { strokeDashoffset: 0, duration: 1.4, ease: 'power2.out' },
    );
    if (areaRef.current) {
      tl.fromTo(areaRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9 }, 0.3);
    }
    return () => {
      tl.kill();
    };
  }, [line]);

  const ticks = useMemo(() => {
    if (!data.length) return [];
    const values = data.map((d) => d.followers);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const ih = CHART_H - PAD.t - PAD.b;
    return [0, 1, 2, 3].map((k) => {
      const v = Math.round(max - (k / 3) * span);
      return { y: PAD.t + (k / 3) * ih, text: `${(v / 10000).toFixed(1)}万` };
    });
  }, [data]);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pts.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * CHART_W;
    let best = 0;
    let dist = Infinity;
    pts.forEach((p, i) => {
      const d = Math.abs(p.x - x);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    setHover(best);
  };

  const hp = hover != null ? pts[hover] : null;
  const hpPrev = hp && hover != null && hover > 0 &&
    calendarDays(pts[hover - 1].date, hp.date) === 1 ? pts[hover - 1] : null;

  return (
    <article className="obs-card obs-pad">
      <div className="obs-card-head">
        <h3>粉丝增长</h3>
        <span className="obs-hint">悬停看单日</span>
      </div>

      <div className="obs-chart">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          role="img"
          aria-label="粉丝增长折线图"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="obs-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b7a6ee" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#b7a6ee" stopOpacity="0" />
            </linearGradient>
          </defs>

          {ticks.map((t, k) => (
            <g key={t.y}>
              <line
                x1={PAD.l}
                y1={t.y}
                x2={CHART_W - PAD.r}
                y2={t.y}
                stroke="rgba(38,28,58,.07)"
                strokeDasharray={k === 3 ? '0' : '2 6'}
              />
              <text
                x={PAD.l - 10}
                y={t.y + 3.5}
                textAnchor="end"
                fill="#b6b2c4"
                fontSize="9.5"
                fontFamily="ui-monospace,Consolas,monospace"
              >
                {t.text}
              </text>
            </g>
          ))}

          {area && <path ref={areaRef} d={area} fill="url(#obs-area)" />}
          {line && (
            <path
              ref={lineRef}
              d={line}
              fill="none"
              stroke="#241f2e"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {isolated.map(p => <circle key={p.date} cx={p.x} cy={p.y} r="2.5" fill="#241f2e" />)}
          {pts.length === 0 && (
            <text x="50%" y="50%" textAnchor="middle" fill="#b6b2c4">最近 30 日暂无记录</text>
          )}
          {/* 末端点：青柠 */}
          {pts.length > 0 && (
            <g>
              <circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r="9" fill="rgba(217,242,124,.55)" />
              <circle
                cx={pts[pts.length - 1].x}
                cy={pts[pts.length - 1].y}
                r="4.2"
                fill="#c8e85c"
                stroke="#fdfcff"
                strokeWidth="2"
              />
            </g>
          )}

          {/* 悬停 */}
          {hp && (
            <g pointerEvents="none">
              <line
                x1={hp.x}
                y1={PAD.t - 6}
                x2={hp.x}
                y2={CHART_H - PAD.b}
                stroke="rgba(38,28,58,.22)"
                strokeDasharray="2 4"
              />
              <circle cx={hp.x} cy={hp.y} r="4" fill="#241f2e" stroke="#fdfcff" strokeWidth="2" />
            </g>
          )}

          {/* x 轴 */}
          {pts.length === 1 && (
            <text x={pts[0].x} y={CHART_H - 8} fill="#b6b2c4" fontSize="9.5">{mdShort(pts[0].date)}</text>
          )}
          {pts.length > 1 && (
            <>
              <text x={pts[0].x} y={CHART_H - 8} fill="#b6b2c4" fontSize="9.5" fontFamily="ui-monospace,Consolas,monospace">
                {mdShort(pts[0].date)}
              </text>
              <text
                x={pts[pts.length - 1].x}
                y={CHART_H - 8}
                textAnchor="end"
                fill="#b6b2c4"
                fontSize="9.5"
                fontFamily="ui-monospace,Consolas,monospace"
              >
                {mdShort(pts[pts.length - 1].date)}
              </text>
            </>
          )}
        </svg>

        {hp && (
          <div
            className="obs-tip"
            style={{
              left: `${Math.min(90, Math.max(10, (hp.x / CHART_W) * 100))}%`,
              top: `${(hp.y / CHART_H) * 100}%`,
              marginTop: '-14px',
            }}
          >
            <span className="d">{mdShort(hp.date)}</span>
            <b>{fmt(hp.followers)}</b>
            {hpPrev ? <i>{fmtSigned(hp.followers - hpPrev.followers)}</i> : null}
          </div>
        )}
      </div>

      {summary && (
        <div className="obs-foot">
          <span>
            起点 <b>{fmt(summary.first.followers)}</b>
          </span>
          <span>
            最新 <b>{fmt(summary.last.followers)}</b>
          </span>
          <span>
            区间增幅 <b className="is-up">{fmtSigned(summary.gain)}</b>
          </span>
          <span>
            最大单日 <b>{summary.maxDaily === null ? '--' : fmtSigned(summary.maxDaily)}</b>
          </span>
        </div>
      )}
    </article>
  );
}

/* ==================================================
   热力：每日净涨粉
   ================================================== */
const HEAT_COLORS = [
  'rgba(139,116,216,.08)',
  'rgba(139,116,216,.24)',
  'rgba(139,116,216,.42)',
  'rgba(139,116,216,.64)',
  'rgba(139,116,216,.9)',
];

function HeatCard({ stats }: { stats: BiliStats }) {
  const { cells, recorded, rows, average } = useMemo(() => {
    const deltas = dailyDeltas(stats.snapshots);
    const sorted = deltas.map((d) => d.delta).sort((a, b) => a - b);
    const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1)))] ?? 0;
    const [t1, t2, t3, t4] = [q(0.15), q(0.4), q(0.65), q(0.85)];
    const level = (v: number) => (v >= t4 ? 4 : v >= t3 ? 3 : v >= t2 ? 2 : v >= t1 ? 1 : 0);

    const first = stats.snapshots[0].date;
    const days = calendarDays(first, stats.latest.date);
    const values = new Map(deltas.map(d => [d.date, d.delta]));
    const pad = (13 - days % 13) % 13;
    const cells = Array.from({ length: days + pad }, (_, i) => {
      if (i < pad) return null;
      const date = shiftDay(first, i - pad + 1);
      const delta = values.get(date);
      return { date, delta, color: delta == null ? 'transparent' : HEAT_COLORS[level(delta)] };
    });
    return {
      cells,
      recorded: deltas.length,
      rows: Math.max(1, cells.length / 13),
      average: lastWeekAverage(deltas, stats.today),
    };
  }, [stats]);

  return (
    <article className="obs-card obs-pad">
      <div className="obs-card-head">
        <h3>涨粉热力</h3>
        <span className="obs-hint">已记录 {recorded} 天</span>
      </div>

      <div
        className="obs-heat"
        role="img"
        aria-label="每日净涨粉热力图"
        style={{ gridTemplateRows: `repeat(${rows}, 1fr)` }}
      >
        {cells.map((c, i) => (
          <i
            key={c?.date ?? `empty-${i}`}
            style={{ background: c?.color ?? 'rgba(38,28,58,.045)' }}
            title={c ? `${mdShort(c.date)} · ${c.delta == null ? '尚未记录' : fmtSigned(c.delta)}` : undefined}
          />
        ))}
      </div>

      <div className="obs-heat-legend">
        <span>少</span>
        {HEAT_COLORS.map((c) => (
          <i key={c} style={{ background: c }} />
        ))}
        <span>多</span>
      </div>

      <p className="obs-note-line">
        <span className="bullet" />
        <span>
          {average == null ? '近 7 天数据不完整，暂无日均。' : (
            <>截至昨日，近 7 天日均 <b>{fmtSigned(average)}</b>。</>
          )}
        </span>
      </p>
    </article>
  );
}

/* ==================================================
   TOP 视频
   ================================================== */
interface TopItem {
  id: string;
  title: string;
  plays: number;
}

function TopClips() {
  const liveVideos = useBiliVideos();

  const top = useMemo<TopItem[]>(() => {
    const src: TopItem[] = liveVideos.length
      ? liveVideos.map((v) => ({ id: v.bvid, title: v.title, plays: v.plays }))
      : songs.map((s) => ({ id: s.id, title: s.title, plays: s.plays }));
    return [...src].sort((a, b) => b.plays - a.plays).slice(0, 5);
  }, [liveVideos]);

  if (!top.length) return null;
  const max = Math.max(1, ...top.map((t) => t.plays));

  return (
    <section>
      <div className="obs-section-head">
        <h3>播放最高的视频</h3>
        <span className="obs-hint">TOP 5 / 播放</span>
      </div>

      <ol className="obs-tops">
        {top.map((t, i) => (
          <li key={t.id} className="obs-card obs-clip">
            {i === 0 && <span className="badge">TOP 1</span>}
            <span className="rank">{String(i + 1).padStart(2, '0')}</span>
            <p className="t" title={t.title}>
              {t.title}
            </p>
            <p className="p">
              {fmt(t.plays)}
              <span className="u">播放</span>
            </p>
            <span className="bar">
              <i style={{ width: `${((t.plays / max) * 100).toFixed(1)}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ==================================================
   Observatory 板块
   ================================================== */
export default function Observatory() {
  const stats = useBiliStats();
  const rootRef = useRef<HTMLElement>(null);
  const [range, setRange] = useState<30 | 'all'>('all');

  const intro = useMemo(() => {
    const snaps = stats.snapshots;
    if (snaps.length < 2) return null;
    const first = snaps[0];
    const last = snaps[snaps.length - 1];
    const start = shiftDay(stats.today, -29);
    const peak = peakOf(dailyDeltas(snaps).filter(d => d.date >= start));
    return {
      day: calendarDays(first.date, last.date) + 1,
      peakDate: peak.date,
      peakDelta: peak.delta,
      peakIsLatest: peak.date === last.date,
      followers: last.followers,
      lastDelta: stats.rate1,
      gain: last.followers - first.followers,
    };
  }, [stats]);

  const viewsCaptured = lastCapturedDate(stats.snapshots, 'views');
  const likesCaptured = lastCapturedDate(stats.snapshots, 'likes');
  const no = String(stats.snapshots.length).padStart(3, '0');

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      // 尊重系统「减少动态效果」：不加动画，内容直接可见
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const bands = root.querySelectorAll<HTMLElement>('.obs-band');
      const copy = root.querySelector<HTMLElement>('.obs-stage-copy');
      const figure = root.querySelector<HTMLElement>('.obs-figure');
      const blocks = root.querySelectorAll<HTMLElement>('.obs-rv');

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: { trigger: root, start: 'top 95%', end: 'top 30%', scrub: .18 },
      });

      // 标题使用全站统一的滚动动画，色条、数据摘要和立绘依次入场。
      tl.from(bands, { scaleX: 0, opacity: 0, duration: 1.1, stagger: 0.1, transformOrigin: 'left center' }, 0)
        .from(copy, { opacity: 0, y: 18, duration: 0.85 }, 0.25)
        .from(figure, { y: 76, opacity: 0, duration: 1.15 }, 0.5);

      // 位移只作用于整组，卡片仅错峰淡入，避免与单卡的悬停过渡争用 transform。
      blocks.forEach(block => {
        const items = block.classList.contains('obs-kpis') ? block.children : block;
        gsap.timeline({
          defaults: { duration: .6, ease: 'power3.out' },
          scrollTrigger: { trigger: block, start: 'top 98%', end: 'top 70%', scrub: .15 },
        })
          .fromTo(block, { y: 22 }, { y: 0 }, 0)
          .fromTo(items, { opacity: 0 }, { opacity: 1, stagger: .07 }, 0);
      });
    },
    { scope: rootRef },
  );

  return (
    <section id="observatory" ref={rootRef} className="obs-page" aria-labelledby="obs-title">
      <div className="obs-wrap">
        <SectionHeading id="obs-title" title="B站数据" accent="观测舱"
          subtitle={`Source Observatory · No.${no}`} />
        <div className="obs-stage">
          <div className="obs-stage-copy">
            <span className="obs-band" aria-hidden="true" />
            <span className="obs-band is-soft" aria-hidden="true" />
            <p className="obs-lede">
              {intro ? (
                <>
                  第 <b>{intro.day}</b> 天。
                  {intro.lastDelta != null && intro.peakDelta >= 100 && intro.peakDate && !intro.peakIsLatest ? (
                    <>
                      {mdCN(intro.peakDate)}那一波之后曲线没再落回去 —— 现在是{' '}
                      <b>{formatNum(intro.followers)}</b>
                      {deltaPhrase(intro.lastDelta)}
                    </>
                  ) : (
                    <>
                      从 {fmt(stats.snapshots[0]?.followers ?? 0)} 走到 {formatNum(intro.followers)}，一共多了{' '}
                      <b>{fmtSigned(intro.gain)}</b> 个。
                    </>
                  )}
                </>
              ) : (
                <>正在读取每日快照……</>
              )}
            </p>

            <div className="obs-pills">
              <span className={`obs-pill${stats.live ? ' is-lime' : ''}`}>
                <i className="dot" />
                {stats.live ? 'LIVE · 每小时同步' : `快照 · ${mdShort(stats.updated.slice(0, 10))}`}
              </span>
              <div className="obs-seg" role="group" aria-label="时间区间">
                {([30, 'all'] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                    {r === 30 ? '30 日' : '全部'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <img className="obs-figure" src={asset('/images/heroine-wave.png')} alt="水聖安 Q 版立绘" />
        </div>

        {/* KPI */}
        <section className="obs-kpis obs-rv" aria-label="核心数据">
          <KpiCard
            label="粉丝"
            sub="FANS"
            unit="人"
            value={stats.latest.followers}
            daily={stats.daily.followers}
            week={stats.rate7}
          />
          <KpiCard
            label="播放"
            sub="VIEWS"
            value={stats.latest.views}
            daily={stats.daily.views}
            note={viewsCaptured ? `${mdShort(viewsCaptured)} 采集` : '待采集'}
          />
          <KpiCard
            label="获赞"
            sub="LIKES"
            value={stats.latest.likes}
            daily={stats.daily.likes}
            note={likesCaptured ? `${mdShort(likesCaptured)} 采集` : '待采集'}
          />
          <KpiCard label="稿件" sub="WORKS" unit="条" value={stats.latest.videos} daily={stats.daily.videos} note="近期未更新" />
        </section>

        {/* 曲线 + 热力 */}
        <div className="obs-main obs-rv">
          <GrowthChart stats={stats} range={range} />
          <HeatCard stats={stats} />
        </div>

        {/* TOP 5 */}
        <div className="obs-rv">
          <TopClips />
        </div>
      </div>
    </section>
  );
}
