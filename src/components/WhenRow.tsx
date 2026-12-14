import { pastDate, today } from '../lib/format';
import type { Session, SessionPatch } from '../lib/session';

/** Linha "Visto em", com a opção de dizer que não lembra a data. Não grava sozinha: avisa a tela pelo onChange.
 *  O `max` só esconde os dias futuros no calendário; quem digita passa por `pastDate`. */
export function WhenRow({ value, onChange }: { value: Session; onChange: (patch: SessionPatch) => void }) {
  const set = (d: string | undefined) => onChange({ d: pastDate(d) });
  return (
    <>
      <div className="when">
        Visto em
        <input type="date" value={value.d || ''} max={today()} onChange={(e) => set(e.target.value)} />
      </div>
      {value.d && <button className="nodate" onClick={() => set(undefined)}>Não lembro a data</button>}
    </>
  );
}
