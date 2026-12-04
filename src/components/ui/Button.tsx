import type { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = facho (ação principal, só uma por tela); secondary = corredor */
  variant?: 'primary' | 'secondary';
  /** md = botão grande de ação; sm = botão menor, como "Editar perfil" */
  size?: 'md' | 'sm';
  /** Ocupa a largura toda */
  block?: boolean;
}

/** Botão pílula do Lanterninha. */
export function Button({ variant = 'primary', size = 'md', block, className = '', ...rest }: Props) {
  const cls = [
    'btn',
    variant === 'primary' ? 'btn-primary' : 'btn-sec',
    size === 'sm' && 'btn-sm',
    block && 'block',
    className,
  ].filter(Boolean).join(' ');
  return <button type="button" className={cls} {...rest} />;
}
