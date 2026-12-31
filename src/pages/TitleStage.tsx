import { useEffect, useRef } from 'react';
import { drawTitleField } from './titleField';
import '../about-start.css';

function Wordmark() {
  return <h1 id="zc-name">
    <span className="sr-only">ZHICHEN</span>
    <svg viewBox="0 0 854 174" aria-hidden="true" fill="currentColor">
      <defs>
        <linearGradient id="zc-ivory" x1="0" x2="0" y2="1">
          <stop stopColor="#fffef7" /><stop offset="1" stopColor="#ffdfce" />
        </linearGradient>
        <linearGradient id="zc-hot" x1="0" x2="0" y2="1">
          <stop stopColor="#ffad95" /><stop offset="1" stopColor="#ff5261" />
        </linearGradient>
        <g id="zc-mark">
          <path d="M12 0H116V26L49 96H116L107 126H0V99L67 29H0Z"/>
          <path d="M129 0H164V47H205V0H240V126H205V77H164V126H129Z"/>
          <path d="M254 0H289V126H254Z"/>
          <path d="M322 0H412V30H338V96H412V126H303V19Z"/>
          <path d="M425 0H460V47H501V0H536V126H501V77H460V126H425Z"/>
          <path d="M550 0H651V29H584V48H644V76H584V97H651V126H550Z"/>
          <path d="M664 0H698L750 72V0H784V114L772 126H748L698 56V126H664Z"/>
        </g>
      </defs>
      <g transform="translate(49 23) skewX(-12)">
        <use href="#zc-mark" y="6" fill="#b7474d" opacity=".74" />
        <use href="#zc-mark" fill="url(#zc-ivory)" />
        <path d="M254 0L289-12V126L254 138Z" fill="url(#zc-hot)" />
        <path d="M0 137H237L102 141H0ZM306-11H784V-15H424Z" fill="#ff9185" />
      </g>
    </svg>
  </h1>;
}

export default function TitleStage({ hidden }: { hidden: boolean }) {
  const field = useRef<HTMLCanvasElement>(null);
  useEffect(() => drawTitleField(field.current!), []);

  return <section className="zc-prologue" hidden={hidden} aria-labelledby="zc-name">
    <div className="zc-stage" aria-hidden="true">
      <div className="zc-dial" />
      <canvas ref={field} />
      <div className="zc-strike"><i /><i /><i /><i /></div>
    </div>
    <div className="zc-title">
      <div className="zc-emblem" aria-hidden="true"><i /><i /><i /><i /></div>
      <Wordmark />
      <p>RHYTHM GAME PLAYER</p>
    </div>
    <button className="zc-start" type="button" aria-label="点击屏幕或按任意键进入知辰的个人介绍">
      <span className="zc-prompt">
        <span className="zc-keyboard">CLICK OR PRESS ANY KEY</span>
        <span className="zc-touch">TAP TO START</span>
      </span>
    </button>
  </section>;
}
