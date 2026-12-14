// Editar um filme avaliado: review, onde viu, ingresso (ou com quem viu) e data, sem refazer a avaliação.
// Também é onde ficam "Mudar nota", "Refazer as perguntas", "Reassisti" e "Apagar".
import { useArmed } from '../components/hooks';
import { MyReview } from '../components/MyReview';
import { Overlay, OverlayHeader } from '../components/Overlay';
import { RatingChip } from '../components/RatingChip';
import { Card } from '../components/ui/Card';
import { TicketEditor } from '../components/TicketEditor';
import { WatchedWith } from '../components/WatchedWith';
import { WhenRow } from '../components/WhenRow';
import { WherePicker } from '../components/WherePicker';
import { drafts } from '../lib/draft';
import { films, fkey, isRated, useFilms } from '../lib/films';
import { saveSession, type SessionPatch } from '../lib/session';
import { nav } from '../nav';

export function FilmEdit({ filmKey }: { filmKey: string }) {
  const found = useFilms().find((h) => fkey(h) === filmKey);
  const film = isRated(found) ? found : null;
  const [armed, press] = useArmed(4000);
  if (!film) return null;

  // Por enquanto grava na hora (como sempre foi). Na Parte 4c passa a gravar só no "Pronto".
  const set = (patch: SessionPatch) => saveSession(film, patch);
  const redo = (rewatch: boolean) => { nav.close(); nav.startQuiz(film, { rewatch: rewatch ? film : null, classic: film.c, help: !rewatch }); };
  const remove = () => { if (!press()) return; films.remove(film); drafts.clear(filmKey); nav.close(); nav.back(); };

  return (
    <Overlay>
      <OverlayHeader left={<button id="fex" onClick={() => nav.close()}>Fechar</button>} title="Editar" right={<button className="ok" id="feok" onClick={() => nav.close()}>Pronto</button>} />
      <h2 className="feh">{film.t}</h2>

      <div className="fesec">
        <MyReview film={film} filmKey={filmKey} />
      </div>

      <div className="fesec">
        <span className="lbl">Onde você viu</span>
        <WherePicker value={film} onChange={set} />
        {film.w === 'cine' ? <TicketEditor filmKey={filmKey} value={film} onChange={set} /> : <WatchedWith value={film} onChange={set} />}
        <Card className="detcard"><WhenRow value={film} onChange={set} /></Card>
      </div>

      <div className="felist">
        <button id="fest" onClick={() => { nav.close(); nav.startQuiz(film, { classic: film.c, direct: true }); }}><span><b>Mudar nota</b><small>Escolher a nota direto nas estrelas</small></span><RatingChip value={film.s} /></button>
        <button id="feco" onClick={() => redo(false)}><b>Refazer as perguntas</b><small>Responder o quiz de novo</small></button>
        <button id="fere" onClick={() => redo(true)}><b>Reassisti</b><small>Avaliar de novo e guardar a nota anterior</small></button>
        <button id="fedel" className="del" onClick={remove}><b>{armed ? 'Apagar mesmo?' : 'Apagar dos meus filmes'}</b><small>{armed ? 'Toque de novo para confirmar' : 'Tira a nota, a review e o ingresso'}</small></button>
      </div>
    </Overlay>
  );
}
