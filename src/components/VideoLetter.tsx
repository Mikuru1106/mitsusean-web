import { useLayoutEffect, useRef, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { gsap } from 'gsap';
import '../video-letter.css';

export function PaperEnvelope() {
  return (
    <span className="pencil-mail" aria-hidden="true">
      <span className="mail-lining" />
      <span className="mail-lid" />
      <span className="mail-insert" />
      <span className="mail-pocket" />
      <span className="mail-bow" />
    </span>
  );
}

function unseal(dialog: HTMLDialogElement, trigger: HTMLButtonElement, video: HTMLVideoElement) {
  const stage = dialog.querySelector<HTMLElement>('.mail-stage')!;
  const play = () => {
    if (dialog.open) void video.play().catch(() => { /* The native play control is also available. */ });
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.set(stage, { display: 'none' });
    // Owned by the GSAP context, so an immediate close also cancels this start.
    gsap.delayedCall(0, play);
    return;
  }

  const card = stage.querySelector<HTMLElement>('.mail-insert')!;
  const origin = trigger.getBoundingClientRect();
  const center = stage.getBoundingClientRect();
  const frame = video.getBoundingClientRect();
  // Continue from the partly lifted flap, including clicks during its hover transition.
  const flap = getComputedStyle(trigger.querySelector('.mail-lid')!);
  const matrix = new DOMMatrixReadOnly(flap.transform === 'none' ? undefined : flap.transform);
  const lidAngle = Math.atan2(matrix.m23, matrix.m22) * 180 / Math.PI;
  const liftTime = .33 * (1 - lidAngle / 90);
  const start = {
    x: origin.left + origin.width / 2 - center.left - center.width / 2,
    y: origin.top + origin.height / 2 - center.top - center.height / 2,
    rotation: parseFloat(getComputedStyle(trigger).rotate) || 0,
    scale: trigger.offsetWidth / center.width,
  };
  const timeline = gsap.timeline({ defaults: { ease: 'power2.inOut' }, onComplete: play });
  timeline
    .set(video, { autoAlpha: 0 })
    .set('.mail-lid', { rotationX: lidAngle, transformPerspective: 840 })
    .set('.mail-bow', { yPercent: -17 * lidAngle / 37 })
    .from(dialog, { backgroundColor: 'rgba(23,16,24,0)', duration: .52 }, 0)
    .fromTo(stage, start, { x: 0, y: 0, yPercent: 14, rotation: 0, scale: 1, duration: .48 }, 0)
    .to('.mail-bow', { yPercent: 38, rotation: -14, opacity: 0, duration: .34, ease: 'sine.inOut' }, .24)
    .to('.mail-lid', { rotationX: 90, duration: liftTime, ease: 'sine.in' }, .69 - liftTime)
    // Move the flap behind the paper precisely as its edge faces the viewer.
    .set('.mail-lid', { zIndex: 0 }, .69)
    .to('.mail-lid', { rotationX: 180, duration: .33, ease: 'sine.out' }, .69)
    .to(card, { yPercent: -125, rotation: -3, duration: .57, ease: 'sine.inOut' }, .83)
    .to('.pencil-mail', { y: card.offsetHeight * 1.25, duration: .57, ease: 'sine.inOut' }, .94)
    .to('.mail-lining, .mail-lid, .mail-pocket', { opacity: 0, duration: .24 }, 1.18)
    .to(card, { rotation: 0, duration: .27 }, 1.24)
    .to(stage, {
      scale: frame.width / card.offsetWidth,
      yPercent: 0, y: frame.top + frame.height / 2 - center.top - center.height / 2,
      duration: .4,
    }, 1.36)
    .to(video, { autoAlpha: 1, duration: .22 }, 1.55)
    .set(stage, { display: 'none' });
}

type Props = { src?: string; trigger: HTMLButtonElement; close: () => void; envelope?: boolean };

export function VideoLetter({ src, trigger, close, envelope }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const label = envelope ? '视频信' : '关于这个网站';

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const video = player.current;
    dialog.showModal();
    const motion = envelope && video ? gsap.context(() => unseal(dialog, trigger, video), dialog) : null;
    if (!envelope && video) void video.play().catch(() => { /* Native controls allow manual playback. */ });
    return () => {
      motion?.revert();
      video?.pause();
      dialog.close();
      trigger.focus({ preventScroll: true });
    };
  }, [trigger, envelope, src]);

  return (
    <dialog className="zc-viewer mail-viewer" ref={ref} aria-label={label} data-lenis-prevent=""
      onCancel={close} onClick={e => { if (e.target === e.currentTarget && e.detail < 2) close(); }}>
      <button className="zc-close" type="button" onClick={close} aria-label="关闭视频"><FiX /></button>
      {src && envelope && <div className="mail-stage"><PaperEnvelope /></div>}
      {!src ? <div className="mail-recording" role="status">视频录制中</div> : <video ref={player} src={src} controls playsInline preload="auto" aria-label={label}
        hidden={failed} onError={() => setFailed(true)} />}
      {src && failed && <p role="alert">视频暂时无法播放，请稍后再试。</p>}
    </dialog>
  );
}
