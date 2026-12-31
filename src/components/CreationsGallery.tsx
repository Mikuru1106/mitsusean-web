import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FiArrowDown, FiArrowUp, FiChevronLeft, FiChevronRight, FiFilm, FiGrid, FiImage, FiMaximize2 } from 'react-icons/fi';
import { FaPlay, FaStar } from 'react-icons/fa';
import { creationFeatured, creations, kindLabel, type Creation } from '../data/creations';
import { useCarousel } from '../hooks/useCarousel';
import CreationLightbox from './CreationLightbox';
import SectionHeading from './SectionHeading';
import '../creations.css';

const categories = [
  { label: '全部', hash: '#works', kind: 'all', icon: FiGrid },
  { label: kindLabel.image, hash: '#ak-art', kind: 'image', icon: FiImage },
  { label: kindLabel.video, hash: '#ak-video', kind: 'video', icon: FiFilm },
] as const;

const defaultCategory = categories[0];

type Preview = { creation: Creation; trigger: HTMLButtonElement; items: Creation[] };
type OpenPreview = (preview: Preview) => void;

function Featured({ onOpen }: { onOpen: OpenPreview }) {
  const count = creationFeatured.length;
  const { index, prev, next, setIndex, handlers } = useCarousel(count);
  const stage = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  useLayoutEffect(() => {
    const el = stage.current;
    if (el?.contains(document.activeElement)) {
      el.querySelector<HTMLButtonElement>('[data-offset="0"]')?.focus({ preventScroll: true });
    }
  }, [index]);
  if (!count) return null;

  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    start.current = null;
    e.currentTarget.style.removeProperty('--drag');
    if (e.type !== 'pointercancel' && Math.abs(dx) > Math.max(38, Math.abs(dy))) {
      dragged.current = true;
      if (dx > 0) prev();
      else next();
    }
  };

  return (
    <div className="fan-feature" role="region" aria-label="精选作品" aria-roledescription="轮播"
      onKeyDown={handlers.onKeyDown}>
      <div className="fan-stage" ref={stage}
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return;
          start.current = { x: e.clientX, y: e.clientY };
          dragged.current = false;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!start.current || !e.isPrimary) return;
          const dx = e.clientX - start.current.x;
          e.currentTarget.style.setProperty('--drag', Math.max(-64, Math.min(dx * .45, 64)) + 'px');
        }}
        onPointerUp={finishDrag} onPointerCancel={finishDrag}>
        {creationFeatured.map((item, i) => {
          // 把环形索引折叠到当前作品左右，复用同一张卡，切换时平移到前景。
          const half = Math.floor(count / 2);
          const offset = (i - index + count + half) % count - half;
          const active = offset === 0;
          const video = item.kind === 'video';
          return (
            <button key={item.id} type="button" className="fan-slide" data-work={item.id}
              data-offset={offset} inert={Math.abs(offset) > 1} tabIndex={active ? 0 : -1}
              aria-label={active ? (video ? '播放 ' : '查看 ') + item.title : '切换至 ' + item.title}
              onClick={e => {
                if (dragged.current && e.detail) return;
                if (active) onOpen({ creation: item, trigger: e.currentTarget, items: creationFeatured });
                else setIndex(i);
              }}>
              <span className="fan-print">
                <img src={item.cover} alt="" loading="lazy" referrerPolicy="no-referrer" draggable={false} />
                <span className="fan-pick"><FaStar /> 精选</span>
                {video && <span className="fan-play"><FaPlay /></span>}
              </span>
              <span className="fan-caption">
                <strong>{item.title}</strong>
                <small>{item.credit}</small>
                <FiMaximize2 aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
      {count > 1 && <>
        <button type="button" className="fan-arrow fan-arrow--prev" aria-label="上一件精选" onClick={prev}><FiChevronLeft /></button>
        <button type="button" className="fan-arrow fan-arrow--next" aria-label="下一件精选" onClick={next}><FiChevronRight /></button>
        <div className="fan-dots">
          {creationFeatured.map((item, i) => <button key={item.id} type="button"
            aria-label={'精选第 ' + (i + 1) + ' 件'} aria-pressed={index === i} onClick={() => setIndex(i)} />)}
        </div>
        <span className="sr-only" aria-live="polite">{index + 1} / {count}，{creationFeatured[index].title}</span>
      </>}
    </div>
  );
}

// 保持文档顺序和键盘浏览顺序一致，按实际列宽计算每张卡占用的网格行数。
function Masonry({ items, onOpen }: { items: Creation[]; onOpen: OpenPreview }) {
  const grid = useRef<HTMLDivElement>(null);
  const previous = useRef(new Map<string, { x: number; y: number }>());
  const reading = useRef<{ width: number; id?: string; fraction: number } | null>(null);
  useLayoutEffect(() => {
    const wall = grid.current!;
    const section = wall.closest('section')!;
    const toolbar = section.querySelector<HTMLElement>('.fan-toolbar')!;
    const tiles = Array.from(wall.children) as HTMLElement[];
    // 记录筛选栏下正在看的作品。只在作品墙占据屏幕顶端时接管横竖屏切换。
    const remember = () => {
      if (reading.current && reading.current.width !== innerWidth) return;
      const bounds = section.getBoundingClientRect();
      if (bounds.top > innerHeight || bounds.bottom < 0) {
        reading.current = null;
        return;
      }
      const offset = parseFloat(getComputedStyle(toolbar).top);
      const line = toolbar.getBoundingClientRect().bottom;
      if (bounds.top > offset + 2 || bounds.bottom <= line) {
        reading.current = null;
        return;
      }
      const depth = line - wall.getBoundingClientRect().top;
      const i = depth > 0 ? tiles.findIndex(tile => tile.offsetTop + tile.offsetHeight > depth) : -1;
      reading.current = {
        width: innerWidth,
        id: items[i]?.id,
        fraction: i < 0 ? 0 : Math.max(0, depth - tiles[i].offsetTop) / tiles[i].offsetHeight,
      };
    };
    const restore = () => {
      const mark = reading.current;
      if (!mark || mark.width === innerWidth) return;
      const tile = tiles[items.findIndex(item => item.id === mark.id)];
      const offset = parseFloat(getComputedStyle(toolbar).top);
      const delta = tile
        ? wall.getBoundingClientRect().top + tile.offsetTop + mark.fraction * tile.offsetHeight - toolbar.offsetHeight - offset
        : section.getBoundingClientRect().top - offset;
      reading.current = null;
      window.scrollBy({ top: delta, behavior: 'instant' });
    };
    const arrange = (animate: boolean) => {
      const style = getComputedStyle(wall);
      const unit = parseFloat(style.gridAutoRows);
      const gap = parseFloat(style.columnGap);
      const spans = tiles.map(tile => Math.ceil(((tile.firstElementChild as HTMLElement).offsetHeight + gap) / unit));
      tiles.forEach((tile, i) => { tile.style.gridRowEnd = 'span ' + spans[i]; });

      const before = previous.current;
      const after = new Map<string, { x: number; y: number }>();
      tiles.forEach((tile, i) => {
        const id = items[i].id;
        after.set(id, { x: tile.offsetLeft, y: tile.offsetTop });
      });
      previous.current = after;
      if (!animate || !before.size || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      tiles.forEach((tile, i) => {
        const id = items[i].id;
        const from = before.get(id);
        const to = after.get(id)!;
        tile.animate([
          from ? { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` } : { opacity: 0, transform: 'translateY(18px) scale(.96)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    };
    arrange(!reading.current || reading.current.width === innerWidth);
    restore();
    remember();
    window.addEventListener('scroll', remember, { passive: true });
    const resize = () => {
      if (!reading.current || reading.current.width === innerWidth) return;
      arrange(false);
      restore();
      remember();
    };
    window.addEventListener('resize', resize);
    // 延迟更新后续板块的入场位置，避免在跳转分类时打断浏览器的平滑滚动。
    const observer = new ResizeObserver(() => {
      arrange(false);
      ScrollTrigger.refresh(true);
    });
    observer.observe(wall);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', remember);
      window.removeEventListener('resize', resize);
    };
  }, [items]);

  return (
    <div className="fan-grid" ref={grid}>
      {items.map(item => {
        const video = item.kind === 'video';
        return (
          <div className="fan-tile" key={item.id}>
            <button type="button" className="fan-card" aria-label={(video ? '播放 ' : '查看 ') + item.title + '，' + item.credit}
              data-kind={item.kind} data-work={item.id}
              onClick={e => onOpen({ creation: item, trigger: e.currentTarget, items })}>
              <img src={item.cover} alt="" loading="lazy" referrerPolicy="no-referrer"
                style={{ '--ratio': item.ratio, objectPosition: item.focus } as CSSProperties} />
              <span className="fan-type">
                {video ? <FaPlay /> : <FiImage />}{kindLabel[item.kind]}
              </span>
              <span className="fan-credit">
                <strong>{item.title}</strong>
                <small>{item.credit}</small>
                {video ? <FaPlay /> : <FiMaximize2 />}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function Works({ onOpen }: { onOpen: OpenPreview }) {
  const [oldest, setOldest] = useState(false);
  const [twoColumns, setTwoColumns] = useState(() => matchMedia('(max-width: 980px)').matches);
  useLayoutEffect(() => {
    const query = matchMedia('(max-width: 980px)');
    const update = () => setTwoColumns(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const { hash } = useLocation();
  const target = hash === '#ak-story' ? '#ak-video' : hash;
  const selected = ['#creations', '#songs', '#ak-all'].includes(target) ? defaultCategory :
    categories.find(tab => tab.hash === target);
  const [category, setCategory] = useState<typeof categories[number]>(selected ?? defaultCategory);
  // 跳到下个板块时保留筛选结果，避免整页突然变长。
  useLayoutEffect(() => {
    if (selected) setCategory(selected);
  }, [selected]);
  const items = useMemo(() => {
    const art = creations.filter(item => item.kind === 'image');
    if (category.kind === 'image') return art;
    const videos = creations.filter(item => item.kind === 'video');
    if (oldest) videos.reverse();
    if (category.kind === 'video') return videos;

    // 只对作品墙交错编排，插画按选图顺序，视频按日期顺序。
    const mixed: Creation[] = [];
    for (let i = 0; i < Math.max(videos.length, art.length); i++) {
      // 双列时每隔一组换边，避免视频和插画各占一列。
      const pair = twoColumns && i % 2 ? [art[i], videos[i]] : [videos[i], art[i]];
      for (const item of pair) if (item) mixed.push(item);
    }
    return mixed;
  }, [category, oldest, twoColumns]);

  return (
    <section id="works" className="fan-works" aria-labelledby="fan-wall-title">
      {categories.slice(1).map(tab => <span key={tab.hash} id={tab.hash.slice(1)} className="fan-anchor" />)}
      <span id="ak-all" className="fan-anchor" />
      <span id="ak-story" className="fan-anchor" />
      <div className="fan-toolbar">
        <h3 id="fan-wall-title"><FiGrid />作品墙 <span aria-live="polite">{items.length}</span></h3>
        <nav className="fan-filters" aria-label="作品分类">
          {categories.map(tab => (
            <Link key={tab.label} to={tab.hash} state={{ glide: true }} replace
              aria-current={tab === category ? 'location' : undefined}>{tab.label}</Link>
          ))}
        </nav>
        <button type="button" className="fan-sort" disabled={items.length < 2 || category.kind === 'image'}
          onClick={e => {
            const section = e.currentTarget.closest('section')!;
            if (section.getBoundingClientRect().top < 0) section.scrollIntoView({ block: 'start', behavior: 'instant' });
            setOldest(value => !value);
          }}>
          {oldest ? <FiArrowUp /> : <FiArrowDown />}{oldest ? '最早优先' : '最新优先'}
        </button>
      </div>
      {items.length ? <Masonry items={items} onOpen={onOpen} /> : (
        <div className="fan-empty" role="status">
          <category.icon aria-hidden="true" />
          <p>暂未收录{category.label}作品</p>
        </div>
      )}
    </section>
  );
}

export default function CreationsGallery() {
  const navigate = useNavigate();
  const { key, search, hash, state } = useLocation();
  const [preview, setPreview] = useState<Preview | null>(null);
  const open: OpenPreview = next => {
    if (next.creation.kind !== 'image') return setPreview(next);
    // 一个预览只占一条历史记录。左右翻图不改变地址、分类或返回次数。
    navigate({ search, hash }, {
      state: { galleryOrigin: key, galleryImage: next.creation.id, featured: next.items === creationFeatured },
    });
  };
  useLayoutEffect(() => {
    if (!state?.galleryImage) {
      setPreview(current => current?.creation.kind === 'image' ? null : current);
      return;
    }
    // 浏览器前进也可重新打开大图，历史记录中不保存 DOM 节点。
    const items = state.featured ? creationFeatured : creations;
    const creation = items.find(item => item.kind === 'image' && item.id === state.galleryImage);
    if (!creation) return;
    const selector = state.featured ? '.fan-slide' : '.fan-card';
    const trigger = document.querySelector<HTMLButtonElement>(`${selector}[data-work="${creation.id}"]`);
    if (trigger) setPreview({ creation, trigger, items });
  }, [state]);
  return (
    <section id="creations" className="fan-gallery" aria-labelledby="fan-title">
      <span id="songs" className="fan-anchor" />
      <SectionHeading id="fan-title" title="二创" accent="作品集" subtitle="Fan Creations" />
      <Featured onOpen={open} />
      <Works onOpen={open} />
      {preview && <CreationLightbox {...preview}
        onClose={() => preview.creation.kind === 'image' ? navigate(-1) : setPreview(null)} />}
    </section>
  );
}
