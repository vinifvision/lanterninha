import type { ReactNode } from 'react';
import { fmt } from '../../lib/format';
import { ReviewIcon } from '../icons';
import { Poster } from '../Poster';
import { SeenMark } from '../SeenMark';

interface Props {
  img?: string;
  title: string;
  onClick: () => void;
  /** Linha de baixo, ex.: ano ou direção */
  sub?: ReactNode;
  /** Nota: aparece "★ 4,5" */
  note?: number | null;
  /** Texto no lugar da nota, ex.: "Quero ver" */
  label?: string;
  /** Viu e não deu nota: o ✓ de "Já vi" no lugar da nota */
  seen?: boolean;
  /** Tem review: o símbolo aparece ao lado da nota */
  review?: boolean;
  /** Algo antes do pôster, ex.: o dia no diário */
  lead?: ReactNode;
  /** Algo no fim da linha, ex.: "Quero ver" ou uma seta */
  trail?: ReactNode;
  /** Começo da review, numa linha só (só onde há largura: o Diário no computador) */
  quote?: string;
  /** No lugar do pôster, ex.: foto de pessoa ou logo de produtora */
  pic?: ReactNode;
}

/** Linha de filme: pôster pequeno, nome na serifada e a nota pequena. */
export function FilmRow({ img, title, onClick, sub, note, label, seen, review, lead, trail, pic, quote }: Props) {
  const mark = note != null ? `★ ${fmt(note)}` : seen ? <SeenMark /> : label;
  return (
    <button type="button" className="ui-frow" onClick={onClick}>
      {lead}
      {pic ?? <span className="ui-poster sm"><Poster img={img} title={title} size="w92" /></span>}
      <span className="ui-frtxt">
        <b>{title}</b>
        {quote && <q>{quote}</q>}
        {(mark || sub || review) && (
          <span>
            {mark && <em className={note != null ? 'ui-note' : 'ui-note off'}>{mark}</em>}
            {review && <ReviewIcon />}
            {sub && <small>{sub}</small>}
          </span>
        )}
      </span>
      {trail}
    </button>
  );
}
