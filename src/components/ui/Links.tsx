// A regra dos toques do app mora aqui: pessoa abre o perfil dela, filme abre a página do filme.
// Mostrou a foto ou o nome de um amigo, o pôster ou o nome de um filme? Use estas peças.
import type { KeyboardEvent, ReactNode, SyntheticEvent } from 'react';
import { sfx } from '../../lib/sfx';
import type { FilmInfo } from '../../lib/types';
import { nav } from '../../nav';

/** Pedaço tocável dentro de um texto ou de um cartão. É um span para não herdar o estilo dos botões de cada tela. */
export function TapLink({ onOpen, label, className = '', children }: { onOpen: () => void; label?: string; className?: string; children: ReactNode }) {
  const go = (e: SyntheticEvent) => { e.stopPropagation(); sfx.tap(); onOpen(); };
  return (
    <span
      role="link" tabIndex={0} aria-label={label} className={`ln ${className}`.trim()} onClick={go}
      onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter') go(e); }}
    >
      {children}
    </span>
  );
}

/** Foto ou nome de um amigo: abre o perfil dele. Sem id, é só o conteúdo, sem toque. */
export function PersonLink({ id, label, className, children }: { id?: string; label?: string; className?: string; children: ReactNode }) {
  if (!id) return <span className={className}>{children}</span>;
  return <TapLink label={label} className={className} onOpen={() => nav.openFriend(id)}>{children}</TapLink>;
}

/** Pôster ou nome de um filme: abre a página do filme. `before` roda antes (ex.: marcar como visto). */
export function FilmLink({ film, before, className, children }: { film: FilmInfo; before?: () => void; className?: string; children: ReactNode }) {
  return <TapLink label={film.t} className={className} onOpen={() => { before?.(); nav.openFilm(film); }}>{children}</TapLink>;
}

/** Cartão tocável que também tem links dentro: o botão cobre o cartão inteiro e os links ficam por cima.
 *  (Um botão dentro de outro não é permitido no HTML.) */
export function TapCard({ onClick, label, className = '', children }: { onClick: () => void; label: string; className?: string; children: ReactNode }) {
  return (
    <div className={`lnbox ${className}`.trim()}>
      <button type="button" className="lncover" aria-label={label} onClick={onClick} />
      {children}
    </div>
  );
}
