// Reviews de um amigo: tudo o que ele escreveu, do mais recente para o mais antigo. Filme revisto aparece uma vez para cada review.
// O perfil dele mostra as 2 mais recentes (ReviewCard) e o "Ver todas" abre esta tela.
// Review com spoiler de filme que você não viu fica escondida até abrir.
import { useQuery } from '@tanstack/react-query';
import { ReviewCard } from '../components/ReviewCard';
import { cloud, useCloud } from '../lib/cloud';
import { entriesOf, fkey, useFilms } from '../lib/films';
import { pname } from '../lib/format';
import { keys } from '../lib/keys';
import type { Film } from '../lib/types';
import { openFriendReview } from './FriendFilms';
import { byDiary } from './Diary';
import { withReview } from './MyReviews';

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
        {list.map((h) => <ReviewCard key={`${fkey(h)}|${h.no ?? 0}`} h={h} hide={!seen.has(fkey(h))} onOpen={() => openFriendReview(id, h)} />)}
      </div>
    </div>
  );
}
