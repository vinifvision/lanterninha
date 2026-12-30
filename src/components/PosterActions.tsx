// Botões que aparecem em cima do pôster quando o mouse passa: Avaliar, Quero ver e Já vi.
// Só no computador. No celular não existe "passar o mouse", então o pôster fica como é (os mesmos botões estão na página do filme).
// Serve para qualquer pôster do app: é só pôr em volta dele.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { looksClassic } from '../lib/quiz';
import { canQuick, inQueue, quickSeen, quickWant } from '../lib/quick';
import type { FilmInfo } from '../lib/types';
import { nav } from '../nav';
import { useWide } from './hooks';
import { BookmarkIcon, CheckIcon, StarIcon } from './icons';

export function PosterActions({ film, children }: { film: FilmInfo; children: ReactNode }) {
  const wide = useWide();
  const [soon, setSoon] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!wide) return <>{children}</>;
  const queued = inQueue(film);
  const seen = async () => {
    if (await quickSeen(film)) return;
    setSoon(true);
    timer.current = window.setTimeout(() => setSoon(false), 2500);
  };
  // Fora da ordem do Tab: seriam três paradas a mais em cada pôster, e tudo isso existe na página do filme
  return (
    <div className={`pa${soon ? ' on' : ''}`}>
      {children}
      {canQuick(film) && (
        <div className="pabar">
          {soon ? <span role="status">Ainda não estreou</span> : (
            <>
              <button type="button" tabIndex={-1} className="rate" aria-label={`Avaliar ${film.t}`} title="Avaliar" onClick={() => nav.startQuiz(film, { classic: looksClassic(film.y) })}><StarIcon /></button>
              <button type="button" tabIndex={-1} aria-pressed={queued} aria-label={`${queued ? 'Tirar do' : 'Pôr no'} Quero ver: ${film.t}`} title={queued ? 'Tirar do Quero ver' : 'Quero ver'} onClick={() => quickWant(film)}><BookmarkIcon /></button>
              <button type="button" tabIndex={-1} aria-label={`Já vi ${film.t}`} title="Já vi" onClick={() => void seen()}><CheckIcon /></button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
