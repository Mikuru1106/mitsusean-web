import { PaperEnvelope } from './VideoLetter';
import portrait from '../assets/zhichen-sketch.webp';
import handwriting from '../assets/letter-handwriting.jpg';
import '../memory-letter.css';

const strokes = [
  'M14 5Q12 13 3 23', 'M11 16Q22 14 28 11', 'M1 33Q18 28 33 26',
  'M20 15Q22 47 2 59', 'M19 35Q25 37 31 47', 'M35 22L39 48',
  'M36 23Q48 18 58 18L54 41', 'M39 44L56 41',
  'M73 12L116 4', 'M74 11Q75 46 59 57', 'M82 22L109 16',
  'M72 35L120 25', 'M82 33L81 56L98 45', 'M112 31L102 39', 'M92 31Q113 57 130 50',
];

function Autograph() {
  return (
    <svg className="letter-autograph" viewBox="0 0 153 82" fill="none" role="img" aria-label="知辰">
      <g stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"
         transform="translate(15 5) skewX(-10)">
        {strokes.map(d => <path key={d} d={d} />)}
      </g>
      <path d="M8 77Q64 55 143 60C129 60 100 64 78 71" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

type PlayVideo = (trigger: HTMLButtonElement) => void;
type LetterProps = { onPlay?: PlayVideo; envelope?: boolean };

function VideoPostscript({ onPlay }: { onPlay: PlayVideo }) {
  return (
    <button className="letter-postscript" type="button" aria-haspopup="dialog"
      onClick={event => onPlay(event.currentTarget)}>
      <span>想和你聊聊这个网站</span>
      <span className="postscript-action">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 2Q4 1 5.6 2L18 9Q19.5 10 18 11L5.5 18Q4 19 4 17.5Z" fill="currentColor" />
        </svg>
        点击播放视频
      </span>
    </button>
  );
}

function Keepsake({ onPlay, envelope }: LetterProps) {
  return (
    <div className="letter-souvenir">
      <div className="letter-portrait">
        <img className="letter-sketch" loading="lazy" src={portrait} alt="知辰的狐狸面具头像铅笔画" />
        <Autograph />
      </div>
      <Postmark />
      {onPlay && !envelope && <VideoPostscript onPlay={onPlay} />}
      {onPlay && envelope && (
        <button className="letter-video-link" type="button" onClick={event => onPlay(event.currentTarget)}
          aria-label="打开视频信" aria-haspopup="dialog">
          <PaperEnvelope />
          <span className="letter-tap" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function Postmark() {
  const date = new Date().toLocaleDateString('sv-SE').replaceAll('-', '.');
  return (
    <svg className="letter-postmark" viewBox="0 0 242 146" role="img" aria-label={'水聖安邮戳 ' + date}>
      <defs>
        <path id="mail-arc" d="M118 75a51 51 0 0 1 102 0"/>
        <path id="mail-wave" d="M4 51c31 19 66-15 96-1" />
      </defs>
      <g fill="none" stroke="currentColor">
        <g strokeWidth="2.6" strokeLinecap="round">
          <use href="#mail-wave"/><use href="#mail-wave" y="13"/>
          <use href="#mail-wave" y="26"/><use href="#mail-wave" y="39"/>
          <circle cx="169" cy="73" r="69" />
          <path d="M111 63h116m-116 25h116"/>
        </g>
        <circle cx="169" cy="73" r="63" strokeWidth="1.4" strokeDasharray="2 2"/>
      </g>
      <g fill="currentColor" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="bold">
        <text fontSize="13" letterSpacing="2.6">
          <textPath href="#mail-arc" startOffset="50%">MITSUSEAN</textPath>
        </text>
        <text x="169" y="82" fontSize="18" fontFamily="Consolas, monospace">{date}</text>
        <path d="M169 34c0 10 4 13 13 13-9 0-13 3-13 12 0-9-4-12-13-12 9 0 13-3 13-13Z"/>
        <circle cx="139" cy="49" r="2.5"/><circle cx="199" cy="49" r="2.5"/>
        <g transform="translate(153 94) scale(.56) rotate(-12 28 28)">
          <ellipse cx="8" cy="24" rx="6" ry="8" transform="rotate(-25 8 24)" />
          <ellipse cx="20" cy="13" rx="6" ry="9" /><ellipse cx="36" cy="13" rx="6" ry="9" />
          <ellipse cx="48" cy="24" rx="6" ry="8" transform="rotate(25 48 24)" />
          <path d="M11 42c0-6 5-8 8-13q9-13 18 0c3 5 8 7 8 13 0 12-12 6-17 6s-17 6-17-6Z" />
        </g>
      </g>
    </svg>
  );
}

export default function MemoryLetter(props: LetterProps) {
  return (
    <div className="letter-desk">
      <article id="letter" className="letter-sheet" aria-labelledby="letter-title">
        <div className="letter-copy">
          <h2 id="letter-title">致偶然来到这里的你</h2>
          <div className="letter-handwriting">
            <img src={handwriting} loading="lazy" decoding="async"
              alt="谢谢你愿意花一点时间，看看这个关于小安的小小世界。或许是因为一首歌，一段视频，或是某个偶然的瞬间，我们在这里相遇了。希望下一次再见面的时候，你也在做着自己喜欢的事情。那么，下次再见。" />
          </div>
          <div className="letter-signature"><span aria-hidden="true">♡</span> FOR MITSUSEAN</div>
        </div>
        <Keepsake {...props} />
        <svg className="letter-flight" aria-hidden="true" fill="none" viewBox="0 0 220 100" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.3">
          <path strokeDasharray="5 7" d="M3 36c34 61 123 50 109 15-10-26-64 13-27 33 28 15 63-10 78-35" />
          <g transform="translate(163 49)">
            <path fill="#eceaff" d="m-20 -15 71-27-33 57-12-18-12 7 2-13z"/>
            <path fill="#c9c2f9" d="m-4 -9 55-33-45 39-12 7Z"/>
          </g>
        </svg>
      </article>
    </div>
  );
}
