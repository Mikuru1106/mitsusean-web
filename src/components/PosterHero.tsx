import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaBookmark, FaHeart } from 'react-icons/fa';
import { FiChevronsDown, FiMessageCircle, FiMoreVertical, FiSend } from 'react-icons/fi';
import { profile } from '../data/content';
import { asset } from '../lib/asset';
import SocialLinks from './SocialLinks';
import PosterPlayer from './PosterPlayer';
import '../poster-hero.css';

// 选片 26「捧住下巴」，主相框和背景共用同一张透明截帧。
const portrait = asset(profile.banner || '/images/poster/BV1ZgTT6PEAi-frame217.webp');
const wavingAn = asset('/images/heroine-wave.png');

const miniPrints = {
  art: {
    photo: '/images/poster/BV1c1QvBcEp5-frame388.png',
    alt: '穿着白毛衣的小安用手托着脸颊',
    caption: '偷偷看一眼…',
    tags: '#日常碎片  #发呆',
  },
  room: {
    photo: '/images/poster/BV1RCJF6rEbE-frame850.png',
    alt: '戴着小狗耳朵的小安凑近镜头',
    caption: '小狗上线啦！',
    tags: '#小狗耳朵  #贴贴',
  },
};

function HeartSticker({ position }: { position: string }) {
  return (
    <div className={`poster-sticker poster-sticker--${position}`} aria-hidden="true">
      <svg viewBox="0 0 116 98">
        <path fill="#e39b27" d="M2 16Q2 4 15 4H101Q114 4 114 16V68Q114 80 101 80H71L61 95Q58 99 55 95L45 80H15Q2 80 2 68Z" />
        <path fill="#ffc627" d="M2 14Q2 2 15 2H101Q114 2 114 14V65Q114 77 101 77H70L60 92Q58 95 56 92L46 77H15Q2 77 2 65Z" />
        <path fill="white" d="M58 60C52 54 35 45 35 32C35 18 52 14 58 26C65 14 81 18 81 32C81 44 64 55 58 60Z"/>
      </svg>
    </div>
  );
}

function MiniPrint({ variant }: { variant: keyof typeof miniPrints }) {
  const { photo, alt, caption, tags } = miniPrints[variant];
  return (
    <div className={`poster-print poster-print--${variant}`}>
      <figure className="poster-paper">
        <span className="poster-print-head" aria-hidden="true">
          <img src={asset('/images/chill/_bili-avatar.jpg')} alt="" />
          <FiMoreVertical />
        </span>
        <span className="poster-photo">
          <img src={asset(photo)} alt={alt} draggable={false} />
        </span>
        <span className="poster-reactions" aria-hidden="true">
          <FaHeart /><FiMessageCircle /><FiSend /><FaBookmark />
        </span>
        <figcaption>
          <span className="poster-caption">{caption}</span>
          <span className="poster-hashtags">{tags}</span>
        </figcaption>
      </figure>
    </div>
  );
}

function PortraitFrame() {
  const [notice, setNotice] = useState('');
  const [hearts, setHearts] = useState(0);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  const share = async () => {
    try {
      const url = new URL('#hero', window.location.href);
      url.searchParams.delete('portrait');
      await navigator.clipboard.writeText(url.href);
      setNotice('已复制应援站链接');
    } catch {
      setNotice('请复制浏览器地址栏中的链接');
    }
  };

  return (
    <div className="poster-frame">
      <a className="poster-account" href={profile.social.bilibili.url} target="_blank" rel="noreferrer"
        aria-label={`前往 ${profile.name} 的B站主页`}>
        <img src={profile.avatar} referrerPolicy="no-referrer" alt=""
          onError={e => { e.currentTarget.src = wavingAn; }} />
        <FiMoreVertical aria-hidden="true" />
      </a>
      <div className="poster-window" aria-hidden="true">
        <span className="poster-echo">MUSIC<br/>MUSIC</span>
        <span className="poster-echo">FAN<br/>ART</span>
        <i className="poster-glint" />
        <i className="poster-glint" />
      </div>
      <img className="poster-portrait" src={portrait} alt={profile.banner ? profile.name : `${profile.name} · 捧住下巴`} draggable={false} />
      <div className="poster-tools">
        <button type="button" aria-label="给小安送爱心" title="给小安送爱心" onClick={() => {
          setHearts(h => h + 1);
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) setNotice('收到你的爱心啦！');
        }}>
          <FaHeart />
          {hearts > 0 && <span key={hearts} className="poster-kisses" aria-hidden="true">
            <FaHeart/><FaHeart/><FaHeart/>
          </span>}
        </button>
        <button type="button" aria-label="小安的留言" title="小安的留言" onClick={() => setNotice('谢谢泥喜欢小安！♡')}>
          <FiMessageCircle />
        </button>
        <button type="button" aria-label="复制应援站链接" title="复制应援站链接" onClick={share}><FiSend /></button>
        <span className="poster-notice" role="status">{notice}</span>
      </div>
    </div>
  );
}

