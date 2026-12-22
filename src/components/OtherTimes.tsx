// "Da outra vez": as sessões antigas de um filme revisto, recolhidas embaixo da review mais nova (sua ou de um amigo).
// Tocar abre o texto daquela vez. Sessão sem review mostra só a nota, sem toque.
// Com `onEdit` (o cartão da página do filme), toda sessão abre, mostra quando e onde foi e tem o seu Editar.
import { useState, type ReactNode } from 'react';
import { nthTime, pastOf } from '../lib/films';
import { dayMonth, fmt, monthYear } from '../lib/format';
import { sfx } from '../lib/sfx';
import type { Film, PastSession, Where } from '../lib/types';
import { AgainIcon } from './icons';
import { SpoilerText } from './Spoiler';

interface Props {
  film: Film;
  /** Esconde as reviews com spoiler (a pessoa ainda não viu o filme) */
  hide: boolean;
  /** Número da sessão que já vem aberta */
  openNo?: number;
  /** Editar uma sessão, pelo número. Só nas suas */
  onEdit?: (no: number) => void;
}

const PLACE: Record<Where, string> = { cine: 'no cinema', casa: 'em casa', outro: 'em outro lugar' };
/** "14 mar 2024, no cinema" */
const whenWhere = (x: PastSession) => [x.d && dayMonth(x.d), x.w && PLACE[x.w]].filter(Boolean).join(', ');

export function OtherTimes({ film, hide, openNo, onEdit }: Props) {
  const past = pastOf(film);
  if (!past.length) return null;
  const one = past.length === 1;
  const rows = past.map((x, i) => {
    const no = past.length - 1 - i;
    const name = one ? 'Da outra vez' : nthTime(film, no);
    if (onEdit) {
      return (
        <Fold key={no} head={<>{one && <AgainIcon />}<span>{name}</span><i>★ {fmt(x.s)}</i></>}>
          {x.note && <p className="txt">{x.note}</p>}
          <p className="rvoldf">
            <small>{whenWhere(x) || (x.note ? 'Sem data' : 'Só a nota ficou guardada')}</small>
            <button type="button" onClick={() => onEdit(no)}>Editar</button>
          </p>
        </Fold>
      );
    }
    const head = <><span>{x.d ? `${name}, em ${monthYear(x.d)}` : name}</span><i>★ {fmt(x.s)}</i></>;
    if (!x.note) return <div key={no} className="rvold"><div className="rvoldh">{head}</div></div>;
    return <Fold key={no} head={head} start={no === openNo}><SpoilerText text={x.note} hide={!!x.sp && hide} /></Fold>;
  });
  return (
    <div className="rvolds">
      {/* No cartão da página do filme, várias vezes viram uma linha só, para ele ter sempre o mesmo tamanho */}
      {onEdit && !one ? <Fold head={<><AgainIcon /><span>Outras {past.length} vezes</span></>}>{rows}</Fold> : rows}
    </div>
  );
}

/** Uma linha que abre suave até a altura do conteúdo. */
function Fold({ head, start = false, children }: { head: ReactNode; start?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(start);
  return (
    <div className={`rvold${open ? ' open' : ''}`}>
      <button type="button" className="rvoldh" aria-expanded={open} onClick={() => { sfx.tap(); setOpen(!open); }}>
        {head}
        <svg className="rvarrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div className="rvoldb"><div>{children}</div></div>
    </div>
  );
}
