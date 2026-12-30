// Lista completa de uma categoria (o "Ver todos" das fileiras do Início, e os chips No cinema e Clássicos):
// uma grade de pôsteres que vai carregando mais filmes conforme a pessoa desce.
import { useMemo } from 'react';
import { PosterActions } from '../components/PosterActions';
import { MineBadge } from '../components/MineBadge';
import { ListEnd, usePages } from '../components/Paged';
import { Button } from '../components/ui/Button';
import { FilmLink } from '../components/ui/Links';
import { PosterCell, PosterGrid, PosterSkeleton } from '../components/ui/PosterGrid';
import { discoverPage, type DiscoverList } from '../lib/api';
import { fkey, useFilms } from '../lib/films';
import type { Film, FilmInfo, SearchResult } from '../lib/types';
import { nav } from '../nav';

const toFilm = (m: SearchResult): FilmInfo => ({ id: m.id, t: m.title, y: m.year, o: m.original, img: m.poster });

/** Título das listas: em "Porque você amou X", o nome do filme acende e abre a página dele. */
export function ListTitle({ title, em, film }: { title: string; em?: string; film?: FilmInfo }) {
  return <h2>{title}{em && <> <em>{film ? <FilmLink film={film}>{em}</FilmLink> : em}</em></>}</h2>;
}

/** Grade de uma lista do TMDB com rolagem infinita. */
export function DiscoverGrid({ title, em, list, id, film, mine }: { title: string; em?: string; list: DiscoverList; id?: number; film?: FilmInfo; mine: Map<string, Film> }) {
  // As páginas do TMDB ficam guardadas em lib/api.ts; se falhar, o "Tentar de novo" da própria lista busca de novo
  const p = usePages((page) => discoverPage(list, page, id), [list, id]);
  return (
    <section className="hsec">
      <div className="v2h"><ListTitle title={title} em={em} film={film} /></div>
      {p.failed && !p.items ? (
        <div className="v2err">Não consegui carregar essa lista.<Button variant="secondary" onClick={p.retry}>Tentar de novo</Button></div>
      ) : p.items && p.items.length === 0 && p.done ? (
        <p className="hnote">Nada por aqui agora.</p>
      ) : (
        <PosterGrid>
          {!p.items && <PosterSkeleton />}
          {p.items?.map((m, i) => (
            <PosterActions key={m.id} film={toFilm(m)}>
              <PosterCell
                img={m.poster} title={m.title} index={i} onClick={() => nav.openFilm(toFilm(m))}
                badge={<MineBadge film={mine.get('m' + m.id)} />}
              />
            </PosterActions>
          ))}
        </PosterGrid>
      )}
      <ListEnd p={p} />
    </section>
  );
}

export function FullList({ title, em, list, id, film }: { title: string; em?: string; list: DiscoverList; id?: number; film?: FilmInfo }) {
  const all = useFilms();
  const mine = useMemo(() => new Map(all.map((h) => [fkey(h), h] as const)), [all]);
  return (
    <div className="screen v2home">
      <DiscoverGrid title={title} em={em} list={list} id={id} film={film} mine={mine} />
      <p className="credit">Listas de filmes: <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">TMDB</a></p>
    </div>
  );
}