function Scrapbook() {
  return (
    <div className="poster-stack" data-art={profile.banner ? 'custom' : 'cover'}>
      <div className="poster-backprint" aria-hidden="true">
        <img className="poster-portrait" src={portrait} alt="" draggable={false} />
      </div>
      <HeartSticker position="back" />
      <HeartSticker position="under" />
      <div className="poster-peek" aria-hidden="true">
        <img src={wavingAn} alt="" draggable={false} />
      </div>
      <PortraitFrame />
      <div className="poster-pop" aria-hidden="true">
        <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round">
          <path d="M13 41Q42 44 39 12M60 12Q56 43 88 39M88 59Q58 55 61 88M41 88Q45 57 12 61"/>
        </svg>
      </div>
      <MiniPrint variant="art" />
      <MiniPrint variant="room" />
      <HeartSticker position="left" />
      <HeartSticker position="front" />
    </div>
  );
}

function PosterTitle() {
  return (
    <div className="poster-intro">
      <h1 className="poster-heading">
        <span className="poster-sign">
          {profile.name}
          <svg viewBox="0 0 180 18" fill="none" aria-hidden="true">
            <path d="M3 14C39 5 124 1 176 6L87 14" pathLength="1"/>
          </svg>
        </span>
        <span className="sr-only">{profile.nameJP}</span>
        <span className="poster-name" aria-hidden="true">
          <span>{profile.nameJP.slice(0, 5)}</span>
          <span>{profile.nameJP.slice(5)}</span>
        </span>
        <img className="poster-wave" src={wavingAn} alt="" draggable={false} />
      </h1>
      <p className="poster-bio">{profile.bio}</p>
      <SocialLinks />
    </div>
  );
}

export default function PosterHero() {
  const hero = useRef<HTMLElement>(null);
  const { search } = useLocation();

  useEffect(() => {
    const el = hero.current!;
    const pointer = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    const move = (e: PointerEvent) => {
      if (!pointer.matches) return;
      const bounds = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(e.clientX - bounds.left) / bounds.width - 0.5}`);
      el.style.setProperty('--my', `${(e.clientY - bounds.top) / bounds.height - 0.5}`);
    };
    const reset = () => {
      el.style.removeProperty('--mx');
      el.style.removeProperty('--my');
    };
    const observer = new IntersectionObserver(([entry]) => {
      el.classList.toggle('is-offscreen', !entry.isIntersecting);
    });
    observer.observe(el);
    pointer.addEventListener('change', reset);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', reset);
    return () => {
      observer.disconnect();
      pointer.removeEventListener('change', reset);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', reset);
    };
  }, []);

  return (
    <section id="hero" className="poster-hero" ref={hero} aria-label={`${profile.name}应援站`}>
      <div className="poster-sky" aria-hidden="true" />
      <div className="poster-layout">
        <div className="poster-sparks" aria-hidden="true">
          <i /><i /><i /><i /><i /><i />
        </div>
        <PosterTitle />
        <Scrapbook />
        <PosterPlayer />
      </div>
      <Link className="poster-scroll" to={{ search, hash: '#about' }} state={{ glide: true }} aria-label="下滑进入小屋">
        SCROLL<FiChevronsDown />
      </Link>
    </section>
  );
}
