// Tela de escrever a review: espaço grande e sem distração. Usa a mesma caixa de Review e detalhes (ReviewField).
import { useLeave } from '../components/hooks';
import { LeaveWarning, Overlay, OverlayHeader } from '../components/Overlay';
import { Poster } from '../components/Poster';
import { RatingChip } from '../components/RatingChip';
import { ReviewField, useReview } from '../components/ReviewField';
import { draftKey, fkey, isRated, useFilms } from '../lib/films';
import { nav } from '../nav';

export function ReviewEditor({ filmKey }: { filmKey: string }) {
  const found = useFilms().find((h) => fkey(h) === filmKey);
  const film = isRated(found) ? found : null;
  const review = useReview(draftKey(filmKey, film), film);
  const [armed, cancel] = useLeave(review.dirty, review.discard);

  if (!film) return null;
  const save = () => { review.save(); nav.close(); };

  return (
    <Overlay className="red">
      <OverlayHeader left={<button id="rc" onClick={cancel}>{armed ? 'Descartar?' : 'Cancelar'}</button>} title="Sua review" right={<button className="ok okpill" id="rs" onClick={save}>Salvar</button>} />
      <LeaveWarning show={armed} />
      <div className="dethead redhead">
        <span className="detp"><Poster img={film.img} title={film.t} size="w92" /></span>
        <div><b>{film.t}</b><RatingChip value={film.s} /></div>
      </div>
      <ReviewField id="rt" review={review} grow autoFocus />
    </Overlay>
  );
}
