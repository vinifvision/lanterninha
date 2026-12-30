// Peças da votação: ícones, foto da pessoa e o envelope aberto. Medidas e desenhos do Main.dc.html.
import { useId, useState } from 'react';
import { posterUrl } from '../lib/api';

const LINE = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const BackIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="2.2" {...LINE}><path d="M15 5l-7 7 7 7" /></svg>;
export const GoIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" strokeWidth="2.2" {...LINE}><path d="M9 5l7 7-7 7" /></svg>;
export const FindIcon = () => <svg width="20" height="20" viewBox="0 0 24 24" strokeWidth="2" {...LINE}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>;

/** Foto da pessoa no TMDB. Sem foto, as iniciais. */
export function Face({ name, photo, big }: { name: string; photo: string; big?: boolean }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) return <img src={posterUrl(photo, big ? 'h632' : 'w185')} alt="" loading="lazy" onError={() => setBroken(true)} />;
  const parts = name.split(/\s+/).filter(Boolean);
  return <span className="vtini" aria-hidden="true">{(parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')}</span>;
}

/** Quem está na opção. Dupla de direção: meia foto de cada. */
export function Faces({ who, big }: { who: { name: string; photo: string; photo2?: string }; big?: boolean }) {
  if (who.photo2 === undefined) return <Face name={who.name} photo={who.photo} big={big} />;
  const [first, second] = who.name.split(/, | e /);
  return <span className="vtduo"><Face name={first} photo={who.photo} big={big} /><Face name={second} photo={who.photo2} big={big} /></span>;
}

/** O envelope aberto, esperando os votos. (O fechado, do Início, é o components/Envelope.) */
export function OpenEnvelope() {
  const id = useId().replace(/:/g, '');
  return (
    <div className="vtenv" aria-hidden="true"><div>
      <svg viewBox="0 0 300 204" width="300" height="204"><rect width="300" height="204" rx="16" fill="#4a0a10" /></svg>
      <div className="vtaba">
        <svg viewBox="0 0 300 140" width="300" height="140">
          <path d="M0 14 Q0 0 14 0 H286 Q300 0 300 14 L164 122 Q150 133 136 122Z" fill={`url(#${id}a)`} />
          <path d="M10 13 L141 116 Q150 123 159 116 L290 13" fill="none" stroke="#f2c97f" strokeWidth="1.4" />
          <path d="M14 9 L141 108 Q150 115 159 108 L286 9Z" fill="#f2c97f" />
        </svg>
      </div>
      <svg className="vtfrente" viewBox="0 0 300 204" width="300" height="204">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8272f" /><stop offset="1" stopColor="#8a1820" /></linearGradient>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dc3f46" /><stop offset="1" stopColor="#b8272f" /></linearGradient>
        </defs>
        <path d="M0 12 L150 120 L300 12 V188 Q300 204 284 204 H16 Q0 204 0 188Z" fill={`url(#${id}f)`} />
        <path d="M6 198 L122 100 M294 198 L178 100" stroke="#6d1118" strokeWidth="1.5" />
        <path d="M8 24 V184 Q8 196 20 196 H280 Q292 196 292 184 V24" fill="none" stroke="#f2c97f" strokeOpacity=".55" strokeWidth="1.2" />
      </svg>
    </div></div>
  );
}
