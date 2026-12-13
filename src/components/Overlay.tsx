import { createContext, useContext, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { nav, useNav, type Overlay as OverlayState } from '../nav';

/** Diz se o overlay está guardado embaixo de uma tela (ex.: Sorteio atrás da página do filme). */
const ParkedContext = createContext(false);

/**
 * Caixinha de um overlay. Guardada (parked), fica escondida e sem receber toques, mas continua montada,
 * então o overlay volta do jeito que estava.
 */
function OverlayBox({ parked, children }: { parked: boolean; children: ReactNode }) {
  // "inert" ainda não está nos tipos do React 18
  const hide = parked ? ({ inert: '', 'aria-hidden': true } as HTMLAttributes<HTMLDivElement>) : {};
  return (
    <ParkedContext.Provider value={parked}>
      <div className={`ovslot${parked ? ' parked' : ''}`} {...hide}>{children}</div>
    </ParkedContext.Provider>
  );
}

/**
 * Todos os overlays, os guardados e os visíveis, numa lista só e com chave fixa: se um overlay
 * mudasse de lista ao ser guardado, o React o criaria de novo e ele perderia o que tinha.
 */
export function OverlayLayer({ render }: { render: (o: OverlayState) => ReactNode }) {
  const { overlays, parked } = useNav();
  const all = [...parked.flatMap((g) => g.list.map((o) => [o, true] as const)), ...overlays.map((o) => [o, false] as const)];
  return <>{all.map(([o, p]) => <OverlayBox key={nav.idOf(o)} parked={p}>{render(o)}</OverlayBox>)}</>;
}

/**
 * Leva o conteúdo direto para o corpo da página (ex.: popup centralizado por cima de tudo),
 * mas ele some junto quando o overlay é guardado. Use no lugar de createPortal dentro de um overlay.
 */
export function OverlayPortal({ children }: { children: ReactNode }) {
  const parked = useContext(ParkedContext);
  return createPortal(<OverlayBox parked={parked}>{children}</OverlayBox>, document.body);
}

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
