import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';
import { chart, cycle } from './titleField';

gsap.registerPlugin(ScrollTrigger);

export function useStoryMotion(root: RefObject<HTMLDivElement | null>, paused: boolean) {
  const wheel = useRef<Lenis | undefined>(undefined);
  const [stage, setStage] = useState<'title' | 'reveal' | 'story'>('title');
  const hasTitle = stage !== 'story';
  const hasStory = stage !== 'title';

  // The two screens never share a scrollable document. Only the transition
  // briefly needs both, with the title hidden behind the shutters.
  useLayoutEffect(() => {
    if (!hasTitle) return;
    const page = root.current!;
    const start = page.querySelector<HTMLButtonElement>('.zc-start')!;
    let transition: gsap.core.Timeline;
    const animation = gsap.context(() => {
      // The curtains cover the whole viewport from .58 to .70. Mount the profile
      // inside that interval so the profile reveal and the opening beat overlap.
      const sweep = { duration: .32, stagger: .05, ease: 'power2.inOut' };
      transition = gsap.timeline({ paused: true, onComplete: () => setStage('story') })
        .fromTo('.zc-strike', { opacity: 1, clipPath: 'inset(96% 0 0)' },
          { opacity: 0, clipPath: 'inset(0% 0 0)', duration: .46, ease: 'power2.out', immediateRender: false }, 0)
        .to('.zc-title h1', { scale: .96, duration: .08, ease: 'power1.in' }, 0)
        .to('.zc-title h1', { scale: 1.14, duration: .38, ease: 'power3.out' }, .08)
        .fromTo('.zc-shutters i', { yPercent: 102 }, { ...sweep, yPercent: 0 }, .11)
        .fromTo('.zc-next', { xPercent: -22, opacity: 0 },
          { xPercent: -2, opacity: 1, duration: .18, ease: 'power2.out' }, .36)
        .to('.zc-next', { xPercent: 2, duration: .13, ease: 'none' }, .54)
        .to('.zc-next', { xPercent: 22, opacity: 0, duration: .13, ease: 'power2.in' }, .67)
        .call(() => setStage('reveal'), [], .62)
        .to('.zc-shutters i', { ...sweep, yPercent: -102 }, .70);
    }, page);
    const begin = () => {
      if (page.classList.contains('is-starting')) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        setStage('story');
        return;
      }
      page.classList.add('is-starting');
      transition.play();
    };
    const keyStart = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key.length !== 1 && event.key !== 'Enter' && !event.key.startsWith('Arrow')) return;
      event.preventDefault();
      if (!event.repeat) begin();
    };
    start.addEventListener('click', begin);
    window.addEventListener('keydown', keyStart);
    return () => {
      start.removeEventListener('click', begin);
      window.removeEventListener('keydown', keyStart);
      page.classList.remove('is-starting');
      animation.revert();
    };
  }, [root, hasTitle]);

  useLayoutEffect(() => {
    if (!hasStory) return;
    const page = root.current!;
    const profile = page.querySelector<HTMLElement>('.zc-profile')!;
    profile.focus({ preventScroll: true });
    const preference = matchMedia('(prefers-reduced-motion: no-preference)');
    const animate = () => gsap.context(() => {
      const letter = page.querySelector<HTMLElement>('.zc-letter')!;

      // Touch, keyboard and accessibility tools keep native scrolling.
      let disposed = false;
      if (matchMedia('(pointer: fine)').matches) {
        import('lenis').then(({ default: Lenis }) => {
          if (disposed) return;
          const lenis = new Lenis({ autoRaf: true, lerp: .135, smoothWheel: true });
          wheel.current = lenis;
          lenis.on('scroll', ScrollTrigger.update);
          if (page.querySelector('.zc-prologue, dialog[open]')) lenis.stop();
        }).catch(() => { /* Native scroll remains available offline. */ });
      }
      const defaults = { ease: 'power3.out', duration: .85 };
      const reveal = (trigger: Element, start = 'top 89%') => gsap.timeline({
        defaults,
        scrollTrigger: { trigger, start, once: true },
      });
      // Play at the inner threshold while scrolling down. Re-arm only once the
      // whole row has left through the bottom, so reversing mid-row won't flash.
      const enterDown = (row: Element, threshold: string, part = row) => gsap.timeline({
        defaults,
        scrollTrigger: {
          trigger: row, start: 'top bottom', endTrigger: part, end: threshold,
          toggleActions: 'none play none reset',
        },
      });
      const lift = { y: 26, opacity: 0, stagger: .1 };

      reveal(page.querySelector('.zc-round')!).from('.zc-round', { scale: .91, rotate: -6, opacity: 0, duration: 1.2 });
      reveal(page.querySelector('.zc-bio')!).from('.zc-bio > *', lift);

      // The two copies slide by one measure. Each lane lights up on the same clock.
      const score = page.querySelector('.zc-score')!;
      const impacts = score.querySelectorAll('.zc-impact');
      const seconds = cycle / 1000;
      const play = gsap.timeline({
        repeat: -1,
        scrollTrigger: { trigger: score, toggleActions: 'play pause resume pause' },
      }).to('.zc-score-strip', { x: -256, ease: 'none', duration: seconds });
      chart.forEach((beats, lane) => {
        beats.forEach(beat => play.fromTo(impacts[lane], { opacity: 1 },
          { opacity: 0, duration: .32, ease: 'power1.out', immediateRender: false }, beat / 16 * seconds));
      });
      gsap.fromTo('.zc-ghost', { xPercent: -8 }, { xPercent: 6, ease: 'none',
        scrollTrigger: { trigger: profile, start: 'top bottom', end: 'bottom top', scrub: true } });

      const slide = { opacity: 0, duration: .95, ease: 'power2.out' };
      enterDown(page.querySelector('.zc-ach-heading')!, 'top 89%')
        .from('.zc-ach-heading .zc-chapter, .zc-ach-heading h2', { ...slide, x: '-10vw', stagger: .08 })
        .from('.zc-ach-heading p', { ...slide, x: '14vw' }, .14);
      gsap.fromTo('.zc-tracks', { yPercent: -4 }, { yPercent: 4, ease: 'none',
        scrollTrigger: { trigger: page, start: 'top top', end: 'bottom bottom', scrub: true } });
      page.querySelectorAll('.zc-record').forEach((row, index) => {
        const side = index % 2 === 0 ? -1 : 1;
        enterDown(row, 'top 91%')
          .from(row.querySelector('.zc-record-top span'), { opacity: 0, x: -36 })
          .from(row.querySelector('time'), { opacity: 0, x: 36 }, 0)
          .from(row.querySelector('.zc-record-top i'), { scaleX: 0, transformOrigin: side < 0 ? 'left' : 'right' }, .1);
        enterDown(row, 'top 71%')
          .from(row.querySelector('.zc-banner'), { ...slide, xPercent: side * 62 });
        // On phones the text sits below the image, so wait until it comes into view.
        enterDown(row, 'top 81%', row.querySelector('.zc-result')!)
          .from(row.querySelectorAll('.zc-result > *'), { ...slide, x: -side * 17 + 'vw', stagger: .075 }, .08);
      });

      // Measure the stationary desk so the sheet and everything printed on it move as one.
      enterDown(letter, 'top 91%', letter.querySelector('.zc-chapter')!)
        .from('.zc-letter .zc-chapter', { ...slide, x: '-9vw' });
      enterDown(letter, 'top 82%', letter.querySelector('.letter-desk')!)
        .from('.letter-sheet', { xPercent: 40, duration: .92, ease: 'power2.out' })
        .from('.letter-sheet', { opacity: 0, duration: .36, ease: 'sine.out' }, 0);

      return () => {
        disposed = true;
        wheel.current?.destroy();
        wheel.current = undefined;
      };
    }, page);
    // Revert just this page when the preference changes. A global ScrollTrigger
    // media refresh can return the reader to the start when the last trigger goes away.
    let motion: gsap.Context | undefined;
    const updateMotion = () => {
      motion?.revert();
      motion = preference.matches ? animate() : undefined;
    };
    updateMotion();
    preference.addEventListener('change', updateMotion);
    return () => {
      preference.removeEventListener('change', updateMotion);
      motion?.revert();
    };
  }, [root, hasStory]);

  useLayoutEffect(() => {
    if (paused || hasTitle) wheel.current?.stop();
    else wheel.current?.start();
  }, [paused, hasTitle]);

  return stage;
}
