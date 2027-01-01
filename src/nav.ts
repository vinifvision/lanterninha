// Navegação do app: aba atual, pilha de telas abertas por cima dela e telas sobrepostas (overlays).
// Regra do voltar: retorna sempre para onde você estava. A "casa" é a aba Início (onde o app abre):
// de outra aba, o voltar leva até ela; nela, sem nada aberto, o voltar sai do app (ou do site).
import { useState, useSyncExternalStore } from 'react';
import type { Film, FilmInfo, FriendRating, Profile, RatedFilm } from './lib/types';
import type { DiscoverList, PersonKind } from './lib/api';
import { fkey } from './lib/films';

export type Tab = 'rate' | 'search' | 'home' | 'lib' | 'prof';
/** A casa: a aba em que o app abre e onde o voltar termina. O histórico do navegador (history.ts) usa a mesma. */
export const HOME_TAB: Tab = 'home';

export type Screen =
  | { k: 'film'; info: FilmInfo }
  | { k: 'friend'; id: string }
  | { k: 'friendFilms'; id: string; only?: 'unseen' }
  | { k: 'friendReviews'; id: string }
  | { k: 'credits'; info: FilmInfo }
  | { k: 'person'; kind: PersonKind; id: number; name: string; photo?: string }
  | { k: 'list'; title: string; em?: string; list: DiscoverList; id?: number; film?: FilmInfo }
  | { k: 'diary' }
  | { k: 'myReviews'; year?: string }
  | { k: 'justSeen' }
  | { k: 'year'; year: string }
  | { k: 'filmGrid'; title: string; em?: string; sub?: string; films: Film[]; group?: 'nota'; only?: number }
  | { k: 'friends' }
  | { k: 'notices' }
  | { k: 'guide' }
  | { k: 'quiz'; info: FilmInfo; classic: boolean; rewatch: RatedFilm | null; answers?: number[]; direct?: boolean; help?: boolean; undo?: { replaced: Film | null } }
  | { k: 'details'; info: FilmInfo; key: string; base: number; classic: boolean; rewatch: RatedFilm | null; replaced: Film | null; answers: number[] }
  | { k: 'result'; info: FilmInfo; key: string; base: number; classic: boolean; rewatch: RatedFilm | null; replaced: Film | null; answers: number[] };

export type Overlay =
  /** `no`: já abre a review de uma sessão antiga, do amigo em foco ou, sem ele, a sua (número de sessionAt, em lib/films) */
  | { k: 'reviews'; info: FilmInfo; focusId?: string; known?: FriendRating; no?: number }
  | { k: 'editor'; key: string }
  | { k: 'share'; key: string }
  | { k: 'editProfile' }
  | { k: 'addFriend' }
  | { k: 'settings' }
  | { k: 'newPassword' }
  | { k: 'signup' }
  | { k: 'welcome' }
  | { k: 'novidades' }
  | { k: 'ticket'; key: string }
  /** `no` é o número da sessão (sessionAt, em lib/films). Sem ele, edita a última */
  | { k: 'filmEdit'; key: string; no?: number }
  | { k: 'tonight'; start?: 'queue' | 'taste' }
  | { k: 'recommend'; info: FilmInfo }
  | { k: 'guess'; friend: Profile; films: RatedFilm[] }
  /** Votação do Lanterninha de Ouro. Com `start`, abre direto em "Seus votos" */
  | { k: 'votar'; start?: 'lista' }
  /** A festa do primeiro filme do ano (src/bandinha). Sem `nota`, o filme foi só marcado como visto */
  | { k: 'bandinha'; info: FilmInfo; nota?: number; year: string };

export interface NavState {
  tab: Tab;
  stack: Screen[];
  overlays: Overlay[];
  /** Avanço da avaliação (0 a 1), ou null fora dela */
  progress: number | null;
  /** Aba de onde a pessoa veio por um atalho (ex.: "Ver tudo" no Início), para o botão voltar */
  from?: Tab | null;
  /**
   * Overlays guardados embaixo de uma tela (ex.: Reviews ou Sorteio, quando abrem a página do filme).
   * `at` é a altura da pilha em que eles estavam. Continuam montados, só escondidos, e voltam iguais
   * quando a pilha desce de novo para essa altura.
   */
  parked: { at: number; list: Overlay[] }[];
}

