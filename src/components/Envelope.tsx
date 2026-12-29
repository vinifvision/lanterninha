// O envelope do Lanterninha de Ouro, fechado, com a logo no lacre. Só enfeite: leitores de tela pulam.
import { useId } from 'react';

export function Envelope({ className = '' }: { className?: string }) {
  // Cada envelope na tela precisa dos próprios ids de degradê
  const id = useId().replace(/:/g, '');
  return (
    <svg className={`envelope ${className}`.trim()} viewBox="0 0 300 204" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b8272f" /><stop offset="1" stopColor="#8a1820" /></linearGradient>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dc3f46" /><stop offset="1" stopColor="#b8272f" /></linearGradient>
        <clipPath id={`${id}l`}><circle r="34" /></clipPath>
      </defs>
      {/* Corpo e dobras */}
      <rect width="300" height="204" rx="16" fill="#6d1118" />
      <path d="M0 12 L150 120 L300 12 V188 Q300 204 284 204 H16 Q0 204 0 188Z" fill={`url(#${id}f)`} />
      <path d="M6 198 L122 100 M294 198 L178 100" stroke="#6d1118" strokeWidth="1.5" />
      <path d="M8 24 V184 Q8 196 20 196 H280 Q292 196 292 184 V24" fill="none" stroke="#f2c97f" strokeOpacity=".55" strokeWidth="1.2" />
      {/* Aba, com o fio dourado */}
      <path d="M0 14 Q0 0 14 0 H286 Q300 0 300 14 L164 122 Q150 133 136 122Z" fill={`url(#${id}a)`} />
      <path d="M10 13 L141 116 Q150 123 159 116 L290 13" fill="none" stroke="#f2c97f" strokeWidth="1.4" />
      {/* Lacre */}
      <g transform="translate(150 122)">
        <circle r="34" fill="#f2c97f" />
        <circle r="30" fill="#131116" />
        <path d="M-13 13 L2 -20 L12 -13Z" fill="#e8494f" />
        <path d="M-13 13 L13 -11 L20 0Z" fill="#f2c97f" />
        <path d="M-13 13 L21 2 L23 13Z" fill="#fbf3e2" />
        <circle cx="-13" cy="13" r="6.5" fill="#fbf3e2" />
        <circle cx="-13" cy="13" r="2.7" fill="#131116" />
        <g clipPath={`url(#${id}l)`}><path className="envshine" d="M-8 -40 H10 L-2 40 H-20Z" fill="#fff" /></g>
      </g>
    </svg>
  );
}
