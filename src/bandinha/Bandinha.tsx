// A bandinha do cinema: a festa do primeiro filme do ano. A pessoa bate na porta três vezes, a banda entra tocando "Ó Abre Alas"
// e traz o pôster do filme. Esta parte é baixada à parte (lazy). O desenho é de cena.ts; a hora de cada coisa, de roteiro.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../components/ui/Button';
import { posterUrl } from '../lib/api';
import { bandinha, thisYear } from '../lib/bandinha';
import { useFilms } from '../lib/films';
import { fmt } from '../lib/format';
import { usePlayerOn } from '../lib/player';
import type { FilmInfo } from '../lib/types';
import { nav } from '../nav';
import './bandinha.css';
import { Cena, imagem, prepara } from './cena';
import { MARCAS, MUSICOS } from './roteiro';
import { som } from './som';

export { prepara };

const NOMES = {
  pipoca: 'Tocar o tambor da pipoca', rolo: 'Tocar o pandeiro do rolo de filme', megafone: 'Tocar a tuba do megafone',
  ingresso: 'Tocar o cavaquinho do ingresso', copo: 'Tocar o clarinete do copo', lanterna: 'Tocar a flauta da lanterna',
};
/** A tela está mais para deitada? Então vale o cinema largo. */
export const deitada = () => innerWidth > innerHeight;

export default function Bandinha({ info, nota, year }: { info: FilmInfo; nota?: number; year: string }) {
  const [pc] = useState(deitada);
  const [fase, setFase] = useState<'porta' | 'toca' | 'fim'>('porta');
  const [toques, setToques] = useState(0);
  const ligado = usePlayerOn(som);
  const all = useFilms();
  // No computador, os cartazes da parede são filmes que a pessoa quer ver
  const quero = useMemo(() => (pc ? all.filter((f) => f.st === 'want' && f.img).slice(0, 2) : []), [all, pc]);

  // Só conta como vista quando a porta abre (ou quando a pessoa pula): se algo falhar antes, a festa volta outro dia.
  // Rever a de um ano que passou não mexe na deste ano.
  const vista = () => { if (year === thisYear()) bandinha.seen(year); };

  const raiz = useRef<HTMLDivElement>(null), cena = useRef<Cena | null>(null);
  useEffect(() => {
    const el = raiz.current!, um = (s: string) => el.querySelector<HTMLElement>(s)!, todos = (s: string) => [...el.querySelectorAll<HTMLElement>(s)];
    prepara(pc);
    const c = new Cena(
      { palco: um('.bdpalco'), luz: um('.bdluz'), folhas: todos('.bdfolha'), digitos: todos('.bdano span'), titulo: um('.bdtit'), tela: el.querySelector('canvas')!, cartazes: todos('.bdcartaz') },
      { pc, nota, filme: info.t, poster: info.img && posterUrl(info.img, pc ? 'w500' : 'w342'), aoAbrir: vista, aoChegar: () => setFase('fim'), aoFalhar: () => nav.close() },
    );
    cena.current = c;
    // O desenho tem tamanho fixo: a caixa inteira cresce ou encolhe para caber na tela
    const cabe = () => {
      const [W, H] = pc ? [1440, 900] : [390, 844], a = innerWidth / W, b = innerHeight / H;
      const k = pc ? Math.min(a, b) : Math.min(Math.max(a, b), Math.min(a, b) * 1.06);
      c.escala = k;
      el.style.setProperty('--k', String(k));
      el.classList.toggle('sobra', innerWidth - W * k > 2);
    };
    cabe();
    addEventListener('resize', cabe);
    return () => { removeEventListener('resize', cabe); c.destroi(); cena.current = null; };
    // A cena é montada uma vez: o filme não muda com ela aberta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bate = () => {
    const n = cena.current?.bate() ?? 0;
    setToques(n);
    if (n === 3) setFase('toca');
  };
  const mudaSom = () => { som.toggle(); if (som.on) void cena.current?.ligouSom(); };
  const lugar = MARCAS[pc ? 'pc' : 'cel'];
  const titulo = `Seu primeiro filme de ${year}`;

  return (
    <div className={`bd${pc ? ' pc' : ''}`} ref={raiz} role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="bdcaixa">
        <div className="bdpalco">
          <img className="bdfundo" src={imagem(pc ? 'pc-fechado' : 'cel-fechado')} alt="" />
          <img className="bdfundo bdluz" src={imagem(pc ? 'pc-aberto' : 'cel-aberto')} alt="" />
          {quero.map((f) => <img key={f.t} className="bdcartaz" src={posterUrl(f.img!, 'w342')} alt="" />)}
          <div className="bdporta">
            <img className="bdfolha" src={imagem('porta')} alt="" />
            <div><img className="bdfolha" src={imagem('porta')} alt="" /></div>
          </div>
          <div className="bdano" aria-hidden="true">{[...year].map((n, i) => <span key={i}>{n}</span>)}</div>
          <h1 className="bdtit serif" aria-label={titulo}>Seu primeiro filme de</h1>
          <canvas role="img" aria-label={`Uma bandinha feita de coisas de cinema marcha com o pôster de ${info.t}${nota ? `, nota ${fmt(nota)}` : ''}`} />
        </div>
        {fase === 'fim' && [...MUSICOS].sort((a, b) => lugar[a][lugar[a].length - 1][2] - lugar[b][lugar[b].length - 1][2]).map((k) => {
          const [, x, y, s] = lugar[k][lugar[k].length - 1];
          return <button key={k} type="button" className="bdsolo" aria-label={NOMES[k]} style={{ left: x - s * 0.2, top: y - s * 0.74, width: s * 0.4, height: s * 0.74 }} onClick={() => cena.current?.solo(k)} />;
        })}
        {fase === 'porta' && (
          <div className="bdbata" aria-hidden="true">
            <b className="serif">Bata na porta</b>
            <span>{[0, 1, 2].map((i) => <i key={i} className={i < toques ? 'on' : ''} />)}</span>
          </div>
        )}
      </div>
      {fase === 'porta' && <button type="button" className="bdbater" aria-label="Bater na porta" autoFocus onClick={bate} />}
      <button type="button" className="bdsom" aria-label={ligado ? 'Desligar o som' : 'Ligar o som'} onClick={mudaSom}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
          <path d={ligado ? 'M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10' : 'M16 9.5l5 5M21 9.5l-5 5'} />
        </svg>
      </button>
      {fase !== 'fim' && <button type="button" className="bdpular" onClick={() => { vista(); if (fase === 'porta') nav.close(); else cena.current?.pular(); }}>Pular</button>}
      {fase === 'fim' && <div className="bdseguir"><Button block onClick={() => nav.close()}>Continuar</Button></div>}
    </div>
  );
}
