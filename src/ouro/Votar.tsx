// Votação do Lanterninha de Ouro, na janela inteira. Este arquivo (com as telas e o estilo) só é baixado
// quando a pessoa abre a votação: o App.tsx carrega com lazy().
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { AskSeen, Curtain, End, Intro, List, SearchView, Voting } from './cenas';
import { END, LIST, useVotar } from './useVotar';
import './votar.css';

/** Medidas do desenho do celular. A altura é a menor em que tudo cabe: o que sobrar fica para a lista de filmes. */
const WIDTH = 390, MIN_HEIGHT = 740;

/** O desenho foi feito em 390 de largura: em vez de mexer em cada peça, a cena inteira aumenta ou encolhe para caber na tela. */
function useScale() {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const k = Math.min(w / WIDTH, h / MIN_HEIGHT);
      el.style.setProperty('--k', String(k));
      el.style.setProperty('--w', `${w / k}px`);
      el.style.setProperty('--h', `${h / k}px`);
    };
    fit();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return box;
}

export default function Votar({ start }: { start?: 'lista' }) {
  const v = useVotar(start);
  const box = useScale();
  return (
    <div className="vt" role="dialog" aria-modal="true" aria-label="Votação do Lanterninha de Ouro">
      <div className="vtbox" ref={box} style={{ '--k': 1, '--w': `${WIDTH}px`, '--h': '100%' } as CSSProperties}>
        <div className="vtscene">
          <Curtain v={v} />
          <div className="vtcol">
            {!v.ready ? (
              <div className="vtintro vtload">
                <button className="vtalt" onClick={v.back}>Voltar</button>
                {v.failed && <><p>Não consegui carregar seus votos. Confira a internet.</p><button className="vtgo" onClick={v.retry}>Tentar de novo</button></>}
              </div>
            ) : v.step === 0 || !v.loggedIn || v.toGo > 0 ? <Intro v={v} />
              : v.step === LIST ? <List v={v} /> : v.step === END ? <End v={v} /> : v.search.open ? null : <Voting v={v} />}
          </div>
          {v.search.open && <SearchView v={v} />}
          {v.ask && <AskSeen v={v} />}
        </div>
      </div>
    </div>
  );
}
