import { useLayoutEffect, useRef, useState } from 'react';
import { FiChevronsRight } from 'react-icons/fi';
import '../end-credits.css';

const models = [
  'GPT-6.3 Astra',
  'Claude Opus 5.5',
  'GLM-5.1',
  'GLM-5.3',
  'GLM-5.3 Flash',
  'Qwen-3.6',
  'DeepSeek-V4-Pro',
  'DeepSeek-V4.1-Flash',
  'Kimi-k3.1',
  'Gemini 4 Neon',
];

export default function EndCredits({ onFinish }: { onFinish: () => void }) {
  const skip = useRef<HTMLButtonElement>(null);
  const [skipping, setSkipping] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    skip.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSkipping(true);
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);

  return <section className="end-credits" aria-labelledby="credits-title" data-skipping={skipping}
    onAnimationEnd={event => {
      if (event.animationName === 'credits-screen' || event.animationName === 'credits-exit') onFinish();
    }}>
    <div className="credits-screen">
      <div className="credits-aperture">
        <div className="credits-roll">
          <header>
            <p>FOR MITSUSEAN</p>
            <h1 id="credits-title">制作名单</h1>
            <h2>特别鸣谢<span lang="en">AI MODELS</span></h2>
          </header>
          <ul>{models.map(model => <li key={model}>{model}</li>)}</ul>
          <p className="credits-creator"><span>网站制作</span>知辰</p>
        </div>
      </div>
      <div className="credits-fin" aria-hidden="true" lang="fr">Fin.</div>
      <button type="button" ref={skip} className="credits-skip" onClick={() => setSkipping(true)} aria-label="跳过制作名单">
        跳过 <FiChevronsRight aria-hidden="true" />
      </button>
    </div>
  </section>;
}
