// "Suas sessões" na página do filme: um cartão para cada vez que você viu, da mais nova para a mais antiga.
// Só aparece para quem reviu. Tocar num cartão abre o Editar daquela sessão.
import { useQuery } from '@tanstack/react-query';
import { cloud, useCloud } from '../lib/cloud';
import { fkey, pastOf, timesSeen } from '../lib/films';
import { fmt, MONTHS } from '../lib/format';
import { keys } from '../lib/keys';
import type { PastSession, RatedFilm, Where } from '../lib/types';
import { nav } from '../nav';
import { LikedBy } from './LikeButton';
import { TapCard } from './ui/Links';

const PLACE: Record<Where, string> = { cine: 'no cinema', casa: 'em casa', outro: 'em outro lugar' };

/** "14 de mar. de 2024, no cinema" */
const whenWhere = (x: PastSession) => [
  x.d && `${+x.d.slice(8, 10)} de ${MONTHS[+x.d.slice(5, 7) - 1].slice(0, 3).toLowerCase()}. de ${x.d.slice(0, 4)}`,
  x.w && PLACE[x.w],
].filter(Boolean).join(', ');

export function Sessions({ film }: { film: RatedFilm }) {
  const key = fkey(film);
  const past = pastOf(film);
  const { user, friends } = useCloud();
  // As curtidas são do filme: aparecem na review mais nova
  const { data: likes } = useQuery({
    queryKey: keys.reviewLikes(key),
    queryFn: () => cloud.reviewLikes(key),
    enabled: !!user && !!film.note && past.length > 0,
  });
  if (!past.length) return null;
  const mine = (user && likes?.[user.id]) || [];
  return (
    <section className="sess" aria-label="Suas sessões">
      <div className="sessh"><h2>Suas sessões</h2><span>{timesSeen(film)} vezes</span></div>
      {[film, ...past].map((x, i) => {
        const no = past.length - i;
        const when = whenWhere(x);
        return (
          <TapCard key={no} className="sesc" label={`Sessão${when ? ` de ${when}` : ' sem data'}, nota ${fmt(x.s)}`} onClick={() => nav.open({ k: 'filmEdit', key, no })}>
            <span className="sest"><b>★ {fmt(x.s)}</b><small>{when || 'Sem data'}</small></span>
            {x.note ? <span className="sesr">{x.note}</span> : !when && <span className="sesn">Dessa vez, só a nota ficou guardada.</span>}
            {i === 0 && film.note && mine.length > 0 && <span className="sesn">♥ Curtida por <LikedBy ids={mine} friends={friends.list} /></span>}
          </TapCard>
        );
      })}
    </section>
  );
}
