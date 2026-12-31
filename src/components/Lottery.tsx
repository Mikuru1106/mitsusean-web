import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { FaHeart, FaPlay, FaStar } from 'react-icons/fa';
import { FiArrowRight, FiArrowUpRight, FiBookOpen, FiHeart, FiX } from 'react-icons/fi';
import { SiBilibili } from 'react-icons/si';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { profile } from '../data/content';
import SectionHeading from './SectionHeading';
import { asset } from '../lib/asset';
import cloudCamera from '../assets/camera-cloud.webp';
import { printPhoto } from '../lib/printPhoto';
import { formatNum } from '../hooks/useBiliStats';
import { useBiliVideos } from '../hooks/useBiliVideos';
import { albumKey, createPool, drawMemory, readAlbum, type Memory } from '../lib/memoryAlbum';
import '../video-lottery.css';

const smallScreen = '(max-width: 760px)';
const watchUrl = (card: Memory) => 'https://www.bilibili.com/video/' + card.bvid;

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return <dialog ref={ref} className="ga-dialog" aria-label={title}
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close(); }}
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    {children}
  </dialog>;
}

function Close({ close }: { close: () => void }) {
  return <button type="button" className="ga-close" aria-label="关闭" onClick={close}><FiX /></button>;
}

function Cover({ card, lazy }: { card: Memory; lazy?: boolean }) {
  const [failed, setFailed] = useState(false);
  return <span className="ga-cover">
    {card.thumbnail && !failed
      ? <img src={card.thumbnail} loading={lazy ? 'lazy' : 'eager'} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      : <span className="ga-no-cover" aria-hidden="true"><FaStar /> MITSUSEAN <FaStar /></span>}
  </span>;
}

function Favorite({ card, toggle }: { card: Memory; toggle: (card: Memory) => void }) {
  return <button type="button" className="ga-fav" onClick={() => toggle(card)}
    aria-label={card.favorite ? '取消收藏' : '收藏'} aria-pressed={card.favorite}>
    {card.favorite ? <FaHeart /> : <FiHeart />}<span>{card.favorite ? '已收藏' : '收藏'}</span>
  </button>;
}

type CardActions = { toggle: (card: Memory) => void; play: (card: Memory) => void; close: () => void };

function Polaroid({ card, toggle, play, close, ref, printing }: CardActions & {
  card: Memory; ref?: Ref<HTMLElement>; printing?: boolean;
}) {
  return <article className="ga-photo" ref={ref} data-kind={card.kind} data-printing={printing} inert={printing}>
    <Close close={close} />
    <button type="button" className="ga-watch" onClick={() => play(card)} aria-label={'播放 ' + card.title}>
      <Cover card={card} />
      <span className="ga-play"><FaPlay /></span>
      <span className="ga-kind"><FaStar />{card.kind}</span>
    </button>
    <h3 title={card.title}>{card.title}</h3>
    <div className="ga-meta">
      <span>{card.publishedAt?.slice(0, 10).replaceAll('-', '.')}　{formatNum(card.plays)} 播放</span>
      <a href={watchUrl(card)} target="_blank" rel="noreferrer">去 B 站 <FiArrowUpRight /></a>
    </div>
    <p className="ga-note">{card.note}</p>
    <div className="ga-photo-actions">
      <button type="button" className="ga-primary" onClick={() => play(card)}><FaPlay />立即播放</button>
      <Favorite card={card} toggle={toggle} />
    </div>
  </article>;
}

