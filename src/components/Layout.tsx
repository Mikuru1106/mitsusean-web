import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useMatch } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import '../palette-preview.css';

export default function Layout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const standalone = !!useMatch('/about');
  const letterOrigin = useRef<string | undefined>(undefined);
  const galleryOrigin = useRef<string | undefined>(undefined);
  useEffect(() => {
    document.documentElement.dataset.palette = 'lavender';
    return () => { delete document.documentElement.dataset.palette; };
  }, []);

  useEffect(() => {
    if (standalone) return;
    const header = document.querySelector('header');
    if (!header) return;
    const update = () => document.documentElement.style.setProperty('--site-header-offset', `${Math.ceil(header.getBoundingClientRect().bottom + 8)}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    // 作品墙在 resize 时立即重排，需要先同步横竖屏切换后的导航高度。
    window.addEventListener('resize', update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update, true);
    };
  }, [standalone]);

  useEffect(() => {
    // 从信件返回时，入口前的异步内容可能还没有撑开，按原历史记录定位。
    const returning = location.pathname === '/' && letterOrigin.current === location.key;
    letterOrigin.current = location.state?.letterOrigin;
    // 大图的历史记录沿用当前地址，不要重新滚到分类栏。
    const closingPreview = galleryOrigin.current === location.key;
    galleryOrigin.current = location.state?.galleryOrigin;
    if (closingPreview || galleryOrigin.current) return;
    if (standalone) return;
    const anchor = returning ? 'letter' : location.hash.slice(1);
    if (!anchor) return;
    let alignment: ResizeObserver | undefined;
    const landing = new AbortController();
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(anchor);
      if (!target) return;
      const offset = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-offset')) || 72;
      const glide = !returning && location.state?.glide && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: window.scrollY + target.getBoundingClientRect().top - offset,
        behavior: glide ? 'smooth' : 'instant',
      });
      // 独立自习室返回时，浏览器的初始锚点和异步布局可能在首次定位后再次滚动。
      // 只校正未交互的落地页，第一次手动操作后立即交还滚动控制权。
      if (anchor === 'study' && !glide) {
        const { signal } = landing;
        const release = () => landing.abort();
        for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'pagehide']) {
          window.addEventListener(type, release, { signal, passive: true, capture: true });
        }
        const align = () => {
          if (signal.aborted) return;
          const top = parseFloat(getComputedStyle(target).scrollMarginTop);
          if (Math.abs(target.getBoundingClientRect().top - top) > 1) {
            target.scrollIntoView({ block: 'start', behavior: 'instant' });
          }
        };
        window.addEventListener('pageshow', align, { signal });
        window.addEventListener('scrollend', align, { signal });
        alignment = new ResizeObserver(align);
        alignment.observe(document.body);
        signal.addEventListener('abort', () => alignment?.disconnect());
      }
      // 直达拍立得或信纸时，上方观测区的异步图表、立绘可能还没撑开。
      // 只在页面仍停留于原锚点时补偿高度变化，手动滚动后不再干预。
      if ((target.id === 'lottery' || target.id === 'letter') && !glide) {
        let pinnedAt = window.scrollY;
        alignment = new ResizeObserver(() => {
          if (window.scrollY !== pinnedAt) return alignment?.disconnect();
          target.scrollIntoView({ behavior: 'instant', block: 'start' });
          pinnedAt = window.scrollY;
        });
        alignment.observe(document.body);
      }
    });
    return () => {
      landing.abort();
      cancelAnimationFrame(frame);
      alignment?.disconnect();
    };
  }, [location.key, location.pathname, location.hash, location.state, standalone]);

  if (standalone) return <main>{children}</main>;

  return (
    <div className="min-h-screen flex flex-col relative isolate">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
