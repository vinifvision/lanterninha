// Destaque que passa sozinho: a barrinha que enche é o próprio relógio. Quando ela completa, troca de filme.
// Assim o que a pessoa vê e a hora da troca nunca se desencontram. Usado no destaque do Início, no computador e no celular.
import { useEffect, useState, type RefObject } from 'react';
import { useNav } from '../nav';

/** Quem pediu menos movimento no aparelho não vê nada passar sozinho. */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pode andar agora? Só com o destaque na tela, a janela em uso e nada aberto por cima. */
export function useOnStage(box: RefObject<HTMLElement>): boolean {
  const { overlays } = useNav();
  const [inView, setInView] = useState(true);
  const [awake, setAwake] = useState(true);
  useEffect(() => {
    const change = () => setAwake(!document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver !== 'function') return;
    const seen = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.5 });
    seen.observe(box.current);
    return () => seen.disconnect();
  }, [box]);
  return inView && awake && !overlays.length;
}

/** A barrinha do filme que está na frente. `run` = false pausa no ponto em que está. Trocou de filme (key), começa do zero. */
export function AutoBar({ run, onEnd }: { run: boolean; onEnd: () => void }) {
  if (calm()) return <b className="autobar full" />;
  return <b className="autobar" style={{ animationPlayState: run ? 'running' : 'paused' }} onAnimationEnd={onEnd} />;
}
