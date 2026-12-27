// Animações que esperam a pessoa chegar: o que está dentro do Reveal fica parado no primeiro quadro
// e só começa quando aparece na tela. No CSS, basta usar animation normal nos filhos.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { scroller } from '../nav';

/** A pessoa pediu menos movimento no celular ou no computador */
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  as?: 'div' | 'section';
  className?: string;
  /** Nome da parte para leitores de tela */
  label?: string;
  children: ReactNode;
}

export function Reveal({ as: Tag = 'div', className = '', label, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(() => typeof IntersectionObserver !== 'function');
  useEffect(() => {
    if (seen || !box.current) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setSeen(true); }, {
      root: scroller(),
      rootMargin: '0px 0px -12% 0px',
    });
    io.observe(box.current);
    return () => io.disconnect();
  }, [seen]);
  return <Tag ref={box} className={`rv${seen ? ' in' : ''} ${className}`.trim()} aria-label={label}>{children}</Tag>;
}

/** Conta de zero até n, começando rápido e freando no fim. */
export function useCount(n: number, ms = 1100): number {
  const [v, setV] = useState(() => (calm() ? n : 0));
  useEffect(() => {
    if (calm()) { setV(n); return; }
    let raf = 0;
    let start = 0;
    const step = (t: number) => {
      start ||= t;
      const p = Math.min(1, (t - start) / ms);
      setV(Math.round(n * (1 - (1 - p) ** 4)));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return v;
}
