// "Da outra vez": as sessões antigas de um filme revisto, recolhidas embaixo da review mais nova (sua ou de um amigo).
// Tocar abre o texto daquela vez. Sessão sem review mostra só a nota, sem toque.
import { useState } from 'react';
import { nthTime, pastOf } from '../lib/films';
import { fmt, monthYear } from '../lib/format';
import { sfx } from '../lib/sfx';
import type { Film, PastSession } from '../lib/types';
import { SpoilerText } from './Spoiler';

interface Props {
  film: Film;
  /** Esconde as reviews com spoiler (a pessoa ainda não viu o filme) */
  hide: boolean;
  /** Número da sessão que já vem aberta */
  openNo?: number;
}

export function OtherTimes({ film, hide, openNo }: Props) {
  const past = pastOf(film);
  if (!past.length) return null;
  return (
    <div className="rvolds">
      {past.map((x, i) => {
        const no = past.length - 1 - i;
        const name = past.length === 1 ? 'Da outra vez' : nthTime(film, no);
        return <OtherTime key={no} x={x} title={x.d ? `${name}, em ${monthYear(x.d)}` : name} hide={hide} start={no === openNo} />;
      })}
    </div>
  );
}

function OtherTime({ x, title, hide, start }: { x: PastSession; title: string; hide: boolean; start: boolean }) {
  const [open, setOpen] = useState(start);
  const head = <><span>{title}</span><i>★ {fmt(x.s)}</i></>;
  if (!x.note) return <div className="rvold"><div className="rvoldh">{head}</div></div>;
  return (
    <div className={`rvold${open ? ' open' : ''}`}>
      <button type="button" className="rvoldh" aria-expanded={open} onClick={() => { sfx.tap(); setOpen(!open); }}>
        {head}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div className="rvoldb"><div><SpoilerText text={x.note} hide={!!x.sp && hide} /></div></div>
    </div>
  );
}
