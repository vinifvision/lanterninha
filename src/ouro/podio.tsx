// Os três lugares da votação: o 1º grande na luz, o 2º e o 3º menores dos lados. Tocar no 2º ou no 3º faz ele virar o 1º.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useWide } from '../components/hooks';
import { Poster } from '../components/Poster';
import type { OuroVote } from '../lib/ouro';
import { Faces, Photo } from './pecas';
import { quiet, type From, type Votacao } from './useCenas';
import { optionKey } from './useVotar';

/** Nome comprido encolhe para não descer em cima da lista. */
const size = (t: string) => (t.length > 34 ? 'xs' : t.length > 24 ? 's' : undefined);

/** Quem muda de lugar desliza até o lugar novo, e quem acabou de ser escolhido voa da lista até o dele. */
function useMoves(v: Votacao) {
  const box = useRef<HTMLDivElement>(null);
  const last = useRef(new Map<string, From>());
  const order = v.picks.map((p) => `${p.cat}|${optionKey(p)}`).join();
  useLayoutEffect(() => {
    const now = new Map<string, From>();
    box.current?.querySelectorAll<HTMLElement>('[data-pick]').forEach((el) => {
      const id = `${v.cat}|${el.dataset.pick}`, r = el.getBoundingClientRect();
      const to: From = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }, k = r.width / el.offsetWidth;
      now.set(id, to);
      const before = last.current.get(id), flying = !before && v.flight.n > 0 && v.flight.key === el.dataset.pick;
      const from = before ?? (flying ? v.flight.from ?? { x: to.x, y: to.y + 240 * k, w: to.w * 0.6 } : null);
      if (!from || !k || quiet() || !el.animate || (before && before.x === to.x && before.w === to.w)) return;
      el.animate(
        { transform: [`translate(${(from.x - to.x) / k}px, ${(from.y - to.y) / k}px) scale(${from.w / to.w})`, 'none'], opacity: [flying ? 0.7 : 1, 1] },
        { duration: flying ? 500 : 420, easing: 'cubic-bezier(0.2, 1.05, 0.3, 1)' },
      );
    });
    last.current = now;
    // só quando os lugares mudam: qualquer outra atualização da tela não pode recomeçar o movimento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);
  return box;
}

export function Podium({ v, invite }: { v: Votacao; invite: ReactNode }) {
  const wide = useWide(); // no computador as fotos são maiores: pede arquivos maiores
  const box = useMoves(v);
  const poster = (p: OuroVote, size: 'w185' | 'w342' | 'w500' | 'w780' = wide ? 'w342' : 'w185', fallback = true) => <Poster img={p.film.img} title={p.film.t} size={size} fallback={fallback} />;
  const slot = (p: OuroVote | undefined, i: number) => {
    const n = i + 1;
    if (!p) return <div key={n} className={`vtslot p${n} free`}>{i === 0 ? <div className="vtempty">{invite}</div> : <span className="vthole">{n}º</span>}</div>;
    const key = optionKey(p), title = p.person?.name ?? p.film.t;
    const who = p.person && (v.choices.find((c) => c.place === n)?.option.person ?? p.person); // na lista vem a dupla de direção completa
    const maker = v.makerOf(p);
    const pic = (
      <span className="vtpic" data-pick={key}>
        {v.flight.key === key && <i className="vtwave" />}
        {who ? <span className="vtface"><Photo small={<Faces who={who} />} big={<Faces who={who} big={i === 0 || wide} />} /></span>
          : <span className="vtposter"><Photo small={poster(p)} big={poster(p, i > 0 ? 'w342' : wide ? 'w780' : 'w500', false)} /></span>}
        {who ? <span className="vtcorner film">{poster(p)}</span> : maker && <span className="vtcorner maker"><Faces who={maker} /></span>}
        {v.max > 1 && <span className="vtplace">{n}º</span>}
      </span>
    );
    const fly = v.flight.key === key || undefined;
    return i === 0 ? (
      <div key={key} className="vtslot p1" data-fly={fly}>
        {pic}
        <div className="vtname"><b data-size={size(title)}>{title}</b><small>{p.person ? p.film.t : v.madeBy}</small></div>
      </div>
    ) : (
      <button key={key} className={`vtslot p${n}`} data-fly={fly} aria-label={`${n}º lugar: ${title}. Fazer virar o 1º`} onClick={() => v.first(p)}>
        {pic}<span className="vtunder">{title}</span>
      </button>
    );
  };
  return <div className={`vtpodium${v.person ? ' faces' : ''}`} ref={box}>{Array.from({ length: v.max }, (_, i) => slot(v.picks[i], i))}</div>;
}
