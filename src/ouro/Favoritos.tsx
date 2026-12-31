// "Seus favoritos": os votos enviados viram uma imagem para compartilhar, em três estilos (favoritos-imagem.ts).
// No celular, os estilos passam deslizando; no computador, pelos botões. A decepção pode sair da imagem.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useWide } from '../components/hooks';
import { useSendImage } from '../components/useSendImage';
import { movieBackdrops } from '../lib/api';
import { useCloud } from '../lib/cloud';
import { isNativeApp } from '../lib/config';
import { pname } from '../lib/format';
import { keys } from '../lib/keys';
import { favPlan, makeFavorites, type FavStyle } from './favoritos-imagem';
import { BackIcon } from './pecas';
import { quiet, type Votacao } from './useCenas';

const STYLES: [FavStyle, string][] = [['creditos', 'Créditos'], ['lanterna', 'Lanterna'], ['envelope', 'Envelope']];

export function Favoritos({ v }: { v: Votacao }) {
  const wide = useWide();
  const name = pname(useCloud().profile);
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState(true);
  const hasBad = v.favs.some((f) => f.cat === 'decepcao');
  // Os Créditos usam uma cena do filme em destaque. Com uma pessoa em destaque, é a foto dela. Sem cena ou sem internet, o pôster
  const { hero } = favPlan(v.favs, false);
  const film = hero && !hero.person ? hero.film.id : 0;
  const scenes = useQuery({ queryKey: keys.scenes(film), queryFn: () => movieBackdrops(film), enabled: !!film, staleTime: Infinity, retry: 1 });
  const scene = scenes.data?.[0] ?? '', waiting = !!film && scenes.isPending;
  // As imagens ficam guardadas: trocar de estilo, ou ligar e desligar a decepção, é na hora. Mudou um voto, são feitas de novo
  const votes = JSON.stringify([name, v.favs]);
  const id = (style: FavStyle) => `${style}|${bad && hasBad}|${style === 'creditos' ? scene : ''}|${votes}`;
  const [made, setMade] = useState<Record<string, { blob: Blob; url: string } | 'failed'>>({});
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const [again, setAgain] = useState(0);
  useEffect(() => {
    let alive = true;
    void (async () => {
      // A que está na tela primeiro, uma de cada vez: três juntas travariam a animação em celular simples
      for (const [style] of [STYLES[at], ...STYLES.filter((_, i) => i !== at)]) {
        if (style === 'creditos' && waiting) continue; // a cena já vem: não faz com o pôster para trocar logo depois
        const key = id(style);
        const have = made[key];
        if (have && have !== 'failed') continue;
        const blob = await makeFavorites(v.favs, name, style, bad, scene).catch(() => null);
        if (!alive) return;
        const url = blob ? URL.createObjectURL(blob) : '';
        if (url) urls.current.push(url);
        setMade((m) => ({ ...m, [key]: blob ? { blob, url } : 'failed' }));
      }
    })();
    return () => { alive = false; };
    // trocar de estilo no meio não recomeça a fila
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [votes, bad, again, scene, waiting]);

  const style = STYLES[at][0], now = made[id(style)];
  const ready = !!now && now !== 'failed';
  const { msg, setMsg, busy, save, send, copy } = useSendImage(`lanterninha-favoritos-2026-${style}.jpg`, () => (ready ? now.blob : null));

  // ---- a fileira: o estilo escolhido é o que está no meio
  const row = useRef<HTMLDivElement>(null);
  const go = (i: number) => {
    setMsg(''); setAt(i);
    const card = row.current?.children[i] as HTMLElement | undefined;
    if (card) row.current?.scrollTo?.({ left: card.offsetLeft - (row.current.offsetWidth - card.offsetWidth) / 2, behavior: quiet() ? 'auto' : 'smooth' });
  };
  // Só o dedo troca o estilo pela rolagem: no caminho até um botão tocado, a fileira passa pelos do meio
  const touching = useRef(false);
  const slid = () => {
    const el = row.current;
    if (!el || !touching.current) return;
    const mid = el.scrollLeft + el.offsetWidth / 2;
    const gaps = [...el.children].map((c) => Math.abs((c as HTMLElement).offsetLeft + (c as HTMLElement).offsetWidth / 2 - mid));
    const i = gaps.indexOf(Math.min(...gaps));
    if (i !== at) { setAt(i); setMsg(''); }
  };
  // Girou o celular ou mudou o tamanho da janela: o escolhido volta para o meio
  useEffect(() => {
    const card = row.current?.children[at] as HTMLElement | undefined;
    if (card && row.current) row.current.scrollLeft = card.offsetLeft - (row.current.offsetWidth - card.offsetWidth) / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wide]);

  const status = now === 'failed' ? 'Não consegui gerar a imagem.' : ready ? msg : 'Gerando…';
  return (
    <div className="vtfav">
      <div className="vtbar"><button className="vtback" aria-label="Voltar" onClick={v.back}><BackIcon /></button></div>
      <h1>Seus favoritos<span className="pc"> de 2026</span></h1>
      <div className="vtfavrow" ref={row} onScroll={slid} onPointerDown={() => { touching.current = true; }} onTouchStart={() => { touching.current = true; }}>
        {STYLES.map(([k, label], i) => {
          const img = made[id(k)];
          return (
            <div key={k} className="vtfavcard" data-on={i === at || undefined} aria-hidden={i !== at} onClick={() => { if (i !== at) { touching.current = false; go(i); } }}>
              {img && img !== 'failed' && <img src={img.url} alt={`Seus favoritos de 2026, estilo ${label}`} draggable={false} />}
            </div>
          );
        })}
      </div>
      <div className="vtfavctl">
        <div className="vtfavst" role="radiogroup" aria-label="Estilo da imagem">
          {STYLES.map(([k, label], i) => <button key={k} role="radio" aria-checked={i === at} onClick={() => { touching.current = false; go(i); }}>{label}</button>)}
        </div>
        {hasBad && (
          <button className="vtfavbad" role="switch" aria-checked={bad} onClick={() => { setMsg(''); setBad(!bad); }}>
            Mostrar a decepção<i />
          </button>
        )}
        <p role="status">{status}{now === 'failed' && <button onClick={() => { setMade({}); setAgain((n) => n + 1); }}>Tentar de novo</button>}</p>
        {wide ? (
          <>
            <button className="vtgo" disabled={!ready || busy} onClick={() => void save()}>Baixar imagem</button>
            <button className="vtgo skip" disabled={!ready || busy} onClick={() => void copy()}>Copiar imagem</button>
          </>
        ) : (
          <>
            <button className="vtgo" disabled={!ready || busy} onClick={() => void send()}>Compartilhar</button>
            <button className="vtgo skip" disabled={!ready || busy} onClick={() => void save()}>{isNativeApp ? 'Salvar na galeria' : 'Baixar imagem'}</button>
          </>
        )}
      </div>
    </div>
  );
}
