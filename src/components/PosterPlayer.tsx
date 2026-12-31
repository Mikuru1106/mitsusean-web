import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { FaPause, FaPlay } from 'react-icons/fa';
import { FiHeart, FiMinimize2, FiRotateCcw, FiRotateCw, FiVolume2, FiVolumeX } from 'react-icons/fi';
import { tracks } from '../data/content';
import { activeLrcIndex, useLrc } from '../hooks/useLrc';

const idleBars = [16, 25, 14, 32, 42, 24, 49, 68, 44, 72, 50, 86, 60, 100, 68, 48, 73, 56, 38, 62, 45, 25, 39, 24, 15, 23, 12];

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

// 画签和弹窗的外框不参与缩放，途中收起或窗口变动时也能重新定位。
function alignWithBookmark(dialog: HTMLDialogElement) {
  const slot = dialog.parentElement!.getBoundingClientRect();
  const panel = dialog.getBoundingClientRect();
  const dx = slot.left - panel.left + (slot.width - panel.width) / 2;
  const dy = slot.top - panel.top + (slot.height - panel.height) / 2;
  dialog.style.setProperty('--bookmark-position',
    `translate(${dx}px, ${dy}px) rotate(var(--bookmark-tilt)) scale(${slot.width / panel.width})`);
}

function SkipIcon() {
  return (
    <svg viewBox="0 0 24 18" fill="currentColor" aria-hidden="true">
      <path d="M1 1L12 9 1 17Z" />
      <path d="M12 1L23 9 12 17Z" opacity=".6" />
    </svg>
  );
}

function TrackHeart({ bvid }: { bvid: string }) {
  const key = `mitsusean:liked:${bvid}`;
  const [liked, setLiked] = useState(() => {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  });
  return (
    <button className="poster-track-heart" type="button" aria-label="喜欢这首歌" aria-pressed={liked}
      onClick={() => {
        setLiked(!liked);
        try {
          if (liked) localStorage.removeItem(key);
          else localStorage.setItem(key, '1');
        } catch { /* 禁用本地存储时仍可点亮爱心。 */ }
      }}>
      <FiHeart />
    </button>
  );
}

function Lyric({ text, duration }: { text: string; duration: number }) {
  const line = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);

  useEffect(() => {
    const el = line.current!;
    const box = el.parentElement!;
    const observer = new ResizeObserver(() => setOverflow(el.scrollWidth - box.clientWidth));
    observer.observe(box);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <span className="yaron-lyric yaron-marquee-box">
      <span ref={line} className={`yaron-marquee-track${overflow > 0 ? ' is-scrolling' : ''}`}
        style={{ '--marquee-shift': `${overflow}px`, '--marquee-duration': `${Math.max(2.5, duration - 1)}s` } as CSSProperties}>
        {text}
      </span>
    </span>
  );
}

