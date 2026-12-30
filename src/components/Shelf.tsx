// Estante: fileira de pôsteres que rola para o lado, com "Ver todos" no canto do título e no fim da fileira.
// Base de todas as fileiras do app (Na sua fila, Porque você amou, Em alta, Parecidos): mudou aqui, muda em todas.
// No celular, desliza com o dedo. No computador, as setas passam uma "página" de pôsteres por vez.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../lib/sfx';
import type { FilmInfo } from '../lib/types';
import { ListTitle } from '../screens/FullList';
import { useWide } from './hooks';

/** onAll: para onde o "Ver todos" leva. Sem ele (ex.: enquanto carrega), os dois botões ficam escondidos. */
export function Shelf({ title, em, film, onAll, children }: { title: string; em?: string; film?: FilmInfo; onAll?: () => void; children: ReactNode }) {
  const label = `Ver todos: ${em ? title + ' ' + em : title}`;
  const all = onAll && (() => { sfx.tap(); onAll(); });
  const wide = useWide();
  const row = useRef<HTMLDivElement>(null);
  return (
    <section className="hsec shelf">
      <div className="v2h">
        <ListTitle title={title} em={em} film={film} />
        {all && <button onClick={all} aria-label={label}>Ver todos</button>}
        {wide && <Arrows row={row} name={em ? title + ' ' + em : title} />}
      </div>
      <div className="hrow" ref={row}>
        {children}
        {all && (
          <button className="hp more" onClick={all} aria-label={label}>
            <span className="ph"><i aria-hidden="true">›</i><b>Ver todos</b></span>
          </button>
        )}
      </div>
    </section>
  );
}

/** As setas da fileira. Cada uma apaga quando não há mais nada daquele lado; se tudo cabe na tela, as duas somem.
 *  É uma peça à parte para que rolar a fileira redesenhe só as setas, e não todos os pôsteres. */
function Arrows({ row, name }: { row: React.RefObject<HTMLDivElement>; name: string }) {
  const [can, setCan] = useState({ prev: false, next: false });
  const heading = useRef<number | null>(null); // para onde a fileira está indo: cliques seguidos somam, em vez de recomeçar do meio
  const settle = useRef(0);
  const check = () => {
    const el = row.current;
    if (!el) return;
    const prev = el.scrollLeft > 4;
    const next = el.scrollLeft < el.scrollWidth - el.clientWidth - 4;
    setCan((c) => (c.prev === prev && c.next === next ? c : { prev, next }));
  };
  useEffect(check); // os filmes podem chegar depois
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    el.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { clearTimeout(settle.current); el.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = (dir: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    sfx.tap();
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const max = el.scrollWidth - el.clientWidth;
    const to = Math.min(max, Math.max(0, (heading.current ?? el.scrollLeft) + dir * el.clientWidth));
    heading.current = to;
    clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { heading.current = null; }, 700);
    el.scrollTo({ left: to, behavior: calm ? 'auto' : 'smooth' });
  };
  if (!can.prev && !can.next) return null;
  return (
    <span className="arrows">
      <button type="button" aria-label={`Voltar a fileira ${name}`} disabled={!can.prev} onClick={() => go(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <button type="button" aria-label={`Avançar a fileira ${name}`} disabled={!can.next} onClick={() => go(1)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </span>
  );
}
