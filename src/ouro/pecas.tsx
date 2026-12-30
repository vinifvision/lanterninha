// Peças da votação: ícones, foto da pessoa, o pôster que voa e o envelope. Medidas e desenhos do Main.dc.html.
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { posterUrl } from '../lib/api';
import { usePlayerOn } from '../lib/player';
import { OURO_INFO } from '../lib/ouro';
import { som } from './som';
import { END } from './useVotar';
import { sealing, type From, type Votacao } from './useCenas';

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

/** Liga e desliga o som. O aparelho lembra da escolha. */
export function SoundButton() {
  const on = usePlayerOn(som);
  return (
    <button className="vtsound" aria-label={on ? 'Desligar o som' : 'Ligar o som'} onClick={() => som.toggle()}>
      <svg width="19" height="19" viewBox="0 0 24 24" strokeWidth="2" {...LINE}>
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
        <path d={on ? 'M15.5 9a4.2 4.2 0 0 1 0 6 M18 6.5a7.8 7.8 0 0 1 0 11' : 'M16 9.5l5 5 M21 9.5l-5 5'} />
      </svg>
    </button>
  );
}

/** Foto grande por cima da pequena. A pequena já está na tela, na lista: assim nada voa vazio enquanto a grande baixa. */
export const Photo = ({ small, big }: { small: ReactNode; big: ReactNode }) => <span className="vtphoto"><span aria-hidden="true">{small}</span><span>{big}</span></span>;

/** O escolhido voa da lista até a luz, e uma onda dourada sai dele quando chega. Sem `n`, já nasce no lugar. */
export function Flight({ n, from, children }: { n: number; from: From | null; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current, target = el?.querySelector<HTMLElement>('.vtposter, .vtface'), stage = el?.parentElement;
    if (!n || !el || !target || !stage) return;
    const r = stage.getBoundingClientRect(), k = r.width / stage.offsetWidth;
    if (!from || !k) return;
    // Onde a foto está em relação ao meio do palco, que é o ponto em volta do qual o conjunto encolhe
    const px = target.offsetLeft + target.offsetWidth / 2 - stage.offsetWidth / 2, py = target.offsetTop + target.offsetHeight / 2 - stage.offsetHeight / 2;
    const s = from.w / k / target.offsetWidth;
    el.style.setProperty('--x', `${(from.x - r.left - r.width / 2) / k - s * px}px`);
    el.style.setProperty('--y', `${(from.y - r.top - r.height / 2) / k - s * py}px`);
    el.style.setProperty('--s', String(s));
  }, [n, from]);
  return <div className="vtfly" ref={box} data-fly={n > 0 || undefined}>{children}</div>;
}

const TILT = [-2.2, 1.6, -0.8, 2.4, -1.6, 0.6];

/** O envelope aberto da votação: espera na abertura, sobe para receber cada voto, desce com ele e, no envio, é lacrado e some pela cortina. (O fechado, do Início, é o components/Envelope.) */
export function VoteEnvelope({ v, intro }: { v: Votacao; intro: boolean }) {
  const id = useId().replace(/:/g, '');
  const s = v.scene, f = sealing(s);
  const place = intro && s !== 'i1' ? 'intro' : s === 'g1' || s === 'g2' || s === 'g3' ? 'up' : f >= 1 && f < 6 ? 'center' : f >= 6 || v.step === END ? 'gone' : 'down';
  const name = v.vote ? v.vote.person?.name ?? v.vote.film.t : '';
  return (
    <div className="vtenv" data-place={place} data-scene={s ?? undefined} data-side={v.voting || undefined} data-shut={f >= 3 || undefined} aria-hidden="true"><div>
      <svg viewBox="0 0 300 204" width="300" height="204"><rect width="300" height="204" rx="16" fill="#4a0a10" /></svg>
      <div className="vtaba">
        <svg viewBox="0 0 300 140" width="300" height="140">
          <path d="M0 14 Q0 0 14 0 H286 Q300 0 300 14 L164 122 Q150 133 136 122Z" fill={`url(#${id}a)`} />
          <path d="M10 13 L141 116 Q150 123 159 116 L290 13" fill="none" stroke="#f2c97f" strokeWidth="1.4" />
          <path className="vtlining" d="M14 9 L141 108 Q150 115 159 108 L286 9Z" fill="#f2c97f" />
        </svg>
      </div>
      {Array.from({ length: v.papers }, (_, i) => <i key={i} className="vtpaper" style={{ top: f >= 2 ? 48 : 16 - 7 * (v.papers - i), transform: `rotate(${TILT[i]}deg)` }} />)}
      {(s === 'g0' || s === 'g1' || s === 'g2') && (
        <div className="vtslip"><div>
          <small>{OURO_INFO[v.cat].name}</small>
          <b data-size={name.length > 40 ? 'xs' : name.length > 26 ? 's' : undefined}>{name}</b>
        </div></div>
      )}
      <svg className="vtfrente" viewBox="0 0 300 204" width="300" height="204">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8272f" /><stop offset="1" stopColor="#8a1820" /></linearGradient>
          <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dc3f46" /><stop offset="1" stopColor="#b8272f" /></linearGradient>
        </defs>
        <path d="M0 12 L150 120 L300 12 V188 Q300 204 284 204 H16 Q0 204 0 188Z" fill={`url(#${id}f)`} />
        <path d="M6 198 L122 100 M294 198 L178 100" stroke="#6d1118" strokeWidth="1.5" />
        <path d="M8 24 V184 Q8 196 20 196 H280 Q292 196 292 184 V24" fill="none" stroke="#f2c97f" strokeOpacity=".55" strokeWidth="1.2" />
      </svg>
      {f >= 4 && (
        <div className="vtseal">
          <i />
          <svg viewBox="-44 -44 88 88" width="88" height="88">
            <circle r="34" fill="#f2c97f" />
            <circle r="30" fill="#131116" />
            <path d="M-13 13 L2 -20 L12 -13Z" fill="#e8494f" />
            <path d="M-13 13 L13 -11 L20 0Z" fill="#f2c97f" />
            <path d="M-13 13 L21 2 L23 13Z" fill="#fbf3e2" />
            <circle cx="-13" cy="13" r="6.5" fill="#fbf3e2" />
            <circle cx="-13" cy="13" r="2.7" fill="#131116" />
          </svg>
        </div>
      )}
    </div></div>
  );
}
