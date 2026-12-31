import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiArrowUpRight, FiX } from 'react-icons/fi';
import { SiBilibili, SiOsu } from 'react-icons/si';
import MemoryLetter from '../components/MemoryLetter';
import { VideoLetter } from '../components/VideoLetter';
import { asset } from '../lib/asset';
import { Playfield, ProfileScore, StartTransition } from './AboutArt';
import EndCredits from './EndCredits';
import TitleStage from './TitleStage';
import { useStoryMotion } from './useStoryMotion';
import '../about.css';

const portrait = asset('/images/about-bilibili-107542.jpg');
// The temporary PV is only available on the local dev server.
const previewVideo = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ? asset('/outputs/mitsusean-pv/preview15/MITSUSEAN-15s.mp4')
  : undefined;
const records = [
  {
    year: 2022, art: 'neri.jpg', event: 'MALODY 4K NERI CUP #1', result: 'Champion',
    note: '2022年01月25日获得自己第一个冠军，也是唯一一个个人赛冠军。',
  },
  {
    year: 2023, art: 'gbc.png', event: 'GBC 2023 AUTUMN', result: 'Champion',
    note: '2023年12月16日获得GBC秋季赛冠军。', video: 'BV1gu4y1M7Ti',
  },
  {
    year: 2024, art: '4dm.jpg', event: '4 DIGIT OSU!MANIA WORLD CUP 2024', result: '7th–8th',
    note: '作为中国队成员出征4DM，倒在了半决赛败者组，最意难平。人生仅有的机会没把握住，没拿到世界冠军的遗憾。', video: 'BV1au4m1P7gU',
  },
  {
    year: 2024, art: 'rdc.png', event: 'ROASTED DUCK CUP 2024', result: 'Champion',
    note: '2024年8月27日获得RDC冠军。', video: 'BV19YsEe8ELb',
  },
  {
    year: 2026, art: 'mcnc.png', event: 'OSU!MANIA CHINESE NATIONAL CUP 4K 2026', result: '16th–24th',
    note: '在实力老年阶段第一次参加了中国国家杯，后悔前几年没参加，排名中规中矩。', video: 'BV1bhuc6VEUL',
  },
];

function Chapter({ n, title }: { n: string; title: string }) {
  return <div className="zc-chapter" aria-hidden="true">
    <span>{n}</span><i />{title}
  </div>;
}

function Profile() {
  return <section className="zc-profile" id="profile" tabIndex={-1} aria-labelledby="zc-profile-title">
    <div className="zc-ghost" aria-hidden="true">PROFILE</div>
    <div className="zc-profile-inner">
      <div className="zc-round">
        <div><img src={portrait} alt="知辰的 B 站头像" /></div>
      </div>
      <div className="zc-bio">
        <Chapter n="01" title="PROFILE" />
        <h2 id="zc-profile-title"><span>大家好，这里是</span>知辰</h2>
        <p>没有什么可以介绍的，是一名音游玩家。</p>
        <figure className="zc-quote">
          <blockquote><span>有点累了，</span><span>但还是不想放弃音游。</span></blockquote>
          <figcaption>
            <ProfileScore />
            <span><span className="zc-dash" aria-hidden="true">——</span>知辰</span>
          </figcaption>
        </figure>
        <div className="zc-social">
          <a href="https://osu.ppy.sh/users/8883576" target="_blank" rel="noreferrer">
            <SiOsu />osu! 主页<FiArrowUpRight />
          </a>
          <a href="https://space.bilibili.com/107542" target="_blank" rel="noreferrer">
            <SiBilibili />B 站主页<FiArrowUpRight />
          </a>
        </div>
      </div>
    </div>
  </section>;
}

