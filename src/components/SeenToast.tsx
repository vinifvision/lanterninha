// "Marcado como visto", com o botão "Dar nota". Aparece embaixo, por cima de qualquer tela, e some sozinho.
// Some antes se a pessoa desmarcar o filme ou der a nota.
import { useEffect, useState } from 'react';
import { fkey, useFilms } from '../lib/films';
import { looksClassic } from '../lib/quiz';
import { seenToast, useSeenToast, type SeenNotice } from '../lib/seenToast';
import { sfx } from '../lib/sfx';
import { nav } from '../nav';
import { CheckIcon } from './icons';

const STAY = 3000; // quanto tempo fica na tela
const LEAVE = 240; // a animação de saída

export function SeenToast() {
  const cur = useSeenToast();
  return <div className="seentw" role="status">{cur && <Toast key={cur.n} cur={cur} />}</div>;
}

function Toast({ cur: { info } }: { cur: SeenNotice }) {
  const still = useFilms().some((h) => fkey(h) === fkey(info) && h.st === 'seen');
  const [out, setOut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOut(true), STAY);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!still) { seenToast.hide(); return; }
    if (!out) return;
    const t = setTimeout(() => seenToast.hide(), LEAVE);
    return () => clearTimeout(t);
  }, [out, still]);
  const rate = () => { sfx.tap(); seenToast.hide(); nav.startQuiz(info, { classic: looksClassic(info.y) }); };
  return (
    <div className={`seent${out ? ' out' : ''}`}>
      <span><CheckIcon />Marcado como visto</span>
      <button type="button" id="seenrate" onClick={rate}>Dar nota</button>
    </div>
  );
}