function Album({ album, count, total, saved, close, toggle, play }: CardActions & {
  album: Memory[]; count: number; total: number; saved: boolean;
}) {
  const [favorites, setFavorites] = useState(false);
  const [inspecting, setInspecting] = useState<string>();
  const selected = album.find(card => card.bvid === inspecting);
  const liked = album.filter(card => card.favorite);
  const items = favorites ? liked : album;
  return <Modal title="我的收藏册" close={close}>
    <section className="ga-album">
      <header>
        <h3><FiBookOpen /> 我的收藏册</h3>
        <Close close={close} />
      </header>
      <p>已收集 {count} / {total}　·　{saved ? '仅保存在当前浏览器' : '无法保存，刷新后记录会丢失'}</p>
      <progress value={count} max={total} aria-label="收集进度" />
      <div className="ga-tabs">
        <button type="button" aria-pressed={!favorites} onClick={() => setFavorites(false)}>拍摄记录 {album.length}</button>
        <button type="button" aria-pressed={favorites} onClick={() => setFavorites(true)}>我的收藏 {liked.length}</button>
      </div>
      {items.length ? <ul className="ga-prints">
        {items.map(card => <li key={card.bvid} data-kind={card.kind}>
          <button type="button" className="ga-inspect" onClick={() => setInspecting(card.bvid)}>
            <Cover card={card} lazy />
            <strong title={card.title}>{card.title}</strong>
            <small><FaStar />{card.kind}</small>
          </button>
          <Favorite card={card} toggle={toggle} />
        </li>)}
      </ul> : <div className="ga-empty">
        <FiHeart />
        {favorites ? '按下卡片上的爱心，把喜欢的回忆留在这里。' : '还没有照片，去拍一张试试吧！'}
        <button type="button" className="ga-primary" onClick={close}>回到拍立得</button>
      </div>}
    </section>
    {selected && <Modal title="回忆照片" close={() => setInspecting(undefined)}>
      <Polaroid card={selected} toggle={toggle} play={play} close={() => setInspecting(undefined)} />
    </Modal>}
  </Modal>;
}

