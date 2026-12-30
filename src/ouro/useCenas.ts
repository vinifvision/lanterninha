// O roteiro da votação: o que se move, quando e com que som. Fica por cima do useVotar, que continua cuidando só dos votos.
// Portado de lanterninha-ouro/desenho/Main.dc.html (guarda, pega, comecar). Os movimentos em si moram no votar.css.
import { useEffect, useRef, useState } from 'react';
import { antes, camadas, entra, FUNDO, som } from './som';
import { LIST, useVotar, type Choice } from './useVotar';

/** i1: a abertura sai. g0 a g4: o voto vira ingresso, o envelope sobe, o ingresso cai dentro, o envelope desce.
 *  p1 e p2: a decepção, que é só da pessoa, desliza para baixo sem envelope. */
export type Cena = 'i1' | 'g0' | 'g1' | 'g2' | 'g3' | 'g4' | 'p1' | 'p2';
/** De onde o pôster sai voando: o meio e a largura da foto tocada, na tela. null = de baixo (veio da busca). */
export interface From { x: number; y: number; w: number }

const quiet = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const where = (el: Element): From => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };

export function useCenas(start?: 'lista') {
  const busy = useRef(false);
  const v = useVotar(start, busy);
  const last = useRef(v);
  last.current = v;
  const [scene, setScene] = useState<Cena | null>(null);
  const [flight, setFlight] = useState<{ n: number; from: From | null }>({ n: 0, from: null });
  const asked = useRef<From | null>(null); // o filme que abriu o "Você já viu?"
  const voting = v.step > 0 && v.step < LIST;
  /** O que já ficou para trás. Em "Seus votos" e ao trocar um só, são todos */
  const past = voting && !v.editing ? antes(v.votes, v.step) : v.step === 0 ? [] : v.votes;
  // No meio da cena nada responde. No g4 a próxima categoria já está na tela: aí responde
  const going = scene !== null && scene !== 'g4';
  busy.current = going;

  // Categoria nova: entra já escondida e aparece subindo
  const [shown, setShown] = useState(v.step);
  const [out, setOut] = useState(false);
  if (shown !== v.step) { setShown(v.step); setFlight({ n: 0, from: null }); if (!quiet()) setOut(true); }
  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => setOut(false), 50);
    return () => clearTimeout(t);
  }, [out, v.step]);

  // ---- som
  const music = () => som.music(FUNDO, 0.1, 24.1);
  const play = (name: string) => { void som.play(name); music(); };
  const canVote = v.ready && v.loggedIn && !v.toGo;
  useEffect(() => { if (canVote) som.preload(); }, [canVote]);
  // Quem já votou cai em "Seus votos": a música começa ali, sem esperar outro toque
  const inList = canVote && v.step === LIST;
  useEffect(() => { if (inList) music(); }, [inList]);
  useEffect(() => () => som.stop(), []);
  const before = useRef(v.step);
  useEffect(() => {
    if (v.step === LIST && before.current > 0 && before.current < LIST) play('lista');
    before.current = v.step;
    som.mix(camadas(past.length));
    // só na troca de tela: escolher ou tirar um voto não mexe na música
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.step]);

  // ---- tempos, em segundos
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);
  const at = (s: number, fn: () => void) => { timers.current.push(setTimeout(fn, s * 1000)); };
  const begin = (first: Cena) => { clear(); busy.current = true; setScene(first); };

  const next = () => {
    if (busy.current) return;
    if (v.step === 0) {
      play('abre');
      if (quiet()) return v.next();
      begin('i1');
      return at(0.42, () => { setScene(null); last.current.next(); });
    }
    if (!v.vote) { if (!v.editing) play('pula'); return v.next(); }
    if (quiet()) return v.next();
    play('vira');
    if (v.cat === 'decepcao') {
      begin('p1');
      at(0.42, () => { play('guarda'); setScene('p2'); });
      return at(0.85, () => { setScene(null); last.current.next(); });
    }
    const inside = antes(v.votes, v.step).filter((x) => x.cat !== 'decepcao').length + 1;
    begin('g0');
    at(0.03, () => setScene('g1'));
    at(0.52, () => { setScene('g2'); play(entra(inside)); });
    at(0.86, () => setScene('g3'));
    at(1.16, () => { setScene('g4'); last.current.next(); });
    at(1.6, () => setScene(null));
  };

  const count = useRef(0);
  const fly = (from: From | null) => { play(`pega${count.current++ % 3}`); setFlight({ n: count.current, from }); };
  /** `photo`: a foto tocada, de onde o pôster sai voando */
  const pick = (c: Choice, photo: Element) => {
    if (busy.current) return;
    if (c.on) play('tira');
    else if (c.seen) fly(where(photo));
    else asked.current = where(photo);
    v.pick(c.option);
  };

  const others = past.filter((x) => x.cat !== 'decepcao' && !(voting && x.cat === v.cat)).length;
  return {
    ...v,
    scene, going, out, flight, voting,
    /** Quantos papéis aparecem dentro do envelope */
    papers: Math.min(6, others + (scene === 'g3' ? 1 : 0)),
    next, pick,
    enter: going ? null : v.enter === v.next ? next : v.enter,
    back: () => { if (!busy.current) v.back(); },
    open: (i: number) => { play('pula'); v.open(i); },
    restart: () => { play('pula'); v.restart(); },
    review: () => { music(); v.review(); },
    ask: v.ask && { ...v.ask, yes: () => { fly(asked.current); v.ask!.yes(); } },
    search: {
      ...v.search,
      start: () => { if (busy.current) return; play('pula'); v.search.start(); },
      pick(c: { option: Choice['option']; on: boolean; seen: boolean }) {
        asked.current = null;
        if (!c.on && c.seen) fly(null);
        v.search.pick(c.option);
      },
    },
  };
}
export type Votacao = ReturnType<typeof useCenas>;
