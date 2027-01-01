// Review e detalhes: tudo opcional. A nota já está salva; aqui entram a review, onde viu e quem foi junto (a data fica nas estrelas).
// "Continuar" fica preso embaixo e sempre visível: leva para a Nota pronta.
import { useEffect } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Poster } from '../components/Poster';
import { RatingChip } from '../components/RatingChip';
import { ReviewField, useReview } from '../components/ReviewField';
import { TicketEditor } from '../components/TicketEditor';
import { WatchedWith } from '../components/WatchedWith';
import { WherePicker } from '../components/WherePicker';
import { draftKey, fkey, isRated, useFilms } from '../lib/films';
import { bandinha, opensYear } from '../lib/bandinha';
import { saveSession, type SessionPatch } from '../lib/session';
import type { Film, FilmInfo, RatedFilm } from '../lib/types';
import { nav } from '../nav';

interface Props { info: FilmInfo; filmKey: string; base: number; classic: boolean; rewatch: RatedFilm | null; replaced: Film | null; answers: number[] }

export function Details({ info, filmKey, base, classic, rewatch, replaced, answers }: Props) {
  const all = useFilms();
  const found = all.find((h) => fkey(h) === filmKey);
  const film = isRated(found) ? found : null;
  // A review e o rascunho ficam na mesma peça do editor de review
  const review = useReview(draftKey(filmKey, film), film);
  /** Mudar a nota: volta para as estrelas, já na nota salva. */
  const change = () => { review.save(); nav.replace({ k: 'quiz', info, classic, rewatch: null, direct: true, undo: { replaced } }); };

  // É o primeiro filme do ano? A bandinha já vai baixando, para a festa começar na hora
  useEffect(() => {
    if (!opensYear(all, filmKey) || !bandinha.due()) return;
    void import('../bandinha/Bandinha').then((m) => m.prepara(m.deitada())).catch(() => { /* sem internet: fica sem festa */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Voltar (a seta e o botão do Android) leva de volta para as estrelas
  useEffect(() => {
    nav.setBackHandler(() => { change(); return true; });
    return () => nav.setBackHandler(null);
  });

  if (!film) return null;
  // Aqui tudo grava na hora: a nota já está salva e a pessoa pode sair por qualquer caminho
  const set = (patch: SessionPatch) => saveSession(film, patch);
  const go = () => {
    review.save();
    nav.replace({ k: 'result', info, key: filmKey, base, classic, rewatch, replaced, answers });
  };

  return (
    <div className="screen det2">
      <p className="dettop">Tudo aqui é opcional</p>
      <div className="dethead">
        <span className="detp"><Poster img={info.img} title={info.t} size="w92" /></span>
        <div>
          <b>{info.t}</b>
          <button type="button" className="detnote" onClick={change} aria-label="Mudar a nota"><RatingChip value={film.s} />salva no seu diário<u>mudar</u></button>
        </div>
      </div>

      <label className="lbl2" htmlFor="rv2">Sua review</label>
      <ReviewField id="rv2" review={review} />

      <span className="lbl2">Onde você viu</span>
      <WherePicker value={film} onChange={set} />
      {film.w === 'cine' && (
        <Card className="detcard">
          <b>Quem foi com você?</b>
          <small>Vira um ingresso para vocês</small>
          <TicketEditor filmKey={filmKey} value={film} onChange={set} />
        </Card>
      )}
      {film.w !== 'cine' && <WatchedWith value={film} onChange={set} />}

      <div className="grow" />
      <div className="detbar">
        <Button block id="detsave" onClick={go}>Continuar</Button>
      </div>
    </div>
  );
}
