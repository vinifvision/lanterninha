// Reviews de um amigo: tudo o que ele escreveu, do mais recente para o mais antigo. Filme revisto aparece uma vez para cada review.
// O perfil dele mostra as 2 mais recentes (ReviewCard) e o "Ver todas" abre esta tela.
// Review com spoiler de filme que você não viu fica escondida até abrir.
import { useQuery } from '@tanstack/react-query';
import { Poster } from '../components/Poster';
import { FilmLink, TapCard } from '../components/ui/Links';
import { cloud, useCloud } from '../lib/cloud';
import { entriesOf, fkey, isRated, useFilms } from '../lib/films';
import { fmt, MONTHS, pname } from '../lib/format';
import { keys } from '../lib/keys';
import type { Entry, Film } from '../lib/types';
import { openFriendReview } from './FriendFilms';
import { byDiary } from './Diary';
import { withReview } from './MyReviews';

const when = (d?: string) => (d ? `${+d.slice(8, 10)} de ${MONTHS[+d.slice(5, 7) - 1].toLowerCase()} de ${d.slice(0, 4)}` : '');

/** Um cartão de review do amigo: pôster e nome abrem o filme, o resto abre a review. `seen` = você já viu o filme (aí o spoiler aparece direto). */
export function ReviewCard({ id, h, seen }: { id: string; h: Entry; seen: boolean }) {
  const hide = !!h.sp && !seen;
  return (
    <TapCard className="v2rev" label={`Ler a review de ${h.t}`} onClick={() => openFriendReview(id, h.film || h, h.past ? h.no : undefined)}>
      <FilmLink film={h} className="v2dpos"><Poster img={h.img} title={h.t} size="w92" /></FilmLink>
      <span className="v2revt">
        <b><FilmLink film={h}>{h.t}</FilmLink></b>
        <span>
          <em>{isRated(h) ? '★ ' + fmt(h.s) : 'Já vi'}</em>
          {h.d && <small>{when(h.d)}</small>}
        </span>
        {hide ? <q className="v2ffsp">Tem spoiler. Toque para ler.</q> : <q>{h.note!.trim()}</q>}
      </span>
    </TapCard>
  );
}

export function FriendReviews({ id }: { id: string }) {
  const { friends } = useCloud();
  const p = friends.list.find((x) => x.id === id);
  const mine = useFilms();
  // Mesmo dado da página do amigo e do Início (já costuma chegar carregado)
  const { data: films } = useQuery<Film[] | null>({ queryKey: keys.friendWatched(id), queryFn: () => cloud.friendWatched(id) });
  if (!p) return <div className="screen"><p className="empty">Essa pessoa não está mais na sua lista de amigos.</p></div>;
  const seen = new Set(mine.filter((h) => h.st !== 'want').map(fkey));
  const list = films ? withReview(entriesOf(films)).sort(byDiary) : [];
  return (
    <div className="screen v2diary">
      <h1 className="v2dh">Reviews de {pname(p)}</h1>
      {films === undefined && <p className="empty">Carregando as reviews…</p>}
      {films === null && <p className="empty">Não consegui carregar as reviews agora.</p>}
      {films && list.length === 0 && <p className="empty">{pname(p).split(' ')[0]} ainda não escreveu nenhuma review.</p>}
      <div className="v2revs">
        {list.map((h) => <ReviewCard key={`${fkey(h)}|${h.no ?? 0}`} id={id} h={h} seen={seen.has(fkey(h))} />)}
      </div>
    </div>
  );
}
