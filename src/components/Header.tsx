import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiMenu, FiX } from 'react-icons/fi';
import { FaHeart } from 'react-icons/fa';
import { profile, navLinks } from '../data/content';
import { formatNum, useBiliStats } from '../hooks/useBiliStats';

export default function Header() {
  const stats = useBiliStats();

  const [open, setOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const location = useLocation();
  const home = location.pathname === '/' ? '/' + location.search : '/';
  const [currentSection, setCurrentSection] = useState('#hero');

  useEffect(() => {
    if (location.pathname !== '/') return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setAtTop(window.scrollY < 56);
      const offset = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-offset')) || 72) + 16;
      let current = '#hero';
      for (const link of navLinks) {
        if (!link.path.startsWith('#')) continue;
        const section = document.getElementById(link.path.slice(1));
        if (section && section.getBoundingClientRect().top <= offset) current = link.path;
      }
      setCurrentSection(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  return (
    <header className="site-header fixed inset-x-0 top-0 z-50" data-cover={location.pathname === '/' && atTop}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <nav aria-label="主导航">
        <Link to={home + '#hero'} state={{ glide: true }} onClick={() => setOpen(false)}
          className="site-brand" aria-label={`返回${profile.name}首页`}>
          <svg viewBox="0 0 54 48" fill="currentColor" aria-hidden="true">
            <path d="M25 1C23 19 21 21 2 25c18 1 20 5 22 22 4-18 6-20 23-23C30 21 28 19 25 1Z"/>
            <path d="M44 0q-1 9-10 10 9 1 10 10 1-9 10-10Q45 9 44 0Z"/>
            <ellipse cx="25" cy="25" rx="25" ry="9" transform="rotate(-35 25 25)" fill="none" stroke="currentColor" strokeWidth="2"/>
          </svg>
          <span>{profile.nameJP}<small>FOR MITSUSEAN</small></span>
        </Link>

        <button type="button" className="waterfall-menu" aria-label={open ? '收起导航' : '打开导航'} aria-expanded={open}
          aria-controls="waterfall-nav" onClick={() => setOpen(!open)}>
          {open ? <FiX /> : <FiMenu />}
        </button>
        <div id="waterfall-nav" className={open ? 'is-open' : undefined}>
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={home + link.path}
              aria-current={location.pathname === '/' && currentSection === link.path ? 'location' : undefined} state={{ glide: true }} onClick={() => setOpen(false)}
            >
              {link.label}
              <svg aria-hidden="true" viewBox="0 0 82 38" preserveAspectRatio="none">
                <path d="M62 3C37-1 2 12 3 24s64 10 75-7C86 4 59 2 39 8" pathLength="1"/>
              </svg>
            </Link>
          ))}
        </div>

        <Link
          to={home + '#observatory'}
          state={{ glide: true }} onClick={() => setOpen(false)}
          className="site-followers"
          title={stats.live ? 'B站实时粉丝数' : '快照粉丝数'}
        >
          <FaHeart aria-hidden="true" /> {formatNum(stats.latest.followers)} 粉丝
        </Link>
      </nav>
    </header>
  );
}
