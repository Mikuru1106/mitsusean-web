import { useEffect } from 'react';

export function useMagneticButtons() {
  useEffect(() => {
    const buttons = document.querySelectorAll<HTMLElement>('.fan-arrow, .ga-open, .obs-seg button');
    const controller = new AbortController();
    const options = { signal: controller.signal };
    buttons.forEach(button => {
      const reset = () => button.style.removeProperty('--pull');
      button.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || e.buttons) return;
        const rect = button.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - .5;
        const y = (e.clientY - rect.top) / rect.height - .5;
        button.style.setProperty('--pull', x * 8 + 'px ' + y * 6 + 'px');
      }, options);
      button.addEventListener('pointerleave', reset, options);
      button.addEventListener('pointerdown', reset, options);
    });
    return () => controller.abort();
  }, []);
}
