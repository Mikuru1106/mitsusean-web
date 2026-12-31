// 云朵蓝原图中出片口的中心和相纸宽度。
const slot = { x: 683 / 1536, y: 254 / 1024, width: 480 / 1536 };

// 起始位置来自上一帧，终点来自本帧的布局。桌面使用右侧照片，窄屏使用弹窗内的同一张照片。
export function printPhoto(camera: HTMLElement, paper: HTMLElement, fromLeft: number, finish: () => void) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !paper.animate) {
    finish();
    return;
  }

  const body = camera.getBoundingClientRect();
  const stage = camera.parentElement!.getBoundingClientRect();
  const photo = paper.getBoundingClientRect();
  const dx = fromLeft - body.left;
  const settings: KeyframeAnimationOptions = { duration: 2250, fill: 'both' };
  const ease = 'cubic-bezier(.2,.7,.24,1)';
  // 先把机身下沉，留出足够的吐片空间。缩放原点在底边中点。
  const shift = stage.left + stage.width / 2 - (body.left + .47 * body.width);
  const slotHeight = body.height * (1 - slot.y);
  const paperWidth = body.width * slot.width;
  const shrink = Math.min(.67, (body.bottom - stage.top - 8) / (slotHeight + paperWidth * photo.height / photo.width));
  const centered = `translateX(${shift}px) scale(${shrink})`;
  const wind = camera.animate([
    { transform: `translateX(${dx}px)` },
    { transform: `translateX(${dx}px) scale(.985)`, offset: .075 },
    { transform: `translateX(${dx}px)`, offset: .12, easing: ease },
    { transform: centered, offset: .335 },
    { transform: centered, offset: .69, easing: ease },
    { transform: 'scale(1)', offset: .985 },
    { transform: 'none' },
  ], settings);

  const slotX = body.left + shift + body.width * (.5 + (slot.x - .5) * shrink);
  const slotY = body.bottom - slotHeight * shrink;
  const scale = paperWidth * shrink / photo.width;
  const x = slotX - (photo.left + photo.width / 2);
  const y = slotY - (photo.top + photo.height / 2);
  // 裁切边固定在槽口，让相纸从边缘后方滑出。不要在移动的相纸上同步插值裁切量。
  const slit = `inset(-100vh -100vw ${photo.bottom - slotY}px)`;
  const mask = paper.parentElement!.animate([
    { clipPath: slit, opacity: 0 },
    { clipPath: slit, opacity: 0, offset: .335 },
    { clipPath: slit, opacity: 1, offset: .365 },
    { clipPath: slit, offset: .675 },
    { clipPath: 'inset(-100vh -100vw -100vh)', offset: .765 },
    { clipPath: 'inset(-100vh -100vw -100vh)' },
  ], settings);
  const feed = (ratio: number) => `translate(${x}px, ${y + (.5 - ratio) * photo.height * scale}px) scale(${scale})`;
  const tilt = getComputedStyle(paper).getPropertyValue('--print-angle') || '0deg';
  const slide = paper.animate([
    { transform: feed(0), offset: 0 },
    { transform: feed(0), offset: .335, easing: 'cubic-bezier(.27,.05,.7,1)' },
    { transform: feed(1), offset: .675, easing: ease },
    { transform: `translate(${x * .42}px, ${y * .32}px) rotate(-6deg) scale(.79)`, offset: .825, easing: ease },
    { transform: `translate(0, 0) rotate(${tilt}) scale(1)`, offset: 1 },
  ], settings);
  slide.onfinish = finish;
  return () => {
    slide.onfinish = null;
    slide.cancel();
    mask.cancel();
    wind.cancel();
  };
}
