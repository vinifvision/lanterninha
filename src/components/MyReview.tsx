// Sua review num cartão, no Editar do filme e na Nota pronta. Tocar abre o editor de review (o mesmo de sempre).
// Sem review, vira uma linha pequena "Escrever review", que abre o mesmo editor.
import type { RatedFilm } from '../lib/types';
import { nav } from '../nav';
import { ReviewIcon } from './icons';

export function MyReview({ film, filmKey }: { film: RatedFilm; filmKey: string }) {
  const open = () => nav.open({ k: 'editor', key: filmKey });
  const text = film.note?.trim();
  if (!text) {
    return (
      <button type="button" className="myrev empty" id="myrev" onClick={open}>
        <ReviewIcon />Escrever review
      </button>
    );
  }
  return (
    <button type="button" className="myrev" id="myrev" onClick={open} aria-label="Editar sua review">
      <span className="myrevtop"><span><ReviewIcon />Sua review</span><u>editar</u></span>
      <span className="myrevtxt">{text}</span>
    </button>
  );
}
