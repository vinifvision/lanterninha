// O roteiro da votação: o que se move, quando e com que som. Fica por cima do useVotar, que continua cuidando só dos votos.
// Portado de lanterninha-ouro/desenho/Main.dc.html (guarda, lacra, pega, comecar). Os movimentos em si moram no votar.css.
import { useEffect, useRef, useState } from 'react';
import type { OuroVote } from '../lib/ouro';
import { antes, camadas, entra, FUNDO, ingressos, musica, som } from './som';
import { END, LIST, optionKey, useVotar, type Choice } from './useVotar';

/** i1: a abertura sai. g0 a g4: o voto vira ingresso, o envelope sobe, o ingresso cai dentro, o envelope desce.
 *  p1 e p2: a decepção, que é só da pessoa, desliza para baixo sem envelope.
 *  f0 a f7, o envio: a lista sai, o envelope chega, os papéis entram, a aba fecha, o lacre bate, a cortina abre uma fresta,
 *  o envelope some por ela e a cortina fecha. */
export type Cena = 'i1' | 'g0' | 'g1' | 'g2' | 'g3' | 'g4' | 'p1' | 'p2' | 'f0' | 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7';
/** Em que ponto do envio está (0 a 7). -1: não está enviando. */
export const sealing = (s: Cena | null) => (s?.[0] === 'f' ? Number(s[1]) : -1);
/** De onde o pôster sai voando: o meio e a largura da foto tocada, na tela. null = de baixo (veio da busca). */
export interface From { x: number; y: number; w: number }

export const quiet = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const where = (el: Element): From => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };

/** Ninguém voando. `key` diz qual opção voa */
const STILL = { n: 0, from: null };

export function useCenas(start?: 'lista') {
  const busy = useRef(false);
  const v = useVotar(start, busy);
  const last = useRef(v);
  last.current = v;
  const [scene, setScene] = useState<Cena | null>(null);
  const [flight, setFlight] = useState<{ n: number; from: From | null; key?: string }>(STILL);
  const asked = useRef<From | null>(null); // o filme que abriu o "Você já viu?"
  const voting = v.step > 0 && v.step < LIST;
  /** O que já ficou para trás. Em "Seus votos" e ao trocar um só, são todos */
  const past = voting && !v.editing ? antes(v.votes, v.step) : v.step === 0 ? [] : ingressos(v.votes);
  // No meio da cena nada responde. No g4 a próxima categoria já está na tela: aí responde
  const going = scene !== null && scene !== 'g4';
  busy.current = going;

  // Categoria nova: entra já escondida e aparece subindo
  const [shown, setShown] = useState(v.step);
  const [out, setOut] = useState(false);
  if (shown !== v.step) { setShown(v.step); setFlight(STILL); if (!quiet()) setOut(true); }
  useEffect(() => {
    if (!out) return;
    const t = setTimeout(() => setOut(false), 50);
    return () => clearTimeout(t);
  }, [out, v.step]);

  // ---- som
  const music = () => musica.music(FUNDO, 0.1, 24.1);
  const play = (name: string) => { void som.play(name); music(); };
  const canVote = v.ready && v.loggedIn && !v.toGo;
  useEffect(() => { if (canVote) { som.preload(); musica.preload(); } }, [canVote]);
  // Quem já votou cai em "Seus votos": a música começa ali, sem esperar outro toque
  const inList = canVote && v.step === LIST;
  useEffect(() => { if (inList) music(); }, [inList]);
  useEffect(() => () => { som.stop(); musica.stop(); }, []);
  const before = useRef(v.step);
  useEffect(() => {
    if (v.step === LIST && before.current > 0 && before.current < LIST) play('lista');
    before.current = v.step;
    if (v.step !== END) musica.mix(camadas(past.length)); // no fim, a música volta só depois do último acorde do envio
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
      play(v.rules ? 'vira' : 'abre');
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

  /** Primeiro salva, depois anima: se a internet falhar, aparece o erro e o envelope não sai do lugar. */
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const total = useRef(0);
  total.current = past.length;
  const send = async () => {
    if (busy.current || !await v.send() || !alive.current) return;
    if (quiet()) return last.current.finish();
    begin('f0');
    if (som.on) musica.mix([0, 0, 0], 0.25); // o envio tem o próprio acorde. Sem os efeitos, a música segue
    const zero = await som.cue('envio');
    if (!alive.current) return;
    // A imagem segue o relógio do áudio: cada tempo é contado do segundo 0 do som
    const when = (s: number, fn: () => void) => at((zero - performance.now()) / 1000 + s, fn);
    when(-0.2, () => setScene('f1'));
    when(0.38, () => setScene('f2'));
    when(1.05, () => setScene('f3'));
    when(2.21, () => { setScene('f4'); try { navigator.vibrate?.([0, 90, 35]); } catch { /* sem vibração */ } }); // o lacre encosta em 2,3
    when(3, () => setScene('f5'));
    when(3.4, () => setScene('f6'));
    when(4.4, () => setScene('f7'));
    when(4.95, () => { setScene(null); last.current.finish(); });
    when(8.5, () => musica.mix(camadas(total.current)));
  };

  const count = useRef(0);
  const catches = () => play(`pega${count.current++ % 3}`);
  const fly = (o: Choice['option'], from: From | null) => { catches(); setFlight({ n: count.current, from, key: optionKey(o) }); };
  /** O top 3 está completo: som, vibração e o aviso embaixo treme de novo */
  const refuse = () => { play('pula'); try { navigator.vibrate?.(40); } catch { /* sem vibração */ } };
  /** `photo`: a foto tocada, de onde o pôster sai voando */
  const pick = (c: Choice, photo: Element) => {
    if (busy.current) return;
    if (c.on) play('tira');
    else if (v.blocked(c.option)) refuse();
    else if (c.seen) fly(c.option, where(photo));
    else asked.current = where(photo);
    v.pick(c.option);
  };

  const others = past.filter((x) => x.cat !== 'decepcao' && !(voting && x.cat === v.cat)).length;
  return {
    ...v,
    scene, going, out, flight, voting,
    /** Quantos papéis aparecem dentro do envelope */
    papers: Math.min(6, others + (scene === 'g3' ? 1 : 0)),
    next, pick, send,
    first: (p: OuroVote) => { if (busy.current) return; catches(); setFlight(STILL); v.first(p); },
    enter: going ? null : v.enter === v.next ? next : v.enter && (() => void send()),
    back: () => { if (!busy.current) v.back(); },
    open: (i: number) => { play('pula'); v.open(i); },
    restart: () => { play('pula'); v.restart(); },
    review: () => { music(); v.review(); },
    showFavs: () => { play('abre'); v.showFavs(); },
    ask: v.ask && { ...v.ask, yes: () => { fly(v.ask!, asked.current); v.ask!.yes(); } },
    search: {
      ...v.search,
      start: () => { if (busy.current) return; if (v.blocked()) refuse(); else play('pula'); v.search.start(); },
      pick(c: { option: Choice['option']; on: boolean; seen: boolean }) {
        asked.current = null;
        if (!c.on && c.seen) fly(c.option, null);
        v.search.pick(c.option);
      },
    },
  };
}
export type Votacao = ReturnType<typeof useCenas>;
