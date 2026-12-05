import type { ReactNode } from 'react';
import { fmt } from '../../lib/format';
import { Poster } from '../Poster';

/** Só os primeiros pôsteres entram com animação, para a rolagem não pesar. */
const ANIMATED = 16;

/** Grade de pôsteres. 3 colunas no geral; 4 onde cabem mais (ex.: diário). */
export function PosterGrid({ cols = 3, className = '', children }: { cols?: 3 | 4; className?: string; children: ReactNode }) {
  return <div className={`ui-pgrid c${cols} ${className}`.trim()}>{children}</div>;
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
  /** Selo no canto do pôster, ex.: o MineBadge (★ nota, ✓ ou Quero ver) */
  badge?: ReactNode;
  /** Ícone pequeno ao lado da nota, ex.: cinema ou review */
  extra?: ReactNode;
  /** Classe a mais para um jeito próprio da tela, ex.: "got" (já vi) na página da pessoa */
  className?: string;
}

/** Um pôster da grade: sempre 2:3, com a nota ou um texto curto embaixo. */
export function PosterCell({ img, title, onClick, note, label, index = 0, badge, extra, className = '' }: CellProps) {
  const anim = index < ANIMATED;
  const under = note != null ? `★ ${fmt(note)}` : label;
  return (
    <button
      type="button"
      className={['ui-pcell', anim && 'in', className].filter(Boolean).join(' ')}
      style={anim ? { animationDelay: `${index * 22}ms` } : undefined}
      onClick={onClick}
      aria-label={under ? `${title}, ${under}` : title}
    >
      <span className="ui-poster"><Poster img={img} title={title} />{badge}</span>
      {(under || extra) && <small className={note != null ? 'ui-note' : 'ui-note off'}>{under}{extra}</small>}
    </button>
  );
}

/** Pôsteres vazios enquanto a lista carrega: um brilho passa de um para o outro. */
export function PosterSkeleton({ n = 6 }: { n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <span className="ui-pcell sk" key={i} aria-hidden="true"><span className="ui-poster" /></span>
      ))}
    </>
  );
}
