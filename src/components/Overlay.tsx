import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Tela que abre por cima de tudo (editar perfil, reviews, palpite…). */
export function Overlay({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`ov ${className}`}>
      <div>{children}</div>
    </div>
  );
}

/** Aviso de que há algo não salvo (junto com o useLeave). Fica preso no topo, longe do teclado. */
export function LeaveWarning({ show }: { show: boolean }) {
  return show ? createPortal(<p className="ovwarn" role="alert">Volte de novo para descartar</p>, document.body) : null;
}

/** Cabeçalho padrão: ação à esquerda, título no meio, ação à direita. */
export function OverlayHeader({ left, title, right }: { left: ReactNode; title: string; right?: ReactNode }) {
  return (
    <div className="ovh">
      {left}
      <b>{title}</b>
      {right ?? <span style={{ width: 52 }} />}
    </div>
  );
}
