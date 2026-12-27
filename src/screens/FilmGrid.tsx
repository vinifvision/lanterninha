// Grade de filmes que abre pelas estatísticas do ano (ex.: "Novembro", "4 ★", "Drama").
// Com group "nota", os filmes vêm separados por nota, da maior para a menor.
import type { ReactNode } from 'react';
import { Stars } from '../components/Stars';
import { PosterCell, PosterGrid } from '../components/ui/PosterGrid';
import { entriesOf, fkey, isRated, useFilms } from '../lib/films';
import { fmt, STAR_PATH } from '../lib/format';
import { avgOf, NOTES } from '../lib/stats';
import type { Entry, Film } from '../lib/types';
import { nav } from '../nav';

interface Props {
  /** Título completo, ex.: "Novembro de 2026" (é o que aparece na barra de cima) */
  title: string;
  /** Pedaço do título que fica grande, em dourado, ex.: "Novembro" */
  em?: string;
  /** Legenda embaixo do título (padrão: "15 filmes em 2026") */
  sub?: string;
  films: Film[];
  group?: 'nota';
  /** Só os filmes com esta nota. Quem mudar a nota sai da lista */
  only?: number;
}

const count = (n: number) => `${n} ${n === 1 ? 'filme' : 'filmes'}`;
const Star = () => <svg className="v2gstar" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR_PATH} /></svg>;
/** Troca o ★ do texto pela estrela desenhada */
const withStar = (t: string): ReactNode => t.split('★').flatMap((x, i) => (i ? [<Star key={i} />, x] : [x]));

/**
 * A lista chega pronta de quem abriu, mas a pessoa pode abrir um filme daqui, mudar a nota (ou apagar) e voltar.
 * Então cada sessão é buscada de novo na lista de agora.
 */
function useFresh(films: Film[]): Film[] {
  const now = entriesOf(useFilms());
  const id = (h: Entry) => `${fkey(h)}|${h.no ?? 0}`;
  const map = new Map(now.map((h) => [id(h), h]));
  return films.flatMap((h) => map.get(id(h)) || []);
}

export function FilmGrid({ title, em, sub, films, group, only }: Props) {
  const list = useFresh(films).filter((h) => !only || h.s === only);
  const year = /\d{4}$/.exec(title)?.[0];
  const avg = avgOf(list);
  // Com um filme só, ou todos com a mesma nota, a média não diz nada
  const showAvg = new Set(list.filter(isRated).map((h) => h.s)).size > 1;

  const grid = (l: Film[], notes = true) => (
    <PosterGrid>
      {l.map((h, i) => (
        <PosterCell
          key={`${fkey(h)}|${i}`} img={h.img} title={h.t} index={i} onClick={() => nav.openFilm(h)}
          note={notes && isRated(h) ? h.s : null} seen={!isRated(h)}
        />
      ))}
    </PosterGrid>
  );

  const head = em || title;
  return (
    <div className="screen v2yr v2ygrid">
      <h1 aria-label={title} className={head.length > 14 ? 'long' : ''}>{withStar(head)}</h1>
      <p>
        <span>{sub || count(list.length) + (year ? ` em ${year}` : '')}</span>
        {showAvg && <span aria-label={`Média ${fmt(Math.round(avg * 10) / 10)}`}><Star /><b>{fmt(Math.round(avg * 10) / 10)}</b> de média</span>}
      </p>
      {!list.length && <p className="empty">Nenhum filme aqui agora.</p>}
      {group === 'nota'
        ? [...NOTES].reverse().map((s) => {
            const l = list.filter((h) => isRated(h) && h.s === s);
            return l.length > 0 && (
              <section key={s} aria-label={`Nota ${fmt(s)}`}>
                <div className="v2ygh"><Stars value={s} /><span>{count(l.length)}</span></div>
                {grid(l, false)}
              </section>
            );
          })
        : grid(list, !only)}
    </div>
  );
}