function Achievements({ open }: { open: () => void }) {
  return <section className="zc-achievements" id="favorites" aria-labelledby="zc-ach-title">
    <div className="zc-ach-content">
      <div className="zc-ach-heading">
        <Chapter n="02" title="RHYTHM GAME" />
        <h2 id="zc-ach-title">我的音游成就</h2>
        <p aria-hidden="true">ACHIEVEMENTS</p>
      </div>
      {records.map(({year, art, event, result, note, video}, index) => {
        const body = <>
          <div className="zc-record-top">
            <span>0{index + 1}</span><i /><time>{year}</time>
          </div>
          <div className="zc-banner">
            <img src={asset('/images/achievement-' + art)} alt="" loading="lazy" width="640" height="360" />
          </div>
          <div className="zc-result">
            <span className="zc-event">{event}</span>
            <strong>{result}</strong>
            <span className="zc-note">{note}</span>
            <span className="zc-action">
              {video ? <>观看比赛录像<FiArrowUpRight /></> : <>查看获奖证书<FiArrowRight /></>}
            </span>
          </div>
        </>;
        return <article className="zc-record" key={art} aria-label={event}>
          {video
            ? <a href={'https://www.bilibili.com/video/' + video} target="_blank" rel="noopener noreferrer">{body}</a>
            : <button className="zc-certificate" type="button" aria-haspopup="dialog" onClick={open}>{body}</button>}
        </article>;
      })}
    </div>
  </section>;
}

function Certificate({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [second, setSecond] = useState(false);
  const label = 'Malody 4K Neri Cup #1 获奖证书';
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog className="zc-viewer" ref={ref} aria-label={label} data-lenis-prevent=""
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <button type="button" className="zc-close" onClick={close} aria-label="关闭"><FiX /></button>
    <img key={String(second)} alt={label + (second ? ' 第 2 页' : ' 第 1 页')}
      src={asset('/images/achievement-' + (second ? 2 : 1) + '.jpg')} />
    <button className="zc-flip" type="button" onClick={() => setSecond(v => !v)}>
      {second ? <><FiArrowLeft />上一页</> : <>下一页<FiArrowRight /></>}
      <span aria-live="polite">{second ? '02' : '01'} / 02</span>
    </button>
  </dialog>;
}

export default function About() {
  const { state } = useLocation();
  const navigation = useNavigationType();
  // 只在从首页点进来时放映，刷新、前进或直达都保留原来的启动页。
  const fromHome = navigation === 'PUSH' && !!state?.letterOrigin;
  const [credits, setCredits] = useState(fromHome);
  return credits ? <EndCredits onFinish={() => setCredits(false)} /> : <AboutStory afterCredits={fromHome} />;
}

function AboutStory({ afterCredits }: { afterCredits: boolean }) {
  const [showCertificate, setShowCertificate] = useState(false);
  const [videoTrigger, setVideoTrigger] = useState<HTMLButtonElement | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const stage = useStoryMotion(root, showCertificate || !!videoTrigger);

  useLayoutEffect(() => {
    const title = document.title;
    document.title = '知辰 · ZHICHEN';
    window.scrollTo({ top: 0, behavior: 'instant' });
    return () => { document.title = title; };
  }, []);

  return <div className="zc-story" data-after-credits={afterCredits || undefined} ref={root}>
    <link rel="preload" as="image" href={portrait} />
    <Playfield />
    {stage !== 'story' && <>
      <TitleStage hidden={stage === 'reveal'} />
      <StartTransition />
    </>}
    {stage !== 'title' && <>
      <Profile />
      <Achievements open={() => setShowCertificate(true)} />
      <section className="zc-letter" aria-labelledby="letter-title">
        <Chapter n="03" title="LETTER" />
        <MemoryLetter onPlay={previewVideo ? setVideoTrigger : undefined} />
        <Link className="zc-home" to="/#hero"><FiArrowLeft />返回首页</Link>
      </section>
      {showCertificate && <Certificate close={() => setShowCertificate(false)} />}
      {previewVideo && videoTrigger && <VideoLetter src={previewVideo} trigger={videoTrigger} close={() => setVideoTrigger(null)} />}
    </>}
  </div>;
}
