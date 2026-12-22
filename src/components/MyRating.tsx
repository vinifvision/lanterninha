// A sua avaliação na página do filme, num cartão só: nota, review, quando e onde você viu e quem curtiu.
// Estrelas corrigem a nota, texto abre o editor de review e o lápis abre o Editar com tudo.
// Quem reviu tem as outras vezes recolhidas no rodapé (OtherTimes).
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cloud, useCloud } from '../lib/cloud';
import { fkey } from '../lib/films';
import { dayMonth, fmt, LABELS, pname } from '../lib/format';
import { keys } from '../lib/keys';
import type { Profile, RatedFilm } from '../lib/types';
import { nav } from '../nav';
import { FixRating } from './FixRating';
import { CalendarIcon, HeartIcon, HomeIcon, PenIcon, PinIcon, TicketIcon } from './icons';
import { OtherTimes } from './OtherTimes';
import { Stars } from './Stars';
import { Avatar } from './ui/Avatar';
import { PersonLink } from './ui/Links';

/** Quantos rostos de quem curtiu cabem ao lado das etiquetas. */
const FACES = 2;

export function MyRating({ film }: { film: RatedFilm }) {
  const key = fkey(film);
  // Tocar nas estrelas abre a folha de corrigir; o voltar fecha só a folha
  const [fixing, setFixing] = useState(false);
  useEffect(() => {
    if (!fixing) return;
    nav.setBackHandler(() => { setFixing(false); return true; });
    return () => nav.setBackHandler(null);
  }, [fixing]);
  const edit = () => nav.open({ k: 'filmEdit', key });
  const write = () => nav.open({ k: 'editor', key });

  return (
    <section className="mr" aria-label="Minha nota">
      <div className="mrtop">
        <button type="button" className="mrnote" id="mfix" aria-label={`Corrigir a nota: ${fmt(film.s)}`} onClick={() => setFixing(true)}>
          <b>{fmt(film.s)}</b>
          <span><Stars value={film.s} anim /><em>{LABELS[film.s]}</em></span>
        </button>
        <button type="button" className="mredit" id="medit" aria-label="Editar" onClick={edit}><PenIcon /></button>
      </div>

      {film.note
        ? <button type="button" className="mrtxt" aria-label="Editar sua review" onClick={write}><span>{film.note}</span></button>
        : <button type="button" className="mradd" id="rved" onClick={write}><PenIcon />Escreva o que achou</button>}

      <div className="mrfoot">
        {film.d && <button type="button" className="mrchip" aria-label={`Visto em ${dayMonth(film.d)}. Editar`} onClick={edit}><CalendarIcon />{dayMonth(film.d)}</button>}
        {film.w === 'cine' && (
          <button type="button" className="mrchip" id="tkb" aria-label={`Ver o ingresso: ${film.tk?.cine || 'no cinema'}`} onClick={() => nav.open({ k: 'ticket', key })}>
            <TicketIcon /><span>{film.tk?.cine || 'No cinema'}</span>
          </button>
        )}
        {(film.w === 'casa' || film.w === 'outro') && (
          <button type="button" className="mrchip" aria-label={`Visto ${film.w === 'casa' ? 'em casa' : 'em outro lugar'}. Editar`} onClick={edit}>
            {film.w === 'casa' ? <><HomeIcon />Em casa</> : <><PinIcon />Outro lugar</>}
          </button>
        )}
        {film.note && <Likes filmKey={key} />}
      </div>

      <OtherTimes film={film} hide={false} onEdit={(no) => nav.open({ k: 'filmEdit', key, no })} />
      {fixing && <FixRating film={film} title={film.t} onClose={() => setFixing(false)} />}
    </section>
  );
}

/** Coração com o rosto de quem curtiu a sua review. O rosto abre o perfil do amigo. */
function Likes({ filmKey }: { filmKey: string }) {
  const { user, friends } = useCloud();
  const { data } = useQuery({ queryKey: keys.reviewLikes(filmKey), queryFn: () => cloud.reviewLikes(filmKey), enabled: !!user });
  const ids = (user && data?.[user.id]) || [];
  if (!ids.length) return null;
  const who = ids.map((id) => friends.list.find((f) => f.id === id)).filter((p): p is Profile => !!p).slice(0, FACES);
  const rest = ids.length - who.length;
  return (
    <span className="mrlikes" role="group" aria-label={`Curtidas na sua review: ${ids.length}`}>
      <HeartIcon />
      {who.map((p) => <PersonLink key={p.id} id={p.id} label={`Curtida por ${pname(p)}`} className="lnpic"><Avatar p={p} /></PersonLink>)}
      {rest > 0 && <small>{who.length ? `+${rest}` : rest}</small>}
    </span>
  );
}
