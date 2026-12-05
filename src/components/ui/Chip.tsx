import type { ReactNode } from 'react';

interface RowProps {
  /** Nome da fileira para leitores de tela, ex.: "Seções do início" */
  label: string;
  /** tablist = troca o que aparece embaixo; radiogroup = escolhe uma opção; group = filtros que ligam e desligam */
  kind?: 'tablist' | 'radiogroup' | 'group';
  className?: string;
  children: ReactNode;
}

/** Fileira de chips: uma linha só, arrasta para o lado e esmaece na borda direita. */
export function ChipRow({ label, kind = 'tablist', className = '', children }: RowProps) {
  return (
    <div className={`ui-chips ${className}`.trim()} role={kind} aria-label={label}>
      {children}
    </div>
  );
}

interface ChipProps {
  /** Chip escolhido */
  on: boolean;
  onClick: () => void;
  /** tab ou radio, igual ao kind da fileira; toggle = filtro que liga e desliga (fileira group) */
  kind?: 'tab' | 'radio' | 'toggle';
  /** Bolinha vermelha: tem algo novo que você ainda não viu */
  dot?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

/** Chip do Lanterninha. Use sempre dentro de uma ChipRow. */
export function Chip({ on, onClick, kind = 'tab', dot, disabled, children }: ChipProps) {
  const state = kind === 'tab' ? { 'aria-selected': on } : kind === 'radio' ? { 'aria-checked': on } : { 'aria-pressed': on };
  return (
    <button type="button" role={kind === 'toggle' ? undefined : kind} {...state} className={on ? 'ui-chip on' : 'ui-chip'} disabled={disabled} onClick={onClick}>
      {children}
      {dot && <i className="ui-dot" aria-label="Novidades" />}
    </button>
  );
}
