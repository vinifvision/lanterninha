import type { ReactNode } from 'react';
import { fmt } from '../../lib/format';
import { Poster } from '../Poster';

/** Só os primeiros pôsteres entram com animação, para a rolagem não pesar. */
const ANIMATED = 16;

/** Grade de pôsteres. 3 colunas no geral; 4 onde cabem mais (ex.: diário). */
export function PosterGrid({ cols = 3, children }: { cols?: 3 | 4; children: ReactNode }) {
  return <div className={`ui-pgrid c${cols}`}>{children}</div>;
}

interface CellProps {
  img?: string;
  title: string;
  onClick: () => void;
  /** Nota: aparece "★ 4,5" embaixo do pôster */
  note?: number | null;
  /** Texto no lugar da nota, ex.: "Já vi" ou "Quero ver" */
  label?: string;
  /** Posição na grade, para a animação de entrada em cascata */
  index?: number;
}

/** Um pôster da grade: sempre 2:3, com a nota ou um texto curto embaixo. */
export function PosterCell({ img, title, onClick, note, label, index = 0 }: CellProps) {
  const anim = index < ANIMATED;
  const under = note != null ? `★ ${fmt(note)}` : label;
  return (
    <button
      type="button"
      className={anim ? 'ui-pcell in' : 'ui-pcell'}
      style={anim ? { animationDelay: `${index * 22}ms` } : undefined}
      onClick={onClick}
      aria-label={under ? `${title}, ${under}` : title}
    >
      <span className="ui-poster"><Poster img={img} title={title} /></span>
      {under && <small className={note != null ? 'ui-note' : 'ui-note off'}>{under}</small>}
    </button>
  );
}
