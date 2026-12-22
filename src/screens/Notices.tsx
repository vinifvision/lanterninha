// Avisos (o sininho do Início): em cima, o que espera sua resposta (convite de ingresso e pedido de amizade);
// embaixo, as curtidas nas suas reviews. Abrir esta tela já conta como visto: a bolinha do sininho apaga.
import { useEffect, useRef } from 'react';
import { FriendAsk, TagAsk } from '../components/AskCards';
import { useMyLikes } from '../components/Bell';
import { LikeNotices } from '../components/LikeNotices';
import { BellIcon } from '../components/icons';
import { RateOffer } from '../components/RateOffer';
import { likeNotices, type SeenMap } from '../lib/avisos';
import { cloud, useCloud } from '../lib/cloud';
import { fkey, useFilms } from '../lib/films';
import { refresh } from '../lib/refresh';
import { markNotices } from '../lib/seen';
import type { CineTag } from '../lib/types';
import { useKept } from '../nav';
import '../styles/v2-avisos.css';

export function Notices() {
  const { user, tags, friends } = useCloud();
  const mine = useFilms();
  const { data, dataUpdatedAt, isPending, isFetching } = useMyLikes();
  // O que já tinha sido visto quando a tela abriu: as novas continuam em "Novos" até você tocar nelas, puxar para recarregar ou sair daqui
  const [before, setBefore] = useKept<SeenMap | null>('antes', null);
  // Convites respondidos com "Sim, eu fui", de filmes ainda sem nota: no lugar do convite fica o cartão de dar a nota
  const [went, setWent] = useKept<CineTag[]>('fui', []);
  const runs = useRef(refresh.runs);
  const uid = user?.id ?? '';
  const incoming = friends.incoming;

  useEffect(() => { void cloud.loadFriends(); }, []); // convites e pedidos que chegaram com o app aberto
  useEffect(() => {
    if (data) {
      const pulled = refresh.runs !== runs.current;
      runs.current = refresh.runs;
      setBefore((b) => (b && !pulled ? b : data.seen));
    }
    void markNotices(uid, data, tags, incoming);
  }, [uid, data, dataUpdatedAt, tags, incoming, setBefore]);

  const { fresh, old } = data ? likeNotices({ likes: data.likes, seen: before ?? data.seen }, mine, friends.list) : { fresh: [], old: [] };
  const asks = [...tags, ...went].sort((a, b) => b.id - a.id);
  const waiting = asks.length + incoming.length > 0;
  const loading = isPending && isFetching;

  return (
    <div className="screen v2diary avisos">
      <h1 className="v2dh">Avisos</h1>
      {waiting && (
        <section className="avsec" aria-label="Esperando sua resposta">
          <h2>Esperando sua resposta</h2>
          {asks.map((t) => (went.includes(t)
            ? <RateOffer key={`n${t.id}`} tag={t} onClose={() => setWent((w) => w.filter((x) => x !== t))} />
            : <TagAsk key={t.id} tag={t} onWent={() => setWent((w) => [...w, t])} />))}
          {incoming.map((p) => <FriendAsk key={p.id} p={p} />)}
        </section>
      )}
      <LikeNotices title="Novos" list={fresh} fresh onOpen={(n) => setBefore((b) => ({ ...b, [fkey(n.film)]: n.at }))} />
      <LikeNotices title="Antes" list={old} />
      {!waiting && !loading && !fresh.length && !old.length && (
        <div className="avnone">
          <span><BellIcon /></span>
          <b>Tudo em dia</b>
          <p>Convites, pedidos de amizade e curtidas nas suas reviews aparecem aqui.</p>
        </div>
      )}
    </div>
  );
}
