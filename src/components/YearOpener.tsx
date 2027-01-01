// Quem já viu um filme no ano (antes de a bandinha existir, em outro aparelho ou pelo "Já vi") vê a festa ao entrar no app.
// Uma vez por ano, com o primeiro filme visto. Espera a hora boa: lista sincronizada e nada aberto por cima.
import { useEffect, useRef } from 'react';
import { bandinha, firstOfYear, thisYear } from '../lib/bandinha';
import { useCloud } from '../lib/cloud';
import { toInfo, useFilms } from '../lib/films';
import { guide } from '../lib/guide';
import { novidades } from '../lib/novidades';
import { nav, useNav } from '../nav';

export function YearOpener() {
  const { overlays, stack } = useNav();
  const { user, sync } = useCloud();
  const films = useFilms();
  const shown = useRef(false); // no modo de teste ela está sempre "por ver": sem isto, abriria de novo ao fechar
  const year = thisYear();
  const first = user ? firstOfYear(films, year) : null;
  // Antes de sincronizar, a lista pode estar incompleta e o primeiro filme ser outro
  const ready = !!first && sync === 'ok' && !overlays.length && !stack.length;
  const key = first ? `${first.id ?? first.t} ${first.d}` : '';

  useEffect(() => {
    if (!first || !ready || shown.current || guide.pending() || novidades.due() || !bandinha.due(year)) return;
    let alive = true;
    const t = setTimeout(() => {
      // Baixa primeiro e marca como vista só se deu certo: sem internet, a festa fica para a próxima vez
      void import('../bandinha/Bandinha').then((m) => {
        if (!alive || shown.current || nav.state.overlays.length || nav.state.stack.length || !bandinha.due(year)) return;
        m.prepara(m.deitada());
        shown.current = true;
        bandinha.seen(year);
        nav.open({ k: 'bandinha', info: toInfo(first), nota: first.s, year });
      }).catch(() => { /* tenta de novo na próxima entrada */ });
    }, 900);
    return () => { alive = false; clearTimeout(t); };
    // `key` muda quando o primeiro filme muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key, year]);
  return null;
}