export default function PosterPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const zoom = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const meter = useRef<HTMLElement>(null);
  const analyser = useRef<AnalyserNode>(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const track = tracks[idx];
  const lines = useLrc(track);
  const active = activeLrcIndex(lines ?? [], time - 1);
  const line = lines?.[active];

  useLayoutEffect(() => {
    const modal = dialog.current!;
    if (!expanded) {
      if (modal.dataset.zoom) {
        modal.close();
        delete modal.dataset.zoom;
        zoom.current?.focus({ preventScroll: true });
      }
      return;
    }
    modal.showModal();
    alignWithBookmark(modal);
    // 先让浏览器按画签的位置完成样式计算，再过渡到居中状态。
    modal.getBoundingClientRect();
    modal.dataset.zoom = 'open';
  }, [expanded]);

  const collapse = async () => {
    const modal = dialog.current!;
    if (modal.dataset.zoom !== 'open') return;
    alignWithBookmark(modal);
    modal.dataset.zoom = 'closing';
    const card = modal.querySelector('.poster-player')!;
    // 过渡被打断、或系统开启减少动态效果时也能正常关闭。
    await Promise.allSettled(card.getAnimations().map(animation => animation.finished));
    if (modal.isConnected && modal.dataset.zoom === 'closing') setExpanded(false);
  };

  useEffect(() => {
    const node = analyser.current;
    const el = meter.current;
    if (!playing || !node || !el) return;
    const bars = Array.from(el.children) as HTMLElement[];
    const spectrum = new Uint8Array(node.frequencyBinCount);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const draw = () => {
      if (!reduced.matches) {
        node.getByteFrequencyData(spectrum);
        bars.forEach((bar, i) => {
          // 低频居中，向两端展开，缩放条形时不重新排版。
          const band = Math.abs(i - Math.floor(bars.length / 2));
          bar.style.transform = `scaleY(${.12 + .88 * spectrum[band] / 255})`;
        });
        frame = requestAnimationFrame(draw);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) draw();
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      bars.forEach(bar => bar.style.removeProperty('transform'));
    };
  }, [playing, expanded]);

  useEffect(() => {
    const player = audio.current!;
    player.volume = 0.1;
    const retry = new AbortController();
    const stopRetry = () => retry.abort();
    const onGesture = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && (event.repeat || event.metaKey || event.ctrlKey ||
          event.altKey || ['Escape', 'Tab', 'Shift', 'Alt', 'Control', 'Meta'].includes(event.key))) return;
      if (event.target instanceof Element &&
          event.target.closest('.poster-controls, .fan-slide, .fan-card, .ga-player, dialog[open] iframe')) {
        stopRetry();
        return;
      }
      if (player.paused) tryStart();
    };
    function tryStart() {
      if (retry.signal.aborted) return;
      void player.play().catch((err: unknown) => {
        if (retry.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'NotAllowedError') {
          // 浏览器要求用户操作时再试，播放成功或暂停后不再监听。
          const options = { capture: true, signal: retry.signal };
          document.addEventListener('click', onGesture, options);
          document.addEventListener('keydown', onGesture, options);
        } else {
          stopRetry();
          if (!(err instanceof DOMException && err.name === 'AbortError')) setError(true);
        }
      });
    }
    player.addEventListener('playing', stopRetry, { signal: retry.signal });
    player.addEventListener('pause', stopRetry, { signal: retry.signal });
    // 开发模式会立即清理第一次挂载，避免触发两次播放。
    queueMicrotask(tryStart);

    // 让小屋与首页共用一个播放焦点。
    const onPlay = (e: Event) => {
      if (e.target instanceof HTMLAudioElement && e.target.closest('#about')) player.pause();
    };
    document.addEventListener('play', onPlay, true);
    return () => {
      stopRetry();
      document.removeEventListener('play', onPlay, true);
      player.pause();
      if (analyser.current) void (analyser.current.context as AudioContext).close();
      analyser.current = null;
    };
  }, []);

  const play = async (index: number) => {
    const player = audio.current!;
    const src = tracks[index].audioSrc;
    if (!src) return;
    setError(false);
    if (player.getAttribute('src') !== src || player.error) {
      setTime(0);
      setDuration(0);
      setIdx(index);
      player.src = src;
    }
    if (analyser.current?.context.state === 'suspended') {
      void (analyser.current.context as AudioContext).resume().catch(() => {});
    }
    try {
      await player.play();
    } catch (e) {
      if (!(e instanceof DOMException && ['AbortError', 'NotAllowedError'].includes(e.name))) setError(true);
    }
  };
  const skip = (step: number) => void play((idx + step + tracks.length) % tracks.length);
  const seek = (seconds: number) => {
    const player = audio.current;
    if (!player || !duration) return;
    player.currentTime = Math.max(0, Math.min(duration, seconds));
    setTime(player.currentTime);
  };

  const player = (
    <div className={expanded ? 'poster-player' : 'poster-player poster-bookmark'}
      role="group" aria-label="音乐播放器" data-playing={playing}>
      <button type="button" className="poster-zoom" ref={zoom}
        aria-label={expanded ? '收起播放器' : '放大播放器'}
        title={expanded ? '收起播放器' : '放大播放器，调节静音或快进快退'}
        onClick={() => expanded ? void collapse() : setExpanded(true)}>
        {expanded && <FiMinimize2 />}
      </button>
      {expanded ? (
        <button className="poster-volume" type="button" aria-label={muted ? '取消静音' : '静音'}
          onClick={() => setMuted(!muted)}>
          {muted ? <FiVolumeX /> : <FiVolume2 />}
        </button>
      ) : <TrackHeart key={track.bvid} bvid={track.bvid} />}
      <div className="poster-track" title={track.title}>
        <strong>{track.title}</strong>
      </div>
      <div className="poster-artist" title={track.artist}>
        {error ? '音频加载失败，请重试' : playing && line
          ? <Lyric key={active} text={line.text} duration={(lines[active + 1]?.time ?? line.time + 6) - line.time} />
          : track.artist}
      </div>
      <div className="poster-controls">
        {expanded && <button type="button" aria-label="后退 10 秒" title="后退 10 秒" disabled={!duration}
          onClick={() => seek(time - 10)}><FiRotateCcw /></button>}
        <button type="button" className="poster-prev" aria-label="上一首" onClick={() => skip(-1)}><SkipIcon /></button>
        <button type="button" className="poster-play" aria-label={`${playing ? '暂停' : '播放'}《${track.title}》`}
          onClick={() => playing ? audio.current?.pause() : void play(idx)}>
          {playing ? <FaPause /> : <FaPlay />}
        </button>
        <button type="button" aria-label="下一首" onClick={() => skip(1)}><SkipIcon /></button>
        {expanded && <button type="button" aria-label="快进 10 秒" title="快进 10 秒" disabled={!duration}
          onClick={() => seek(time + 10)}><FiRotateCw /></button>}
      </div>
      <input type="range" min={0} max={duration || 1} step="0.1" value={time} disabled={!duration}
        aria-label="播放进度" aria-valuetext={`${clock(time)} / ${clock(duration)}`}
        style={{ '--played': `${duration ? time / duration * 100 : 0}%` } as CSSProperties}
        onChange={e => seek(e.target.valueAsNumber)} />
      <div className="poster-timeline" aria-hidden="true">
        <span>{clock(time)}</span>
        <i ref={meter} className="poster-eq">
          {idleBars.map((height, i) => (
            <i key={i} style={{ '--idle': height / 100, '--tone': `${100 * i / (idleBars.length - 1)}%` } as CSSProperties} />
          ))}
        </i>
        <span>{duration ? clock(duration) : '–:––'}</span>
      </div>
    </div>
  );

  return (
    <div className="poster-player-slot">
      {/* 放大时只切换操作面板，音频和播放位置保持不变。 */}
      <audio ref={audio} src={tracks[0].audioSrc} preload="metadata" muted={muted}
        onPlaying={event => {
          // 先确认原生音频已播放。挂起中的 Web Audio 不能接管输出，否则有进度却没声音。
          if (!analyser.current && window.AudioContext) {
            let ctx: AudioContext | undefined;
            try {
              ctx = new AudioContext();
              if (ctx.state === 'running') {
                const node = ctx.createAnalyser();
                node.fftSize = 128;
                ctx.createMediaElementSource(event.currentTarget).connect(node).connect(ctx.destination);
                analyser.current = node;
              } else {
                void ctx.close();
              }
            } catch { void ctx?.close(); }
          }
          setPlaying(true);
          document.querySelector<HTMLAudioElement>('#about audio')?.pause();
        }}
        onPause={() => setPlaying(false)}
        onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
        onEnded={() => skip(1)}
        onError={() => { setError(true); setPlaying(false); }}
      />
      {!expanded && player}
      <dialog className="poster-player-dialog" aria-label="放大的音乐播放器" ref={dialog}
        onCancel={e => { e.preventDefault(); void collapse(); }}
        onClick={e => { if (e.target === e.currentTarget) void collapse(); }}
        onClose={() => { if (!dialog.current?.open) setExpanded(false); }}>
        {expanded && player}
      </dialog>
    </div>
  );
}
