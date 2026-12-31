import { FaEnvelope } from 'react-icons/fa';
import { FiArrowUp } from 'react-icons/fi';
import { SiBilibili, SiTiktok } from 'react-icons/si';
import { Link, useLocation } from 'react-router-dom';
import { profile } from '../data/content';
import { useBiliStats } from '../hooks/useBiliStats';

const socialIcons = [
  { href: profile.social.bilibili.url, icon: <SiBilibili />, label: 'B站' },
  { href: '#', icon: <FaEnvelope />, label: 'Email' },
];

export default function Footer() {
  const { pathname, search } = useLocation();
  if (pathname !== '/') return <AboutFooter />;

  return (
    <footer className="letter-footer">
      <div>
        <p>Until next time. <span aria-hidden="true">♡</span>
          <small>下次见面之前，也要天天开心哦。</small>
        </p>
        <nav aria-label="页尾导航">
          <a href={profile.social.douyin.url} target="_blank" rel="noreferrer"><SiTiktok />抖音</a>
          <Link to={{ search, hash: '#hero' }} state={{ glide: true }}>返回顶部<FiArrowUp /></Link>
        </nav>
      </div>
    </footer>
  );
}

function AboutFooter() {
  const stats = useBiliStats();
  const updated = stats.live
    ? `${stats.updated.slice(5, 16).replace('T', ' ')} 实时`
    : stats.updated.slice(0, 10);

  return (
    <footer className="footer-shell">
      <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 md:flex-row max-w-7xl">
        <p className="text-center text-sm font-light md:text-left text-[#5f4b52]">
          @水聖安
        </p>

        <div className="flex justify-center gap-4 md:justify-start">
          {socialIcons.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex items-center gap-2 text-lg text-[#2B2B2B] hover:text-[#FF8FAB] transition-colors duration-300"
            >
              {link.icon}
              <span className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-2 py-0.5 text-xs opacity-0 transition-opacity group-hover:opacity-100 border border-[#F2E6C9] bg-white/95 text-[#2B2B2B]">
                {link.label}
              </span>
            </a>
          ))}
        </div>

        <p className="text-center text-sm font-light md:text-right text-[#5f4b52]">
          做得很粗糙，后续会优化页面
          <span className="block text-[10px] tracking-[0.2em] text-[#b76e79]/70 mt-0.5">
            {stats.live ? '数据每小时同步' : `快照更新于 ${updated}`}
          </span>
        </p>
      </div>
    </footer>
  );
}
