// O sininho do Início e a bolinha dele. A bolinha acende com qualquer aviso novo (convite, pedido de amizade ou curtida)
// e apaga quando você abre a tela de Avisos (screens/Notices.tsx).
import { useQuery } from '@tanstack/react-query';
import { cleanMark, likeNotices, newAsk } from '../lib/avisos';
import { cloud, useCloud } from '../lib/cloud';
import { useFilms } from '../lib/films';
import { keys } from '../lib/keys';
import { sfx } from '../lib/sfx';
import { nav } from '../nav';
import { BellIcon } from './icons';

/** As curtidas nas suas reviews e até quando você já viu (central). */
export function useMyLikes() {
  const { user, friends } = useCloud();
  const uid = user?.id ?? '';
  return useQuery({ queryKey: keys.myLikes(uid), queryFn: () => cloud.myLikes(), enabled: !!uid && friends.list.length > 0 });
}

function useHasNew(): boolean {
  const { user, tags, friends } = useCloud();
  const mine = useFilms();
  const { data } = useMyLikes();
  if (!user) return false;
  return newAsk(tags, friends.incoming, cleanMark(cloud.accountData().avisos)) || (!!data && likeNotices(data, mine, friends.list).fresh.length > 0);
}

export function Bell() {
  const fresh = useHasNew();
  return (
    <button type="button" className={`gear bell${fresh ? ' new' : ''}`} id="bell" aria-label={fresh ? 'Avisos, tem novidade' : 'Avisos'} onClick={() => { sfx.tap(); nav.push({ k: 'notices' }); }}>
      <BellIcon />
      {fresh && <i className="ui-dot" aria-hidden="true" />}
    </button>
  );
}

/** A mesma bolinha na aba Início, para quem está em outra tela. É uma peça à parte para a moldura do app não se redesenhar a cada aviso. */
export function NoticesDot() {
  return useHasNew() ? <i className="dot" /> : null;
}
