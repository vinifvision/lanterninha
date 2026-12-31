// Votação do Lanterninha de Ouro, na janela inteira. Este arquivo (com as telas e o estilo) só é baixado
// quando a pessoa abre a votação: o App.tsx carrega com lazy().
// Celular e computador usam as mesmas cenas e a mesma lógica: o que muda é o CSS (votar-pc.css) e o tamanho do desenho.
import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { useWide } from '../components/hooks';
import { AskSeen, Curtain, End, Intro, List, Rules, SearchView, Voting } from './cenas';
import { Favoritos } from './Favoritos';
import { VoteEnvelope } from './pecas';
import { sealing, useCenas, type Votacao } from './useCenas';
import { END, FAVS, LIST } from './useVotar';
import './votar.css';
import './votar-pc.css';
import './favoritos.css';

/** Medidas de cada desenho. No celular, a altura é a menor em que tudo cabe: o que sobrar fica para a lista de filmes. */
const PHONE = { w: 390, h: 740 }, PC = { w: 1440, h: 900 };

/** O desenho tem medidas fixas: em vez de mexer em cada peça, a cena inteira aumenta ou encolhe para caber na tela. */
function useScale(size: { w: number; h: number }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const k = Math.min(w / size.w, h / size.h);
      el.style.setProperty('--k', String(k));
      el.style.setProperty('--w', `${w / k}px`);
      el.style.setProperty('--h', `${h / k}px`);
    };
    fit();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [size]);
  return box;
}

/** Teclado: Enter faz o botão principal da tela, Esc fecha a janela aberta.
 *  Quem anda com Tab continua escolhendo com Enter: aí ele vale para o botão em foco. */
function useKeys(v: Votacao) {
  const last = useRef(v);
  last.current = v;
  useEffect(() => {
    let tabbing = false;
    const mouse = () => { tabbing = false; };
    const key = (e: KeyboardEvent) => {
      const now = last.current;
      if (e.key === 'Tab') tabbing = true;
      if (e.key === 'Escape' && (now.ask || now.search.open)) { e.preventDefault(); now.back(); }
      if (e.key !== 'Enter' || e.repeat || tabbing || now.ask || now.search.open || !now.enter) return;
      e.preventDefault();
      now.enter();
    };
    window.addEventListener('pointerdown', mouse, true);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', mouse, true); window.removeEventListener('keydown', key); };
  }, []);
}

export default function Votar({ start }: { start?: 'lista' }) {
  const v = useCenas(start);
  const wide = useWide();
  const box = useScale(wide ? PC : PHONE);
  useKeys(v);
  // O foco sai do botão do Início, que ficou atrás: senão o Enter apertaria ele de novo
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { root.current?.focus({ preventScroll: true }); }, []);
  // Com uma janela por cima, o que está atrás não recebe foco nem clique (o React 18 ainda não conhece o atributo)
  const behind = (v.search.open || v.ask ? { inert: '' } : {}) as object;
  const intro = v.step === 0 || !v.loggedIn || v.toGo > 0;
  return (
    <div className="vt" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Votação do Lanterninha de Ouro">
      <div className="vtbox" ref={box} style={{ '--k': 1, '--w': `${PHONE.w}px`, '--h': '100%' } as CSSProperties}>
        <div className="vtscene">
          <Curtain v={v} />
          <div className="vtcol" {...behind}>
            {!v.ready ? (
              <div className="vtintro vtload">
                <button className="vtalt" onClick={v.back}>Voltar</button>
                {v.failed && <><p>Não consegui carregar seus votos. Confira a internet.</p><button className="vtgo" onClick={v.retry}>Tentar de novo</button></>}
              </div>
            ) : intro ? (v.rules ? <Rules v={v} /> : <Intro v={v} />)
              : v.step === LIST ? (sealing(v.scene) < 1 ? <List v={v} /> : null) : v.step === END ? <End v={v} /> : v.step === FAVS ? <Favoritos v={v} /> : v.search.open && !wide ? null : <Voting v={v} />}
            {v.ready && <VoteEnvelope v={v} intro={intro && !v.rules} />}
          </div>
          {v.search.open && <SearchView v={v} />}
          {v.ask && <AskSeen v={v} />}
        </div>
      </div>
    </div>
  );
}
