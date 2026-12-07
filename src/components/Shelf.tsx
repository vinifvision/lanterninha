// Estante: fileira de pôsteres que rola para o lado, com "Ver todos" no canto do título e no fim da fileira.
// Base de todas as fileiras do app (Na sua fila, Porque você amou, Em alta, Parecidos): mudou aqui, muda em todas.
import type { ReactNode } from 'react';
import { sfx } from '../lib/sfx';
import type { FilmInfo } from '../lib/types';
import { ListTitle } from '../screens/FullList';

/** onAll: para onde o "Ver todos" leva. Sem ele (ex.: enquanto carrega), os dois botões ficam escondidos. */
export function Shelf({ title, em, film, onAll, children }: { title: string; em?: string; film?: FilmInfo; onAll?: () => void; children: ReactNode }) {
  const label = `Ver todos: ${em ? title + ' ' + em : title}`;
  const all = onAll && (() => { sfx.tap(); onAll(); });
  return (
    <section className="hsec">
      <div className="v2h">
        <ListTitle title={title} em={em} film={film} />
        {all && <button onClick={all} aria-label={label}>Ver todos</button>}
      </div>
      <div className="hrow">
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
