// O cartão de review das listas: as suas ("Minhas reviews") e as dos amigos (perfil e "Ver todas").
// Pôster e nome abrem o filme, o resto abre a review.
import { fmt, MONTHS } from '../lib/format';
import { isRated } from '../lib/films';
import type { Entry } from '../lib/types';
import { Poster } from './Poster';
import { SeenMark } from './SeenMark';
import { FilmLink, TapCard } from './ui/Links';

const when = (d: string) => `${+d.slice(8, 10)} de ${MONTHS[+d.slice(5, 7) - 1].toLowerCase()} de ${d.slice(0, 4)}`;

interface Props {
  h: Entry;
  onOpen: () => void;
  /** Esconde o texto com spoiler (review de amigo de um filme que você ainda não viu) */
  hide?: boolean;
}

export function ReviewCard({ h, onOpen, hide }: Props) {
  return (
    <TapCard className="v2rev" label={`Ler a review de ${h.t}`} onClick={onOpen}>
      <FilmLink film={h} className="v2dpos"><Poster img={h.img} title={h.t} size="w92" /></FilmLink>
      <span className="v2revt">
        <b><FilmLink film={h}>{h.t}</FilmLink></b>
        <span>
          <em>{isRated(h) ? '★ ' + fmt(h.s) : <SeenMark />}</em>
          {h.d && <small>{when(h.d)}</small>}
        </span>
        {hide && h.sp ? <q className="v2ffsp">Tem spoiler. Toque para ler.</q> : <q>{h.note!.trim()}</q>}
      </span>
    </TapCard>
  );
}
