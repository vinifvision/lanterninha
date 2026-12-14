// Onde você viu: as mesmas 3 opções ao avaliar (Review e detalhes) e no Editar do filme.
// Tocar de novo na opção marcada desmarca (não tem mais o "Não sei").
import { films } from '../lib/films';
import type { RatedFilm, Where } from '../lib/types';
import { lastCinema } from './TicketEditor';
import { Chip, ChipRow } from './ui/Chip';

const WHERE: [Where, string][] = [['cine', 'Cinema'], ['casa', 'Em casa'], ['outro', 'Outro lugar']];

export function WherePicker({ film }: { film: RatedFilm }) {
  const pick = (w: Where) => {
    film.w = film.w === w ? undefined : w;
    // Cinema: já começa com o último cinema usado, para o ingresso
    if (film.w === 'cine' && !film.tk) { const c = lastCinema(); if (c) film.tk = { cine: c }; }
    films.save();
  };
  return (
    <ChipRow label="Onde você viu" kind="radiogroup">
      {WHERE.map(([w, label]) => (
        <Chip key={w} kind="radio" on={film.w === w} onClick={() => pick(w)}>{label}</Chip>
      ))}
    </ChipRow>
  );
}
