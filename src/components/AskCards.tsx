// Os avisos que esperam uma resposta, na tela de Avisos: convite de ingresso e pedido de amizade.
import { useState, type ReactNode } from 'react';
import { cloud } from '../lib/cloud';
import { films, fkey, isRated } from '../lib/films';
import { fd, pname } from '../lib/format';
import { sfx } from '../lib/sfx';
import type { CineTag, Profile } from '../lib/types';
import { nav } from '../nav';
import { useAct } from './hooks';
import { Poster } from './Poster';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { FilmLink, PersonLink } from './ui/Links';

interface CardProps { p: Profile; children: ReactNode; right?: ReactNode; no: string; yes: string; busy: boolean; out?: boolean; onAnswer: (ok: boolean) => void }

/** O cartão: quem, o que pede e os dois botões. Respondido (`out`), ele se recolhe. */
function AskCard({ p, children, right, no, yes, busy, out, onAnswer }: CardProps) {
  return (
    <div className={`avfold${out ? ' out' : ''}`}>
      <div>
        <article className="avask">
          <div className="avaskh">
            <PersonLink id={p.id} label={`Perfil de ${pname(p)}`} className="avface"><Avatar p={p} /></PersonLink>
            <div className="avtx">{children}</div>
            {right}
          </div>
          <div className="avaskb">
            <Button variant="secondary" disabled={busy} onClick={() => onAnswer(false)}>{no}</Button>
            <Button disabled={busy} onClick={() => onAnswer(true)}>{yes}</Button>
          </div>
        </article>
      </div>
    </div>
  );
}

/** "Bia disse que vocês viram X juntos": confirmar põe o ingresso na sua gaveta também.
 *  Sem nota no filme, `onWent` troca o convite pelo cartão de dar a nota; com nota, abre o ingresso. */
export function TagAsk({ tag, onWent }: { tag: CineTag; onWent: () => void }) {
  const [out, setOut] = useState(false);
  const answer = (ok: boolean) => {
    setOut(true);
    if (ok) sfx.rip(); else sfx.tap();
    setTimeout(() => {
      void cloud.answerTag(tag, ok);
      // O filme entra na lista na hora, sem esperar a resposta da nuvem
      const f = ok && films.find(tag.film);
      if (!f) return;
      if (isRated(f)) nav.open({ k: 'ticket', key: fkey(f) }); else onWent();
    }, 320);
  };
  const where = [tag.cine, fd(tag.seen)].filter(Boolean).join(', ');
  return (
    <AskCard
      p={tag.p} no="Não fui" yes="Sim, eu fui" busy={out} out={out} onAnswer={answer}
      right={<FilmLink film={tag.film} className="avpos big"><Poster img={tag.film.img} title={tag.film.t} /></FilmLink>}
    >
      <PersonLink id={tag.p.id}><b>{pname(tag.p)}</b></PersonLink> disse que vocês viram <FilmLink film={tag.film}><em>{tag.film.t}</em></FilmLink> juntos
      {where && <small>{where}</small>}
    </AskCard>
  );
}

export function FriendAsk({ p }: { p: Profile }) {
  const { busy, err, act } = useAct();
  return (
    // Quem ainda não é amigo não tem perfil para abrir: sem id, a foto e o nome não são tocáveis
    <AskCard p={{ ...p, id: undefined }} no="Recusar" yes="Aceitar" busy={!!busy} onAnswer={(ok) => { sfx.tap(); void act(ok ? cloud.acceptFriend : cloud.removeFriend, p.id!); }}>
      <b>{pname(p)}</b> enviou um pedido de amizade
      {err ? <small role="alert">{err}</small> : p.display_name && p.username && <small>@{p.username}</small>}
    </AskCard>
  );
}
