import { useEffect, useRef, type PointerEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const scrollRange = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

function PawPrint() {
  return (
    <svg aria-hidden="true" viewBox="0 0 56 56">
      <g transform="rotate(-14 28 28)" fill="#46405c" stroke="#46405c" strokeWidth="1.7">
        <ellipse cx="8" cy="24" rx="5" ry="7" transform="rotate(-25 8 24)" />
        <ellipse cx="20" cy="13" rx="5.4" ry="7.6" />
        <ellipse cx="36" cy="13" rx="5.4" ry="7.6" />
        <ellipse cx="48" cy="24" rx="5" ry="7" transform="rotate(25 48 24)" />
        <path d="M11 42c0-6 5-8 8-13q9-13 18 0c3 5 8 7 8 13 0 12-12 6-17 6s-17 6-17-6Z" />
        <path d="M28 44 22 38c-4-6 3-9 6-4 3-5 10-2 6 4Z" stroke="none" fill="#f9b5ce" />
      </g>
    </svg>
  );
}

export default function WaterfallBackdrop() {
  const rail = useRef<HTMLDivElement>(null);
  const drag = useRef({ id: -1, y: 0, start: 0, moved: false });
  const navigate = useNavigate();
  const { search } = useLocation();

  useEffect(() => {
    const el = rail.current!;
    let frame = 0;
    let settle = 0;
    let lastY = window.scrollY;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const draw = () => {
      frame = 0;
      const position = Math.min(1, Math.max(0, window.scrollY / scrollRange()));
      el.style.setProperty('--position', String(position));
      el.toggleAttribute('data-top', window.scrollY < window.innerHeight * .22);
      if (!reduced.matches && lastY !== window.scrollY) {
        el.style.setProperty('--sway', Math.sin(window.scrollY / 80) * 9 + 'deg');
        window.clearTimeout(settle);
        settle = window.setTimeout(() => el.style.removeProperty('--sway'), 110);
      }
      lastY = window.scrollY;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const observe = new ResizeObserver(schedule);
    observe.observe(document.body);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
      observe.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  const startDrag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, y: e.clientY, start: window.scrollY, moved: false };
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const gesture = drag.current;
    if (gesture.id !== e.pointerId) return;
    const delta = e.clientY - gesture.y;
    if (!gesture.moved && Math.abs(delta) < 5) return;
    gesture.moved = true;
    e.currentTarget.dataset.dragging = 'true';
    window.scrollTo({ top: gesture.start + delta * scrollRange() / Math.max(1, rail.current!.clientHeight), behavior: 'instant' });
  };

  return (
    <div className="waterfall-progress" ref={rail}>
      <button
        type="button" className="scroll-paw" aria-label="返回首页"
        onPointerDown={startDrag} onPointerMove={move}
        onLostPointerCapture={e => {
          if (drag.current.id !== e.pointerId) return;
          drag.current.id = -1;
          delete e.currentTarget.dataset.dragging;
        }}
        onClick={e => {
          if (e.detail && drag.current.moved) return;
          navigate({ search, hash: '#hero' }, { state: { glide: true } });
        }}
      >
        <PawPrint />
        <span aria-hidden="true" />
      </button>
    </div>
  );
}
