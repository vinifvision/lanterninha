// Fileira de pôsteres do TMDB que rola para o lado, com "Ver todos" no fim.
// Usada na Início ("Porque você amou", "Em alta na semana") e na página do filme ("Parecidos com").
import { discover, type DiscoverList } from '../lib/api';
import { useRefresh } from '../lib/refresh';
import { cleanRow } from '../lib/related';
import { sfx } from '../lib/sfx';
import type { Film, FilmInfo, SearchResult } from '../lib/types';
import { nav } from '../nav';
import { ListTitle } from '../screens/FullList';
import { useAsync } from './hooks';
import { MineBadge } from './MineBadge';
import { Poster } from './Poster';

const toFilm = (m: SearchResult): FilmInfo => ({ id: m.id, t: m.title, y: m.year, o: m.original, img: m.poster });

/** full: título da tela "Ver todos", quando ela precisa de mais contexto que a fileira (ex.: "Parecidos com X"). */
export function DiscoverRow({ title, em, list, id, mine, full }: { title: string; em?: string; list: DiscoverList; id?: number; mine: Map<string, Film>; full?: { title: string; em?: string } }) {
  const tick = useRefresh();
  // Em "parecidos", o id é o filme de origem: ele não entra na própria lista
  const items = useAsync(
    () => discover(list, id).then((r) => cleanRow(r, list === 'similar' ? id : undefined)),
    [list, id, tick],
    true,
  );
  if (items && items.length === 0) return null;
  const page = full || { title, em };
  const all = () => { sfx.tap(); nav.push({ k: 'list', title: page.title, em: page.em, list, id }); };
  return (
    <section className="hsec">
      <div className="v2h"><ListTitle title={title} em={em} /></div>
      <div className="hrow">
        {!items && [0, 1, 2, 3].map((i) => <span className="hp sk" key={i} aria-hidden="true"><span className="ph" /></span>)}
        {items?.map((m) => (
          <button className="hp" key={m.id} onClick={() => nav.openFilm(toFilm(m))}>
            <span className="ph"><Poster img={m.poster} title={m.title} /><MineBadge film={mine.get('m' + m.id)} /></span>
          </button>
        ))}
        {items && (
          <button className="hp more" onClick={all} aria-label={`Ver todos: ${em ? title + ' ' + em : title}`}>
            <span className="ph"><i aria-hidden="true">›</i><b>Ver todos</b></span>
          </button>
        )}
      </div>
    </section>
  );
}
