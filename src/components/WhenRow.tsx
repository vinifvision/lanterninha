// "Quando você viu?": a data da sessão, na mesma linha discreta do "Com quem você viu?" (WatchedWith).
// Tocar abre o calendário do aparelho; o ✕ tira a data de quem não lembra. Não grava sozinha: avisa a tela pelo onChange.
import { fd, pastDate, today } from '../lib/format';
import type { Session, SessionPatch } from '../lib/session';

/** O `max` só esconde os dias futuros no calendário; quem digita passa por `pastDate`. */
export function WhenRow({ value, onChange }: { value: Session; onChange: (patch: SessionPatch) => void }) {
  const set = (d: string | undefined) => onChange({ d: pastDate(d) });
  return (
    <div className="wwith wday">
      <div className="wwrow">
        <svg className="wwico" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14.5" rx="3" /><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4" /></svg>
        <span className="wwtxt">Quando você viu?</span>
        <em className={value.d ? 'on' : ''}>{!value.d ? '+ Data' : value.d === today() ? 'Hoje' : fd(value.d)}</em>
        {/* O campo de verdade cobre a linha, invisível: assim o toque em qualquer ponto abre o calendário */}
        <input
          type="date" aria-label="Quando você viu" value={value.d || ''} max={today()} onChange={(e) => set(e.target.value)}
          onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* o aparelho abre sozinho */ } }}
        />
        {value.d && (
          <button type="button" className="wdno" aria-label="Não lembro a data" title="Não lembro a data" onClick={() => set(undefined)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" /></svg>
          </button>
        )}
      </div>
    </div>
  );
}
