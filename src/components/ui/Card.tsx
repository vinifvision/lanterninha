import type { ReactNode } from 'react';

interface Props {
  /** Quando tem clique, o cartão vira um botão e afunda de leve ao tocar */
  onClick?: () => void;
  /** m = respiro normal; l = mais respiro, para cartões de destaque */
  pad?: 'm' | 'l';
  /** Nome do cartão para leitores de tela, quando ele é um botão */
  label?: string;
  className?: string;
  children: ReactNode;
}

/** Cartão do Lanterninha: fundo Poltrona e cantos arredondados. */
export function Card({ onClick, pad = 'm', label, className = '', children }: Props) {
  const cls = `ui-card pad-${pad} ${className}`.trim();
  if (onClick) {
    return <button type="button" className={`${cls} tap`} onClick={onClick} aria-label={label}>{children}</button>;
  }
  return <div className={cls}>{children}</div>;
}
