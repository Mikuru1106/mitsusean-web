// The title's four lanes share one clock. Each note lights its lane on arrival.
export const chart = [[0, 7, 12], [3, 8, 14], [1, 6, 10], [4, 9, 12]];
export const cycle = 4800;
const coral = '#ff796f';
const ivory = '#ffe5ce';

export function drawTitleField(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const particles = Array.from({ length: 180 }, (_, i) => ({
    x: Math.random(), y: Math.random(), rate: 0.02 + Math.random() * .08,
    size: Math.random() * 1.8 + .5, light: i % 5 === 0 ? ivory : coral,
  }));
  let width = 0, height = 0, scale = 1, time = 0, previous = 0, frame = 0;
  let visible = false;

  function paint(c: CanvasRenderingContext2D) {
    const mid = width * .5;
    const floor = height * .855;
    const lane = Math.min(width * .218, height * .355);
    const top = lane * .28;
    const span = (t: number) => top + (lane - top) * t;
    c.clearRect(0, 0, width, height);

    // Rail segments share the same vanishing point as the falling notes.
    for (let i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(mid + i * top, 0);
      c.lineTo(mid + i * lane, floor);
      c.strokeStyle = Math.abs(i) === 2 ? '#ff857352' : '#ffdec32b';
      c.lineWidth = Math.abs(i) === 2 ? 1.6 : 1;
      c.stroke();
    }
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) ** 1.65;
      const dash = (i % 4 ? .032 : .09) * span(t);
      c.fillStyle = '#ffac8e68';
      c.fillRect(mid + span(t) * 2 + 5, floor * t, dash, 1);
      c.fillRect(mid - span(t) * 2 - 5, floor * t, -dash, 1);
    }

    c.shadowColor = '#ff4a61';
    c.shadowBlur = 13;
    c.fillStyle = '#ff867bbb';
    c.fillRect(mid - lane * 2, floor, lane * 4, 1.4);
    c.shadowBlur = 0;
    for (const [i, notes] of chart.entries()) {
      const color = i === 0 || i === 3 ? coral : ivory;
      let flash = 0;
      for (const beat of notes) {
        const phase = (time / cycle + 1 - beat / 16) % 1;
        flash = Math.max(flash, 1 - phase * 16);
        const t = phase * (.32 + .68 * phase);
        const size = span(t) * .92;
        const y = floor * t;
        const x = mid + span(t) * (i - 1.5) - size / 2;
        const thickness = Math.max(3, size * .055);
        const slope = (i - 1.5) * (lane - top) / floor;
        c.setTransform(scale, 0, scale * slope, scale, x * scale, y * scale);
        c.fillStyle = color;
        c.globalAlpha = .15 + .38 * t;
        c.fillRect(0, -thickness, size, thickness);
        c.globalAlpha = .55 + .4 * t;
        c.fillRect(0, -1.3, size, 1.3);
        c.globalAlpha = 1;
        c.setTransform(scale, 0, 0, scale, 0, 0);
      }
      const center = mid + (i - 1.5) * lane;
      c.fillStyle = color;
      c.globalAlpha = .33 + flash * .67;
      c.fillRect(center - lane * .465, floor + 4, lane * .93, 3);
      c.globalAlpha = .65 + flash * .35;
      c.fillRect(center - 5, floor + 12, 10, 2);
      if (flash > 0) {
        c.save();
        c.translate(center, floor);
        c.scale(1, .38);
        c.globalAlpha = flash;
        const glow = c.createRadialGradient(0, 0, 0, 0, 0, lane * .54);
        glow.addColorStop(0, color + '91');
        glow.addColorStop(1, color + '00');
        c.fillStyle = glow;
        c.fillRect(-lane * .55, -lane * .55, lane * 1.1, lane * 1.1);
        c.restore();
        c.globalAlpha = flash;
        for (let spark = -3; spark <= 3; spark++) {
          const rise = lane * (.3 - Math.abs(spark) * .056) * (1 - flash);
          c.fillRect(center + lane * spark * .12, floor - rise, 2, 4 * flash);
        }
      }
    }

    const seconds = time / 1000;
    for (const p of particles) {
      const pos = (p.y + seconds * p.rate * .33) % 1;
      const x = p.x * width + (pos - .5) * (p.x - .5) * width * .36;
      const y = height * (1 - pos);
      c.globalAlpha = Math.sin(pos * Math.PI) * (.45 + .35 * Math.sin(p.x * 90 + seconds * 1.6));
      c.fillStyle = p.light;
      c.fillRect(x, y, p.size, p.size);
      if (p.size > 2.14) {
        c.globalAlpha *= .46;
        c.fillRect(x - 3, y + .55, 8, 1);
        c.fillRect(x + .55, y - 3, 1, 8);
      }
    }
    c.globalAlpha = 1;
  }

  function tick(now: number) {
    if (previous) time += Math.min(now - previous, 60);
    previous = now;
    paint(ctx!);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    if (!visible || document.hidden || !width || !height) return;
    paint(ctx!);
    if (motion.matches) frame = requestAnimationFrame(tick);
  }
  const resize = new ResizeObserver(() => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    sync();
  });
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  resize.observe(canvas);
  visibility.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    visibility.disconnect();
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
  };
}
