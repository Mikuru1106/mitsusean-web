import { useEffect, useState } from 'react';
import { FiClock, FiCloud, FiHeadphones } from 'react-icons/fi';
import roundTable from '../assets/room-roundtable.webp';
import studyDusk from '../assets/study-dusk.jpg';
import studyNight from '../assets/study-night.jpg';
import { asset } from '../lib/asset';
import RoomEntrance from './RoomEntrance';
import SectionHeading from './SectionHeading';
import '../room-features.css';

export function GameRoom() {
  return (
    <section className="game-room" id="about" aria-labelledby="room-title">
      <SectionHeading id="room-title" title="小安的" accent="游戏小屋" subtitle="Game Room" />
      <article className="room-feature quest">
        <div className="quest-scene">
          <img src={roundTable} width="1672" height="941" loading="lazy" alt="圆桌厅堂里的犬耳少女与金色赐福" />
        </div>
        <div className="quest-copy">
          <p className="quest-label" lang="en">MITSUSEAN&apos;S ROOM</p>
          <h3>犬耳褪色者</h3>
          <p className="quest-subtitle">艾尔登法环 · 同人小游戏</p>
          <p className="quest-chapter">第一章 · 史东薇尔城</p>
          <RoomEntrance room="quest" />
          <p className="quest-hint">点击进入游戏 · 进度保存在本机</p>
        </div>
      </article>
    </section>
  );
}

// 相邻时刻使用同一张图时保持原样，只有晨昏过渡时才叠加第二张。
const studyDay = asset('/ameto/study-cover.jpg');
const studyLight = [
  [0, studyNight], [5, studyNight],
  [6, studyDay], [15, studyDay],
  [17, studyDusk], [18, studyDusk],
  [19.5, studyNight], [24, studyNight],
] as const;

function localHour() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
}

function StudyCover() {
  const [hour, setHour] = useState(localHour);
  useEffect(() => {
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      if (document.hidden) return;
      setHour(localHour());
      timer = window.setTimeout(sync, 60_000 - Date.now() % 60_000);
    }
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', sync);
    };
  }, []);

  const index = studyLight.findIndex(([time]) => time > hour);
  const [start, base] = studyLight[index - 1];
  const [end, next] = studyLight[index];
  const opacity = (hour - start) / (end - start);

  return (
    <div className="study-scene">
      <img key={base} src={base} width="1440" height="810" loading="lazy" alt="古关忧坐在书架旁，手里拿着羽毛笔" />
      {base !== next && (
        <img key={next} src={next} width="1440" height="810" loading="lazy" alt="" style={{ opacity }} />
      )}
    </div>
  );
}

export function StudyRoom() {
  return (
    <section className="study-room" id="study" aria-labelledby="study-title">
      <SectionHeading id="study-title" title="伴学" accent="时光" subtitle="Study Room" />
      <article className="room-feature study-invite">
        <StudyCover />
        <div className="study-copy">
          <h3 lang="en">Study with <i>Me</i></h3>
          <p>选一首喜欢的歌，一起专注25分钟</p>
          <ul>
            <li><FiClock aria-hidden="true" />番茄钟</li>
            <li><FiCloud aria-hidden="true" />昼夜天气</li>
            <li><FiHeadphones aria-hidden="true" />音乐</li>
          </ul>
          <RoomEntrance room="study" />
        </div>
      </article>
    </section>
  );
}
