import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FiChevronLeft, FiChevronRight, FiDownload, FiExternalLink, FiX } from 'react-icons/fi';
import { useCarousel } from '../hooks/useCarousel';
import { kindLabel, type Creation } from '../data/creations';

type Props = {
  creation: Creation;
  items: Creation[];
  trigger: HTMLButtonElement;
  onClose: () => void;
};

// 取触发卡片和弹窗在同一视口内的坐标，打开、收起共用同一条路径。
function zoom(panel: HTMLElement, trigger: HTMLElement, reverse = false) {
  const origin = trigger.getBoundingClientRect();
  const target = panel.getBoundingClientRect();
  const dx = origin.left + origin.width / 2 - target.left - target.width / 2;
  const dy = origin.top + origin.height / 2 - target.top - target.height / 2;
  const scale = Math.min(origin.width / target.width, origin.height / target.height);
  return panel.animate([
    { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: .25 },
    { transform: 'none', opacity: 1 },
  ], {
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : reverse ? 220 : 360,
    easing: 'cubic-bezier(.2,.8,.2,1)',
    direction: reverse ? 'reverse' : 'normal',
  });
}

export default function CreationLightbox({ creation, items, trigger, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const isImage = creation.kind === 'image';
  const pages = items.filter(item => item.kind === 'image').flatMap(item =>
    (item.images?.length ? item.images : [item.cover]).map(src => ({ item, src })));
  const initial = Math.max(0, pages.findIndex(page => page.item.id === creation.id));
  const { index, next, prev, handlers } = useCarousel(pages.length, initial);
  const current = isImage ? pages[index].item : creation;

  useLayoutEffect(() => {
    const node = dialog.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    // 与首页播放器、小屋保持一致，避免站内音乐和视频同时出声。
    if (!isImage && creation.bvid) {
      document.querySelectorAll<HTMLAudioElement>('#hero audio, #about audio').forEach(audio => {
        if (!audio.paused) audio.pause();
      });
    }
    node.showModal();
    const enter = zoom(panel.current!, trigger);
    return () => {
      enter.cancel();
      node.close();
      root.style.overflow = overflow;
      trigger.focus({ preventScroll: true });
    };
  }, [trigger, isImage, creation.bvid]);

  const close = () => {
    const node = dialog.current!;
    if (node.classList.contains('is-closing')) return;
    node.classList.add('is-closing');
    node.querySelector('iframe')?.setAttribute('src', 'about:blank');
    const content = panel.current!;
    content.getAnimations().forEach(animation => animation.cancel());
    zoom(content, trigger, true).onfinish = () => {
      // 收起动画期间若已经用浏览器返回，不再退第二次。
      if (node.open && node.isConnected) onClose();
    };
  };

  return createPortal(
    <dialog ref={dialog} className="fan-dialog" aria-label={current.title}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}
      onKeyDown={isImage ? handlers.onKeyDown : undefined}>
      <div className="fan-preview" ref={panel}>
        <div className="fan-media"
          onTouchStart={isImage ? handlers.onTouchStart : undefined}
          onTouchEnd={isImage ? handlers.onTouchEnd : undefined}>
          {isImage ? (
            <img key={index} src={pages[index].src} alt={current.title} />
          ) : creation.bvid ? (
            <iframe
              src={`https://player.bilibili.com/player.html?bvid=${creation.bvid}&autoplay=1`}
              title={creation.title}
              allowFullScreen
              allow="autoplay; fullscreen; picture-in-picture"
            />
          ) : <p>暂未收录视频源</p>}
        </div>
        <div className="fan-detail">
          <div className="fan-info" aria-live="polite">
            <strong>{current.title}</strong>
            <span>{[current.credit, kindLabel[current.kind], current.date].filter(Boolean).join(' · ')}</span>
          </div>
          {isImage && pages.length > 1 && (
            <div className="fan-paging">
              <button type="button" onClick={prev} aria-label="上一张"><FiChevronLeft /></button>
              <span aria-live="polite">{index + 1} / {pages.length}</span>
              <button type="button" onClick={next} aria-label="下一张"><FiChevronRight /></button>
            </div>
          )}
          {isImage ? (
            <a href={pages[index].src} download aria-label="下载当前插画" title="下载当前插画"><FiDownload /></a>
          ) : current.url && (
            <a href={current.url} target="_blank" rel="noreferrer" aria-label="前往B站观看" title="前往B站观看"><FiExternalLink /></a>
          )}
          <button className="fan-dismiss" type="button" onClick={close} aria-label="关闭预览"><FiX /></button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
