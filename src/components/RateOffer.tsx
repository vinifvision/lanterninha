// Depois do "Sim, eu fui" no convite de ingresso: dar a nota ali mesmo, sem sair dos Avisos.
// O filme já está marcado como visto. "Depois" só fecha: ele continua em "Só vi" e pode ganhar nota quando a pessoa quiser.
import { useState } from 'react';
import { films, fkey, isRated, useFilms } from '../lib/films';
import { fmt, pname } from '../lib/format';
import { looksClassic } from '../lib/quiz';
import { sfx } from '../lib/sfx';
import type { CineTag } from '../lib/types';
import { nav } from '../nav';
import { Poster } from './Poster';
import { StarPicker } from './StarPicker';
import { Stars } from './Stars';
import { Button } from './ui/Button';
import { FilmLink, PersonLink } from './ui/Links';

export function RateOffer({ tag, onClose }: { tag: CineTag; onClose: () => void }) {
  const key = fkey(tag.film);
  const film = useFilms().find((h) => fkey(h) === key);
  const [value, setValue] = useState(0);
  const [saved, setSaved] = useState(false);
  // Deu a nota por outro caminho (ou tirou o filme da lista): não há mais o que oferecer
  if (!film || film.st === 'want' || (isRated(film) && !saved)) return null;

  const save = () => {
    if (!value) return;
    sfx.tap();
    setSaved(true);
    films.rateSeen(film, value, looksClassic(film.y));
  };

  return (
    <section className={`rateof${saved ? ' done' : ''}`} aria-label={`Dar a nota de ${film.t}`}>
      <div className="rateofh">
        <FilmLink film={film} className="avpos big"><Poster img={film.img} title={film.t} /></FilmLink>
        <div>
          <small>Você foi com <PersonLink id={tag.p.id}>{pname(tag.p)}</PersonLink></small>
          <b><FilmLink film={film}>{film.t}</FilmLink></b>
          <span role="status">{!saved ? 'Qual nota você dá pro filme?' : film.note ? 'Nota e review salvas' : 'Nota salva. O que achou do filme?'}</span>
        </div>
      </div>
      <div className="v2gstars">
        {saved && isRated(film) ? <Stars value={film.s} anim /> : <StarPicker value={value} onChange={setValue} />}
      </div>
      <div className="avaskb">
        <Button variant="secondary" onClick={() => { sfx.tap(); onClose(); }}>{saved ? 'Pronto' : 'Depois'}</Button>
        {!saved
          ? <Button disabled={!value} onClick={save}>{value ? `Salvar nota ${fmt(value)}` : 'Salvar nota'}</Button>
          : film.note
            ? <Button onClick={() => nav.open({ k: 'ticket', key })}>Ver ingresso</Button>
            : <Button onClick={() => nav.open({ k: 'editor', key })}>Escrever review</Button>}
      </div>
    </section>
  );
}