function Player({ card, close }: { card: Memory; close: () => void }) {
  useEffect(() => {
    document.querySelectorAll<HTMLAudioElement>('#hero audio, #about audio').forEach(audio => audio.pause());
  }, []);
  return <Modal title={card.title} close={close}>
    <div className="ga-player">
      <iframe src={`https://player.bilibili.com/player.html?bvid=${card.bvid}&autoplay=1`}
        title={card.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
      <div><h3>{card.title}</h3>
        <a href={watchUrl(card)} target="_blank" rel="noreferrer">去 B 站观看 <FiArrowUpRight /></a>
        <Close close={close} />
      </div>
    </div>
  </Modal>;
}

function SamplePrints() {
  return <div className="ga-samples" aria-hidden="true">
    <div className="ga-sample ga-sample-left">
      <img src={asset('/images/poster/BV13Hhy6REHp.jpg')} alt="" loading="lazy" />
      <span>2026.09.25</span>
      <svg viewBox="0 0 60 46" fill="none">
        <path d="M32 38C27 36 6 19 8 10s17-4 21 10C35 7 50 1 52 10S40 33 26 42" />
      </svg>
    </div>
    <div className="ga-sample ga-sample-right">
      <img src={asset('/images/poster/BV1h3Ej6yE4i.jpg')} alt="" loading="lazy" />
      <span>2026.06.09</span>
      <svg viewBox="0 0 60 46" fill="none">
        <path d="M11 36 25 3l5 33L4 15l38 3L9 39m31-5 12-5m-13-1 6-7" />
      </svg>
    </div>
  </div>;
}

export default function Lottery() {
  const { key } = useLocation();
  const navigate = useNavigate();
  const curtain = useRef<HTMLDialogElement>(null);
  const aboutState = { letterOrigin: key };
  const videos = useBiliVideos();
  const pool = useMemo(() => createPool(videos), [videos]);
  const [album, setAlbum] = useState(readAlbum);
  const [saved, setSaved] = useState(true);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [active, setActive] = useState<Memory>();
  const [pending, setPending] = useState<Memory>();
  const [revealed, setRevealed] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia(smallScreen).matches);
  const camera = useRef<HTMLButtonElement>(null);
  const paper = useRef<HTMLElement>(null);
  const startX = useRef<number | null>(null);
  const result = pending ?? (revealed ? album[0] : undefined);
  const busy = !!pending;
  const collected = new Set(album.map(card => card.bvid));
  const count = pool.filter(v => collected.has(v.bvid)).length;

  useEffect(() => {
    const media = matchMedia(smallScreen);
    const change = () => setMobile(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  const updateAlbum = useCallback((next: Memory[]) => {
    setAlbum(next);
    try {
      localStorage.setItem(albumKey, JSON.stringify(next));
      setSaved(true);
    } catch { setSaved(false); }
  }, []);
  const toggle = (card: Memory) => updateAlbum(album.map(item => item.bvid === card.bvid
    ? { ...item, favorite: !item.favorite } : item));

  const draw = () => {
    if (startX.current !== null || !pool.length || !camera.current) return;
    startX.current = camera.current.getBoundingClientRect().left;
    setRevealed(false);
    setPending(drawMemory(pool, album));
  };

  useLayoutEffect(() => {
    if (!pending || !camera.current || !paper.current || startX.current === null) return;
    return printPhoto(camera.current, paper.current, startX.current, () => {
      startX.current = null;
      updateAlbum([pending, ...album.filter(card => card.bvid !== pending.bvid)]);
      setPending(undefined);
      setRevealed(true);
    });
  }, [pending, album, mobile, updateAlbum]);

  const dismiss = () => {
    startX.current = null;
    setPending(undefined);
    setRevealed(false);
  };
  const photo = result && <div className="ga-paper-path">
    <Polaroid key={result.bvid} ref={paper} card={result} printing={busy}
      close={dismiss} play={setActive} toggle={toggle} />
  </div>;

  return (
    <section id="lottery" className="video-lottery" aria-labelledby="ga-title">
      <div className="lot-wrap">
        <SectionHeading id="ga-title" title="回忆" accent="拍立得" subtitle="Instant Memories" />

        <div className="ga-stage" data-busy={busy} data-open={!!result && !mobile}>
          <div className="ga-viewfinder" aria-hidden="true" />
          <SamplePrints />
          <button ref={camera} className="ga-camera" type="button" aria-busy={busy}
            aria-label="云朵蓝拍立得，按下快门随机拍一张视频照片" onClick={draw} disabled={busy || !pool.length}>
            <img src={cloudCamera} alt="" width="1536" height="1024" draggable={false} loading="lazy" />
            <span className="ga-lens" />
            <span className="ga-flash" />
          </button>
          {photo && (mobile ? <Modal title="刚拍的回忆照片" close={dismiss}>{photo}</Modal> : photo)}
        </div>
        <div className="ga-actions">
          <button className="ga-open" type="button" onClick={() => setAlbumOpen(true)} disabled={busy}>
            <FiBookOpen /> 我的收藏册 <span>{count} / {pool.length}</span>
          </button>
        </div>
        <p className="sr-only" role="status">{pending ? '显影中' : result && `拍到了${result.kind}，${result.title}。已收集 ${count} 条视频`}</p>
      </div>
      <div className="lot-outro" id="letter">
        <div className="lot-farewell">
          <svg aria-hidden="true" viewBox="0 0 88 72" fill="none">
            <g transform="rotate(-10 44 36)" stroke="#9580cf" strokeWidth="2.3" strokeLinejoin="round">
              <rect x="12" y="16" width="63" height="44" rx="6" fill="#fff" />
              <path d="M14 57 39 36q4-4 9 0l25 21" fill="#f5f1ff" />
              <path d="m13 19 26 20q4 3 9 0l26-20q-2-3-6-3H19q-4 0-6 3Z" fill="#e4dcff" />
              <path d="M44 47c-20-12-7-22 0-14 6-8 19 2 0 14Z" fill="#ff96bb" stroke="white" />
            </g>
            <path fill="#ffcc69" d="M80 33q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9"/>
            <path fill="#b5a2ed" d="M9 3q1 9 9 10-8 1-9 10-1-9-9-10Q8 12 9 3"/>
          </svg>
          <div>
            <h2>谢谢你来玩！</h2>
            <p>给你留了一封信，放在「关于」里。</p>
          </div>
        </div>
        <div className="lot-links">
          <Link to="/about" state={aboutState} onClick={event => {
            // 新标签页、辅助按键和减少动态效果模式走原来的链接。
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
                matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            event.preventDefault();
            curtain.current?.showModal();
          }}>关于 <FiArrowRight aria-hidden="true" /></Link>
          <a href={profile.social.bilibili.url} target="_blank" rel="noopener noreferrer">
            <SiBilibili aria-hidden="true" /> 前往 B 站 <FiArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>

      <dialog ref={curtain} key={key} className="credits-curtain" aria-label="进入制作名单"
        onAnimationEnd={event => {
          if (event.currentTarget.open) void navigate('/about', { state: aboutState });
        }} />

      {albumOpen && <Album album={album} count={count} total={pool.length} saved={saved}
        close={() => setAlbumOpen(false)} toggle={toggle} play={setActive} />}
      {active && <Player card={active} close={() => setActive(undefined)} />}
    </section>
  );
}
