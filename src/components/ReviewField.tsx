// A caixa de review do app: a mesma ao avaliar (Review e detalhes), no Editar do filme e no editor de review (que o Compartilhar também abre).
// Guarda cada letra no rascunho (lib/draft): se o app fechar no meio, o texto volta.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { drafts } from '../lib/draft';
import { films } from '../lib/films';
import type { Film } from '../lib/types';
import { SpoilerSwitch } from './Spoiler';

export interface Review {
  text: string;
  setText: (v: string) => void;
  sp: boolean;
  setSp: (v: boolean) => void;
  /** O texto veio de um rascunho guardado */
  restored: boolean;
  /** Mudou algo em relação à review salva */
  dirty: boolean;
  /** Grava a review no filme e apaga o rascunho */
  save: () => void;
  /** Apaga o rascunho sem gravar */
  discard: () => void;
}

/** Estado da review de uma sessão: começa no rascunho (se houver) ou na review salva. `dkey` é a chave do rascunho (draftKey). */
export function useReview(dkey: string, film: Pick<Film, 'note' | 'sp' | 'nts'> | null): Review {
  const start = useRef({ note: film?.note || '', sp: !!film?.sp }).current;
  const [draft] = useState(() => drafts.get(dkey));
  const [text, setText] = useState(draft?.note ?? start.note);
  const [sp, setSp] = useState(draft?.sp ?? start.sp);
  useEffect(() => {
    if (film) drafts.keep(dkey, text, sp, film);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, sp]);

  const dirty = text.trim() !== start.note.trim() || (!!text.trim() && sp !== start.sp);
  const save = () => {
    if (!film) return;
    const v = text.trim() || undefined;
    const s = v && sp ? true : undefined;
    if (film.note !== v || film.sp !== s) {
      // Review nova (não havia texto) guarda a hora, que acende o anel dos amigos. Mexer num texto que já existia não acende.
      if (!v) film.nts = undefined;
      else if (!film.note) film.nts = Date.now();
      film.note = v; film.sp = s;
      films.save();
    }
    drafts.clear(dkey);
  };
  return { text, setText, sp, setSp, restored: !!draft, dirty, save, discard: () => drafts.clear(dkey) };
}

interface Props {
  id: string;
  review: Review;
  /** A caixa cresce com o texto e ocupa boa parte da tela (editor em tela cheia) */
  grow?: boolean;
  /** Já abre com o teclado */
  autoFocus?: boolean;
}

export function ReviewField({ id, review, grow, autoFocus }: Props) {
  const { text, setText, sp, setSp, restored } = review;
  const area = useRef<HTMLTextAreaElement>(null);

  // No editor em tela cheia, a caixa cresce junto com o texto, sem a tela pular
  useLayoutEffect(() => {
    const t = area.current;
    if (!grow || !t) return;
    const scroller = t.closest('.ov');
    const y = scroller?.scrollTop || 0;
    t.style.height = 'auto';
    t.style.height = Math.max(t.scrollHeight, window.innerHeight * 0.4) + 'px';
    if (scroller) scroller.scrollTop = y;
  }, [text, grow]);
  // Espera a tela terminar de entrar antes de abrir o teclado
  useEffect(() => {
    if (!autoFocus) return;
    const t0 = setTimeout(() => { const t = area.current; if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 320);
    return () => clearTimeout(t0);
  }, [autoFocus]);

  const long = text.length > 4000;
  return (
    <>
      <div className="revbox">
        <textarea ref={area} id={id} maxLength={5000} aria-label="Sua review" placeholder="Escreva o que achou do filme" value={text} onChange={(e) => setText(e.target.value)} />
        {(restored || long) && (
          <div className="revfoot">
            <span>{restored ? 'Rascunho guardado' : ''}</span>
            {long && <span id="rn">{text.length} / 5000</span>}
          </div>
        )}
      </div>
      {text.trim() && <SpoilerSwitch on={sp} onChange={setSp} />}
    </>
  );
}
