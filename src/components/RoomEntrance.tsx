import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { FiArrowRight } from 'react-icons/fi';
import { asset } from '../lib/asset';
import '../room-entrance.css';

// 与各自独立页面的加载画面、书本标志对应。
function RoomMark({ game }: { game: boolean }) {
  return game ? (
    <svg width="72" height="80" viewBox="0 0 72 80" fill="none" stroke="#e7ad5d" strokeWidth="2">
      <circle cx="36" cy="40" r="24" stroke="#876140" strokeWidth="1" />
      <path d="M36 2v76M15 29l21 21 21-21M24 25l12-12 12 12-12 12zM27 68h18" />
      <path fill="#ffe196" stroke="none" d="M36 38l5 11-5 9-5-9z" />
    </svg>
  ) : (
    <svg width="70" height="70" viewBox="0 0 44 44" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round">
      <path d="M4 14q10-2 18 5 8-7 18-5v21q-10-2-18 5-8-7-18-5zM22 19v21M9 19q6 0 9 3m8 0q3-3 9-3" />
      <path d="m22 2 1.9 5.1L29 9l-5.1 1.9L22 16l-1.9-5.1L15 9l5.1-1.9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function RoomEntrance({ room }: { room: 'quest' | 'study' }) {
  const curtain = useRef<HTMLDialogElement>(null);
  const missedButton = useRef(false);
  const game = room === 'quest';
  const href = asset(game ? '/limgrave/index.html' : '/ameto/index.html');
  const label = game ? '进入游戏' : '进入自习室';

  useEffect(() => {
    const reset = (event: PageTransitionEvent) => {
      if (event.persisted) curtain.current?.close();
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  // 触屏浏览器会把按钮附近的轻触吸附到链接，click 的坐标此时已经改变。
  function checkTouch(event: PointerEvent<HTMLAnchorElement>) {
    missedButton.current = event.pointerType === 'touch' &&
      !event.currentTarget.contains(document.elementFromPoint(event.clientX, event.clientY));
  }

  function enter(event: MouseEvent<HTMLAnchorElement>) {
    if (event.detail > 0 && missedButton.current) {
      event.preventDefault();
      return;
    }
    const dialog = curtain.current;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.altKey || event.shiftKey || !dialog?.showModal ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (dialog.open) return;
    dialog.showModal();

    // 只等最外层动画。Esc 取消时动画会终止，保留普通链接的修饰键和新标签页行为。
    const animation = dialog.getAnimations?.()[0];
    if (!animation) return window.location.assign(href);
    animation.onfinish = () => {
      if (dialog.open) window.location.assign(href);
    };
  }

  return (
    <>
      <a className={`${room}-action`} href={href} aria-label={game ? 'START GAME · 进入游戏' : undefined}
        onPointerDown={checkTouch} onClick={enter}>
        {game ? <span lang="en">START GAME</span> : <>{label} <FiArrowRight aria-hidden="true" /></>}
      </a>
      <dialog className={`room-curtain curtain-${room}`} ref={curtain} aria-label={`正在${label}`}>
        <div className="room-wipe" aria-hidden="true"><i /><i /></div>
        <div className="room-mark" aria-hidden="true">
          <RoomMark game={game} />
          <span>{game ? '犬耳褪色者' : 'Study with Me'}</span>
        </div>
      </dialog>
    </>
  );
}
