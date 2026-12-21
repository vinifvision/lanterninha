// Editar uma sessão de um filme avaliado (a última ou uma antiga): review, onde viu, ingresso (ou com quem viu) e data, sem refazer a avaliação.
// Trabalha numa cópia: nada é gravado até o "Pronto". "Fechar" (e o voltar) com mudanças avisa antes de descartar.
// Enquanto isso, as mudanças ficam como rascunho no aparelho, para não se perderem se o app fechar.
// Também é onde ficam "Mudar nota", "Refazer as perguntas", "Vi de novo" e "Apagar".
import { useEffect, useState } from 'react';
import { FixRating } from '../components/FixRating';
import { useArmed, useLeave } from '../components/hooks';
import { LeaveWarning, Overlay, OverlayHeader } from '../components/Overlay';
import { RatingChip } from '../components/RatingChip';
import { ReviewField, useReview } from '../components/ReviewField';
import { TicketEditor } from '../components/TicketEditor';
import { Card } from '../components/ui/Card';
import { WatchedWith } from '../components/WatchedWith';
import { WhenRow } from '../components/WhenRow';
import { WherePicker } from '../components/WherePicker';
import { cloud } from '../lib/cloud';
import { drafts, editDrafts } from '../lib/draft';
import { draftKey, films, fkey, isRated, nthTime, pastOf, sessionAt, useFilms } from '../lib/films';
import { monthYear } from '../lib/format';
import { sameSession, saveSession, sessionOf, type Session, type SessionPatch } from '../lib/session';
import { nav } from '../nav';

export function FilmEdit({ filmKey, no }: { filmKey: string; no?: number }) {
  const found = useFilms().find((h) => fkey(h) === filmKey);
  const owner = isRated(found) ? found : null;
  const last = owner ? pastOf(owner).length : 0;
  const num = Math.min(no ?? last, last);
  /** A sessão que está sendo editada: a última é o próprio filme */
  const film = owner && sessionAt(owner, num);
  const dkey = draftKey(filmKey, owner, num);
  const [saved] = useState<Session | null>(() => editDrafts.get(dkey));
  const [form, setForm] = useState<Session>(() => saved || sessionOf(film || {}));
  const review = useReview(dkey, film);
  const dirty = !!film && (!sameSession(form, sessionOf(film)) || review.dirty);
  const discard = () => { editDrafts.clear(dkey); review.discard(); };
  // "Mudar nota" abre a folha das estrelas por cima; o voltar fecha a folha antes do Editar
  const [fixing, setFixing] = useState(false);
  const [armed, close] = useLeave(dirty, discard, () => { if (!fixing) return false; setFixing(false); return true; });
  const [delArmed, press] = useArmed(4000);
  const [sesArmed, pressSes] = useArmed(4000);

  // Enquanto edita, a sincronização não traz nada da nuvem (não mexe na cópia nem é apagada por ela)
  useEffect(() => { cloud.setPaused(true); return () => cloud.setPaused(false); }, []);
  // Cada mudança vai para o rascunho; voltou a ficar igual ao salvo, o rascunho some
  useEffect(() => {
    if (!film) return;
    if (sameSession(form, sessionOf(film))) editDrafts.clear(dkey);
    else editDrafts.keep(dkey, form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  if (!owner || !film) return null;
  const set = (patch: SessionPatch) => setForm((f) => ({ ...f, ...patch }));
  /** Grava tudo de uma vez. Os convites do ingresso só saem aqui. */
  const commit = () => {
    if (!sameSession(form, sessionOf(film))) saveSession(film, { w: form.w, tk: form.tk, com: form.com, d: form.d });
    review.save();
    editDrafts.clear(dkey);
  };
  const done = () => { commit(); nav.close(); };
  // Mudar a nota ou avaliar de novo: o que foi ajeitado aqui é guardado antes
  const redo = (rewatch: boolean) => { commit(); nav.close(); nav.startQuiz(owner, { rewatch: rewatch ? owner : null, classic: owner.c, help: !rewatch }); };
  const remove = () => { if (!press()) return; films.remove(owner); drafts.clearFilm(filmKey); editDrafts.clearFilm(filmKey); nav.close(); nav.back(); };
  // Apagar uma sessão muda o número das outras: os rascunhos do filme somem para não caírem na sessão errada
  const removeSession = () => {
    if (!pressSes()) return;
    films.removeSession(owner, num);
    drafts.clearFilm(filmKey); editDrafts.clearFilm(filmKey);
    cloud.syncTags();
    nav.close();
  };

  return (
    <Overlay>
      <OverlayHeader left={<button id="fex" onClick={close}>{armed ? 'Descartar?' : 'Fechar'}</button>} title="Editar" right={<button className="ok" id="feok" onClick={done}>Pronto</button>} />
      <LeaveWarning show={armed} />
      <h2 className="feh">{owner.t}</h2>
      {last > 0 && <p className="fenth">{nthTime(owner, num)}{film.d && `, em ${monthYear(film.d)}`}</p>}
      {saved && <p className="fedraft">Suas mudanças sem "Pronto" foram guardadas.</p>}

      <div className="fesec">
        <label className="lbl" htmlFor="ferv">Sua review</label>
        <ReviewField id="ferv" review={review} />
      </div>

      <div className="fesec">
        <span className="lbl">Onde você viu</span>
        <WherePicker value={form} onChange={set} />
        {form.w === 'cine' ? <TicketEditor filmKey={filmKey} value={form} no={num} onChange={set} /> : <WatchedWith value={form} onChange={set} />}
        <Card className="detcard"><WhenRow value={form} onChange={set} /></Card>
      </div>

      <div className="felist">
        <button id="fest" onClick={() => setFixing(true)}><span><b>Mudar nota</b><small>Só as estrelas, o resto fica</small></span><RatingChip value={film.s} /></button>
        {num === last && (
          <>
            <button id="feco" onClick={() => redo(false)}><b>Refazer as perguntas</b><small>Responder o quiz de novo</small></button>
            <button id="fere" onClick={() => redo(true)}><b>Vi de novo</b><small>Avaliar de novo e guardar esta sessão</small></button>
          </>
        )}
        {last > 0 && (
          <button id="feses" className="del" onClick={removeSession}>
            <b>{sesArmed ? 'Apagar mesmo?' : 'Apagar esta sessão'}</b>
            <small>{sesArmed ? 'Toque de novo para confirmar' : num === last ? 'Volta a valer a nota da vez anterior' : last > 1 ? 'As outras continuam' : 'A outra continua'}</small>
          </button>
        )}
        {num === last && (
          <button id="fedel" className="del" onClick={remove}><b>{delArmed ? 'Apagar mesmo?' : 'Apagar dos meus filmes'}</b><small>{delArmed ? 'Toque de novo para confirmar' : last > 0 ? 'Tira o filme e todas as sessões' : 'Tira a nota, a review e o ingresso'}</small></button>
        )}
      </div>
      {fixing && <FixRating film={film} title={owner.t} onClose={() => setFixing(false)} />}
    </Overlay>
  );
}
