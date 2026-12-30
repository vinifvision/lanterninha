// Fileira de filmes do TMDB (Início: "Porque você amou", "Em alta na semana"; página do filme: "Parecidos").
// O visual (título, rolagem e os dois "Ver todos") vem da Shelf.
import { useQuery } from '@tanstack/react-query';
import { discover, type DiscoverList } from '../lib/api';
import { keys } from '../lib/keys';
import { cleanRow } from '../lib/related';
import type { Film, FilmInfo, SearchResult } from '../lib/types';
import { nav } from '../nav';
import { MineBadge } from './MineBadge';
import { Poster } from './Poster';
import { PosterActions } from './PosterActions';
import { Shelf } from './Shelf';

const toFilm = (m: SearchResult): FilmInfo => ({ id: m.id, t: m.title, y: m.year, o: m.original, img: m.poster });

/** full: título da tela "Ver todos", quando ela precisa de mais contexto que a fileira (ex.: "Parecidos com X").
 *  film: o filme citado no título (tocar no nome abre a página dele). */
export function DiscoverRow({ title, em, film, list, id, mine, full }: { title: string; em?: string; film?: FilmInfo; list: DiscoverList; id?: number; mine: Map<string, Film>; full?: { title: string; em?: string } }) {
  // Em "parecidos", o id é o filme de origem: ele não entra na própria lista
  const { data: items } = useQuery({
    queryKey: keys.discover(list, id),
    queryFn: () => discover(list, id).then((r) => cleanRow(r, list === 'similar' ? id : undefined)),
    staleTime: 60 * 60_000, // listas do TMDB mudam pouco: valem por 1 hora
  });
  if (items && items.length === 0) return null;
  const page = full || { title, em };
  const all = () => nav.push({ k: 'list', title: page.title, em: page.em, list, id, film });
  return (
    <Shelf title={title} em={em} film={film} onAll={items ? all : undefined}>
      {!items && [0, 1, 2, 3].map((i) => <span className="hp sk" key={i} aria-hidden="true"><span className="ph" /></span>)}
      {items?.map((m) => (
        <PosterActions key={m.id} film={toFilm(m)}>
          <button className="hp" onClick={() => nav.openFilm(toFilm(m))}>
            <span className="ph"><Poster img={m.poster} title={m.title} /><MineBadge film={mine.get('m' + m.id)} /></span>
          </button>
        </PosterActions>
      ))}
    </Shelf>
  );
}
