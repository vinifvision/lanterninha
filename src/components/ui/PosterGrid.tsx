import type { ReactNode } from 'react';
import { fmt } from '../../lib/format';
import { ReviewIcon } from '../icons';
import { Poster } from '../Poster';
import { SeenMark } from '../SeenMark';
import { TapCard, TapLink } from './Links';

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
  /** Texto no lugar da nota, ex.: "Quero ver" */
  label?: string;
  /** Viu e não deu nota: o ✓ de "Já vi" no lugar da nota */
  seen?: boolean;
  /** Posição na grade, para a animação de entrada em cascata */
  index?: number;
  /** Selo no canto do pôster, ex.: o MineBadge (★ nota, ✓ ou Quero ver) */
  badge?: ReactNode;
  /** Ícone pequeno ao lado da nota, ex.: cinema */
  extra?: ReactNode;
  /** Tem review: o símbolo aparece ao lado da nota */
  review?: boolean;
  /** Com isto, tocar no símbolo abre a review (o resto do pôster continua abrindo o filme) */
  onReview?: () => void;
  /** Classe a mais para um jeito próprio da tela, ex.: "got" (já vi) na página da pessoa */
  className?: string;
}

/** Um pôster da grade: sempre 2:3, com a nota ou um texto curto embaixo. */
export function PosterCell({ img, title, onClick, note, label, seen, index = 0, badge, extra, review, onReview, className = '' }: CellProps) {
  const anim = index < ANIMATED;
  const check = !!seen && note == null;
  const under = note != null ? `★ ${fmt(note)}` : check ? 'Já vi' : label;
  const name = under ? `${title}, ${under}` : title;
  const cls = ['ui-pcell', anim && 'in', className].filter(Boolean).join(' ');
  const body = (
    <>
      <span className="ui-poster"><Poster img={img} title={title} />{badge}</span>
      {(under || extra || review) && (
        <small className={note != null ? 'ui-note' : 'ui-note off'}>
          {check ? <SeenMark /> : under}{extra}
          {review && (onReview ? <TapLink label={`Ler a review de ${title}`} onOpen={onReview}><ReviewIcon /></TapLink> : <ReviewIcon />)}
        </small>
      )}
    </>
  );
  if (review && onReview) return <TapCard className={cls} label={name} onClick={onClick}>{body}</TapCard>;
  return (
    <button
      type="button"
      className={cls}
      style={anim ? { animationDelay: `${index * 22}ms` } : undefined}
      onClick={onClick}
      aria-label={name}
    >
      {body}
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
