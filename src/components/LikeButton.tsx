// Curtir review: o botão de coração e o texto "Curtida por Fulano e Ciclano".
import { useState } from 'react';
import { pname } from '../lib/format';
import { sfx } from '../lib/sfx';
import type { Profile } from '../lib/types';
import { HeartIcon } from './icons';
import { PersonLink } from './ui/Links';

/** Coração com o número de curtidas. Só pula a animação quando a pessoa acende agora (não ao abrir a tela). */
export function LikeButton({ n, on, onClick }: { n: number; on: boolean; onClick: () => void }) {
  const [pop, setPop] = useState(false);
  const tap = () => { if (!on) { setPop(true); sfx.tap(); } else setPop(false); onClick(); };
  return (
    <button type="button" className={`like${on ? ' on' : ''}${on && pop ? ' pop' : ''}`} aria-pressed={on} aria-label={on ? 'Descurtir review' : 'Curtir review'} onClick={tap}>
      <HeartIcon />
      {n > 0 && <span key={n}>{n}</span>}
    </button>
  );
}

/** "Teteus", "Teteus e Vanessa", "Teteus, Vanessa e mais 2". Cada nome abre o perfil do amigo. */
export function LikedBy({ ids, friends }: { ids: string[]; friends: Profile[] }) {
  const who = ids.map((id) => friends.find((f) => f.id === id)).filter((p): p is Profile => !!p).slice(0, 2);
  const rest = ids.length - who.length;
  if (!who.length) return <>{ids.length === 1 ? '1 pessoa' : `${ids.length} pessoas`}</>;
  return (
    <>
      {who.map((p, i) => <span key={p.id}>{i > 0 && (rest ? ', ' : ' e ')}<PersonLink id={p.id}>{pname(p)}</PersonLink></span>)}
      {rest > 0 && ` e mais ${rest}`}
    </>
  );
}