let state: NavState = { tab: HOME_TAB, stack: [], overlays: [], progress: null, parked: [] };
const listeners = new Set<() => void>();
/** Uma tela pode tratar o "voltar" por conta própria (ex.: voltar uma pergunta). Devolve true se tratou. */
let backHandler: (() => boolean) | null = null;
/** O mesmo, para a tela sobreposta do topo (ex.: criar conta volta um passo). */
let overlayBack: (() => boolean) | null = null;
/** O "voltar" próprio dos overlays guardados, por altura da pilha, para valer de novo quando eles voltarem. */
const parkedBack = new Map<number, (() => boolean) | null>();
/** Número fixo de cada overlay aberto, para ele continuar o mesmo (sem perder o que tinha) ao ser guardado e voltar. */
const ids = new WeakMap<Overlay, number>();
let nextId = 0;
const set = (patch: Partial<NavState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

/** A área que rola (o corpo da página fica parado, como em um aplicativo). */
export const scroller = () => document.getElementById('scroller');
/** Posição da rolagem de cada tela que ficou para trás na pilha. */
let scrolls: number[] = [];
/** Cada pedido de rolagem ganha um número; um pedido novo cancela o anterior. */
let scrollGen = 0;
/**
 * Rola depois que a tela nova for desenhada. Se o conteúdo ainda está chegando
 * (a tela ainda não é alta o bastante), tenta de novo por até ~1 segundo.
 */
const scrollTo = (y: number) => {
  const g = ++scrollGen;
  let tries = 0;
  const go = () => {
    if (g !== scrollGen) return;
    const el = scroller();
    if (el) el.scrollTop = y;
    if (y > 0 && (!el || Math.abs(el.scrollTop - y) > 1) && ++tries < 60) requestAnimationFrame(go);
  };
  go(); requestAnimationFrame(go);
};
// Se a pessoa mexer na tela enquanto a posição volta, para de forçar a rolagem
['touchstart', 'wheel'].forEach((ev) => window.addEventListener(ev, () => { scrollGen++; }, { passive: true }));

/**
 * Estado de cada tela que ficou para trás na pilha (aba escolhida, filtros, páginas já carregadas),
 * para ela voltar do jeito que estava. A chave começa pela profundidade da tela na pilha (0 = a aba).
 */
const kept = new Map<string, unknown>();
/** Esquece o estado das telas desta profundidade para cima. */
const forget = (from: number) => { for (const k of [...kept.keys()]) if (Number(k.split('|')[0]) >= from) kept.delete(k); };

/** Igual ao useState, mas a tela lembra o valor quando a pessoa abre outra por cima e volta. */
export function useKept<T>(key: string, init: T | (() => T)) {
  const [id] = useState(() => `${state.stack.length}|${key}`);
  const pair = useState<T>(() => (kept.has(id) ? (kept.get(id) as T) : typeof init === 'function' ? (init as () => T)() : init));
  kept.set(id, pair[0]);
  return pair;
}
/** Diz se a tela já tem um valor guardado para esta chave (ex.: para não buscar a lista de novo). */
export const isKept = (key: string) => kept.has(`${state.stack.length}|${key}`);

export const nav = {
  get state() { return state; },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },

  /** Vai para uma aba, fechando qualquer tela aberta por cima. */
  tab(tab: Tab, from?: Tab) { scrolls = []; kept.clear(); parkedBack.clear(); set({ tab, stack: [], progress: null, from: from ?? null, parked: [] }); scrollTo(0); },
  /** Abre uma tela na pilha. Overlays abertos ficam guardados embaixo dela e voltam no voltar. */
  push(screen: Screen) {
    scrolls.push(scroller()?.scrollTop || 0);
    forget(state.stack.length + 1);
    if (state.overlays.length) {
      parkedBack.set(state.stack.length, overlayBack);
      overlayBack = null;
      set({ stack: [...state.stack, screen], overlays: [], parked: [...state.parked, { at: state.stack.length, list: state.overlays }] });
    } else set({ stack: [...state.stack, screen] });
    scrollTo(0);
  },
  /** Troca a tela do topo (ex.: da avaliação para o resultado). */
  replace(screen: Screen) { forget(state.stack.length); set({ stack: [...state.stack.slice(0, -1), screen], progress: null }); scrollTo(0); },
  /** Troca o ano da tela "Seu ano" sem sair dela: é a mesma tela, então a rolagem, o voltar e o que foi escolhido continuam. */
  setYear(year: string) {
    const top = state.stack[state.stack.length - 1];
    if (top?.k === 'year') set({ stack: [...state.stack.slice(0, -1), { ...top, year }] });
  },
  setBackHandler(fn: (() => boolean) | null) { backHandler = fn; },
  setOverlayBackHandler(fn: (() => boolean) | null) { overlayBack = fn; },
  /** Volta um passo. Devolve false quando não há para onde voltar (casa, sem nada aberto): aí o app ou o site sai. */
  back(): boolean {
    if (state.overlays.length) { if (!overlayBack?.()) nav.close(); return true; }
    if (backHandler?.()) return true;
    if (state.stack.length) {
      // Volta para o ponto da tela em que a pessoa estava antes de abrir esta
      const y = scrolls.pop() || 0;
      const depth = state.stack.length - 1;
      forget(state.stack.length);
      const g = state.parked[state.parked.length - 1];
      if (g?.at === depth) {
        // Os overlays guardados embaixo desta tela aparecem de novo, do jeito que estavam
        overlayBack = parkedBack.get(depth) ?? null;
        parkedBack.delete(depth);
        set({ stack: state.stack.slice(0, -1), progress: null, overlays: g.list, parked: state.parked.slice(0, -1) });
      } else set({ stack: state.stack.slice(0, -1), progress: null });
      scrollTo(y);
      return true;
    }
    if (state.from) { nav.tab(state.from); return true; }
    if (state.tab !== HOME_TAB) { nav.tab(HOME_TAB); return true; }
    return false;
  },
  /** Tem para onde voltar dentro do app? */
  canGoBack() { return !!(state.overlays.length || state.stack.length || state.from || state.tab !== HOME_TAB); },
  /** Fecha tudo que está aberto por cima da aba. */
  home() { scrolls = []; forget(1); parkedBack.clear(); set({ stack: [], overlays: [], progress: null, parked: [] }); },
  /** Número fixo do overlay (chave do React). */
  idOf(o: Overlay) { let id = ids.get(o); if (id === undefined) { id = ++nextId; ids.set(o, id); } return id; },

  open(overlay: Overlay) { set({ overlays: [...state.overlays, overlay] }); },
  close() { set({ overlays: state.overlays.slice(0, -1) }); },
  setProgress(progress: number | null) { if (progress !== state.progress) set({ progress }); },

  /** Atalho: começar a avaliar um filme. */
  startQuiz(info: FilmInfo, opts: { rewatch?: RatedFilm | null; classic: boolean; help?: boolean }) {
    set({ overlays: [] });
    nav.push({ k: 'quiz', info, classic: opts.classic, rewatch: opts.rewatch || null, help: opts.help });
  },
  /** Página de um diretor, ator, roteirista... ou de uma produtora, com todos os filmes. */
  openPerson(kind: PersonKind, id: number, name: string, photo?: string) { nav.push({ k: 'person', kind, id, name, photo }); },
  /** Página do filme. Se ela já é a tela de baixo, só fecha o que está por cima. Senão, o que está aberto fica guardado embaixo. */
  openFilm(info: FilmInfo) {
    const top = state.stack[state.stack.length - 1];
    if (top?.k !== 'film' || fkey(top.info) !== fkey(info)) nav.push({ k: 'film', info });
    else set({ overlays: [] });
  },
  /** Perfil de um amigo. Se ele já é a tela de baixo, só fecha o que está por cima. Senão, o que está aberto fica guardado embaixo. */
  openFriend(id: string) {
    const top = state.stack[state.stack.length - 1];
    if (top?.k !== 'friend' || top.id !== id) nav.push({ k: 'friend', id });
    else set({ overlays: [] });
  },
};

export function useNav(): NavState {
  return useSyncExternalStore(nav.subscribe, () => state);
}
