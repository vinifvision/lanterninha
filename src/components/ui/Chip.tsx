import type { ReactNode } from 'react';

interface RowProps {
  /** Nome da fileira para leitores de tela, ex.: "Seções do início" */
  label: string;
  /** tablist = troca o que aparece embaixo; radiogroup = escolhe uma opção */
  kind?: 'tablist' | 'radiogroup';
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
  /** Igual ao kind da fileira: tab ou radio */
  kind?: 'tab' | 'radio';
  /** Bolinha vermelha: tem algo novo que você ainda não viu */
  dot?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

/** Chip do Lanterninha. Use sempre dentro de uma ChipRow. */
export function Chip({ on, onClick, kind = 'tab', dot, disabled, children }: ChipProps) {
  const state = kind === 'tab' ? { 'aria-selected': on } : { 'aria-checked': on };
  return (
    <button type="button" role={kind} {...state} className={on ? 'ui-chip on' : 'ui-chip'} disabled={disabled} onClick={onClick}>
      {children}
      {dot && <i className="ui-dot" aria-label="Novidades" />}
    </button>
  );
}
