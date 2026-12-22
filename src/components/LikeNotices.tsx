// "Teteus curtiu sua review de Aquarius": as linhas de curtida da tela de Avisos.
// Tocar abre a sua review. As regras do que é novo estão em lib/avisos.ts.
import type { LikeNotice } from '../lib/avisos';
import { fkey } from '../lib/films';
import { pname, sinceShort } from '../lib/format';
import { sfx } from '../lib/sfx';
import type { Profile } from '../lib/types';
import { nav } from '../nav';
import { HeartIcon } from './icons';
import { Poster } from './Poster';
import { Avatar } from './ui/Avatar';

/** "Teteus", "Teteus e Vanessa", "Teteus e mais 2" */
const names = (who: Profile[]) =>
  who.length > 2 ? `${pname(who[0])} e mais ${who.length - 1}` : who.map(pname).join(' e ');

export function LikeNotices({ title, list, fresh, onOpen }: { title: string; list: LikeNotice[]; fresh?: boolean; onOpen?: (n: LikeNotice) => void }) {
  if (!list.length) return null;
  return (
    <section className="avsec" aria-label={title}>
      <h2>{title}</h2>
      {list.map((n) => { const { film, who, at } = n; return (
        <button type="button" className={`avlike${fresh ? ' new' : ''}`} key={fkey(film)} onClick={() => { sfx.tap(); onOpen?.(n); nav.open({ k: 'reviews', info: film }); }}>
          <span className="avface"><Avatar p={who[0]} /><i aria-hidden="true"><HeartIcon /></i></span>
          <span className="avtx"><b>{names(who)}</b> {who.length > 1 ? 'curtiram' : 'curtiu'} sua review de <em>{film.t}</em> <small>{sinceShort(at)}</small></span>
          <span className="avpos"><Poster img={film.img} title="" size="w92" /></span>
          {fresh && <i className="ui-dot" aria-label="Novo" />}
        </button>
      ); })}
    </section>
  );
}
