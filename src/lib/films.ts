// Guarda os filmes no aparelho (localStorage) e avisa a interface quando algo muda.
import { useSyncExternalStore } from 'react';
import { drafts } from './draft';
import { pastDate, POSTER_PATH, today, UUID } from './format';
import type { Entry, Film, FilmInfo, FilmState, PastSession, RatedFilm, Ticket } from './types';

const KEY = 'notaFilmeV2';
const DAY = 86_400_000;
/** Quantas vezes anteriores um filme guarda. Com review grande em todas, ainda cabe no limite do banco (supabase-sessoes.sql). */
const MAX_OLD = 30;

/** Os dados de uma vez em que o filme foi visto, sem os do filme (título, pôster...). */
function sessionPart(f: RatedFilm): PastSession {
  const o: PastSession = { s: f.s };
  if (f.ts) o.ts = f.ts;
  if (f.d) o.d = f.d;
  if (f.w) o.w = f.w;
  if (f.tk) o.tk = f.tk;
  if (f.com) o.com = f.com;
  if (f.note) { o.note = f.note; if (f.sp) o.sp = true; }
  return o;
}

/** As vezes anteriores de um filme. O "Revi" antigo só guardava a nota anterior: ela vira uma sessão só com a nota. */
export const pastOf = (f: Film): PastSession[] => f.old || (f.p ? [{ s: f.p }] : []);

/** Reassistiu: a vez que era a atual vai para o começo das anteriores. */
export const pushPast = (f: RatedFilm): PastSession[] => [sessionPart(f), ...pastOf(f)].slice(0, MAX_OLD);

/** Põe os dados de uma sessão como a que vale no filme (nota, data, review...). */
function setCurrent(film: Film, { s, ts, d, w, tk, com, note, sp }: PastSession) {
  Object.assign(film, { s, ts: ts ?? film.ts, d, w, tk, com, note, sp, nts: undefined });
}

/** A ordem certa das sessões: quem manda é a data em que você viu, não a ordem em que registrou.
 *  Devolve as posições (0 é a sessão do próprio filme) ou null se já está certo.
 *  Sessão sem data não sai do lugar: não dá para saber quando foi. */
function dateOrder(film: Film): number[] | null {
  const all: Pick<Film, 'd' | 'ts'>[] = [film, ...pastOf(film)];
  const dated = all.map((_, i) => i).filter((i) => all[i].d);
  const sorted = [...dated].sort((a, b) => all[b].d!.localeCompare(all[a].d!) || (all[b].ts || 0) - (all[a].ts || 0));
  if (sorted.every((x, i) => x === dated[i])) return null;
  const order = all.map((_, i) => i);
  dated.forEach((slot, i) => { order[slot] = sorted[i]; });
  return order;
}

/** Arruma as sessões do filme na ordem dada. A primeira passa a ser a que vale. */
function reorder(film: RatedFilm, order: number[]) {
  const all = [sessionPart(film), ...pastOf(film)];
  const [current, ...past] = order.map((i) => all[i]);
  setCurrent(film, current);
  film.old = past;
  film.p = past[0].s;
}

// Cada sessão tem um número: 0 é a mais antiga guardada, e a última (os dados do próprio filme) é pastOf(film).length.
// Mudou a data e a ordem mudou, o número muda junto (films.settle).

/** A sessão de um filme pelo número, pronta para editar. A última é o próprio filme. */
export function sessionAt(film: RatedFilm, no: number): RatedFilm | PastSession {
  const past = pastOf(film);
  if (no >= past.length) return film;
  if (!film.old) film.old = past; // vinha do "Revi" antigo (só a nota anterior): passa a existir de verdade
  return past[past.length - 1 - no];
}

/** Quantas vezes você viu o filme. Pode ser mais do que as sessões guardadas, por causa do "Revi" antigo. */
export const timesSeen = (film: Film) => Math.max(film.n || 1, pastOf(film).length + 1);

/** "Primeira vez", "Segunda vez"... pelo número da sessão. */
export function nthTime(film: Film, no: number): string {
  const nth = timesSeen(film) - (pastOf(film).length - no);
  return ['Primeira', 'Segunda', 'Terceira'][nth - 1]?.concat(' vez') ?? `${nth}ª vez`;
}

/** Todas as sessões dos filmes já vistos, cada uma no formato de um filme, com a sua nota, data, lugar e review.
 *  É a base do Diário, das reviews e das estatísticas. São cópias: para mudar uma sessão, use sessionAt. */
export const entriesOf = (list: Film[]): Entry[] => list.flatMap((f): Entry[] => {
  if (f.st === 'want') return [];
  const past = pastOf(f);
  if (!past.length) return [f];
  const { t, c, id, y, o, img, col } = f;
  const seen = timesSeen(f);
  return [f, ...past].map((x, i) => ({
    ...(i ? { t, c, id, y, o, img, col, ...x } : f), no: past.length - i, again: seen - i > 1, past: i > 0, film: f,
  }));
});

/** Chave do rascunho: cada sessão tem o seu, para o texto de uma não aparecer na outra. Sem número, é a última. */
export const draftKey = (filmKey: string, film?: Film | null, no = film ? pastOf(film).length : 0) => filmKey + (no ? '#' + no : '');

/** Todas as idas ao cinema para ver o filme com amigos marcados, da mais nova para a mais antiga. */
export const cineSessions = (film: Film): (Film | PastSession)[] =>
  [film, ...(film.old || [])].filter((x) => x.w === 'cine' && !!x.tk?.with?.length);

/** Amigos que marcaram você neste filme. O aviso é do filme, não da sessão: vale para a primeira ida ao cinema.
 *  Sem número, confere a última sessão. */
export const taggedBy = (film: Film | null | undefined, ids: string[] = [], no = film ? pastOf(film).length : 0) => {
  const past = film ? pastOf(film) : [];
  return past.slice(past.length - no).some((x) => x.w === 'cine') ? [] : ids;
};

/** Momento real: nem infinito, nem mais de um dia no futuro (o que prenderia o filme no topo da lista). */
const isMoment = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= Date.now() + DAY;

/** Deixa passar só o que está no formato esperado. Tudo que entra no app (aparelho, nuvem, backup) passa por aqui. */
export function cleanFilm(x: unknown): Film | null {
  const r = x as Record<string, unknown> | null;
  if (!r || typeof r.t !== 'string' || !r.t.trim()) return null;
  const st: FilmState | '' = r.st === 'want' || r.st === 'seen' ? r.st : '';
  // Só número (ou texto com número, como "4.5"). `true`, listas e afins viravam nota sem querer.
  const s = typeof r.s === 'number' || (typeof r.s === 'string' && /^\d+(\.\d+)?$/.test(r.s)) ? Math.round(Number(r.s) * 2) / 2 : NaN;
  if (!st && !(s >= 0.5 && s <= 5)) return null;
  const e: Film = st ? { t: r.t.trim().slice(0, 120), st, c: !!r.c } : { t: r.t.trim().slice(0, 120), s, c: !!r.c };
  if (st && typeof r.by === 'string' && r.by.trim()) e.by = r.by.trim().slice(0, 44);
  if (Number.isInteger(r.id) && (r.id as number) > 0) e.id = r.id as number;
  if (typeof r.y === 'string' && /^\d{4}$/.test(r.y)) e.y = r.y;
  if (typeof r.o === 'string') e.o = r.o.slice(0, 160);
  if (typeof r.img === 'string' && POSTER_PATH.test(r.img)) e.img = r.img;
  if (typeof r.p === 'number' && r.p >= 0.5 && r.p <= 5) e.p = Math.round(r.p * 2) / 2;
  if (Number.isInteger(r.n) && (r.n as number) > 1) e.n = Math.min(r.n as number, 999);
  // Dia que existe e que já chegou (data no futuro vira hoje).
  const d = pastDate(r.d);
  if (d) e.d = d;
  if (typeof r.col === 'string' && /^#[0-9a-f]{6}$/.test(r.col)) e.col = r.col;
  if (isMoment(r.ts)) e.ts = Math.round(r.ts);
  if (typeof r.note === 'string' && r.note.trim()) e.note = r.note.trim().slice(0, 5000);
  if (e.note && r.sp === true) e.sp = true;
  if (e.note && isMoment(r.nts)) e.nts = Math.round(r.nts);
  if (r.w === 'cine' || r.w === 'casa' || r.w === 'outro') e.w = r.w;
  if (e.w === 'cine' && r.tk && typeof r.tk === 'object') {
    const t = r.tk as Record<string, unknown>, tk: Ticket = {};
    if (typeof t.cine === 'string' && t.cine.trim()) tk.cine = t.cine.trim().slice(0, 60);
    if (Array.isArray(t.with)) {
      const w = t.with.filter((x): x is string => typeof x === 'string' && UUID.test(x)).slice(0, 12);
      if (w.length) tk.with = w;
    }
    if (tk.cine || tk.with) e.tk = tk;
  }
  if (Array.isArray(r.com)) {
    const com = r.com.filter((x): x is string => typeof x === 'string' && UUID.test(x)).slice(0, 12);
    if (com.length) e.com = com;
  }
  // As vezes anteriores passam pelas mesmas regras de um filme avaliado. Fica por último: a ordem dos campos entra no fhash.
  if (!st && Array.isArray(r.old)) {
    const old = r.old.slice(0, MAX_OLD)
      .map((x) => (x && typeof x === 'object' ? cleanFilm({ ...x, t: '-', st: undefined, old: undefined }) : null))
      .filter(isRated).map(sessionPart);
    if (old.length) e.old = old;
  }
  // Sessões fora da ordem das datas se arrumam aqui. Passa de novo pela limpeza para os campos ficarem na ordem de sempre (fhash).
  const order = isRated(e) ? dateOrder(e) : null;
  if (order) { reorder(e as RatedFilm, order); return cleanFilm(e); }
  return e;
}

/** Chave única de um filme: pelo id do TMDB quando existe, senão pelo título. */
export const fkey = (h: FilmInfo) => (h.id ? 'm' + h.id : 't:' + h.t.toLowerCase());
export const isRated = (h: Film | null | undefined): h is RatedFilm => !!h && !h.st && typeof h.s === 'number';
export const toInfo = (h: FilmInfo): FilmInfo => ({ id: h.id || null, t: h.t, y: h.y || '', o: h.o || '', img: h.img || '' });

/** Impressão digital do conteúdo de um filme, para saber o que mudou desde a última sincronização. */
export function fhash(h: Film): string {
  const j = JSON.stringify(cleanFilm(h) || h);
  let x = 5381;
  for (let i = 0; i < j.length; i++) x = ((x << 5) + x + j.charCodeAt(i)) | 0;
  return x + ':' + j.length;
}

function load(): Film[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]') as unknown[];
    const list = (Array.isArray(raw) ? raw : []).map(cleanFilm).filter((f): f is Film => !!f);
    list.forEach((h, i) => { if (!h.ts) h.ts = Date.now() - i * 1000; });
    return list;
  } catch {
    return [];
  }
}

let hist: Film[] = load();
let version = 0;
const listeners = new Set<() => void>();
let onLocalChange: (() => void) | null = null;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(hist)); } catch { /* sem espaço ou modo privado: segue só na memória */ }
}
function emit() {
  version++;
  listeners.forEach((l) => l());
}

export const films = {
  get all(): Film[] { return hist; },
  rated(): RatedFilm[] { return hist.filter(isRated); },
  find(info: FilmInfo): Film | null { const k = fkey(info); return hist.find((h) => fkey(h) === k) || null; },

  /** Chamar depois de mexer em um filme: grava, redesenha e agenda o envio para a nuvem. */
  save() { persist(); emit(); onLocalChange?.(); },

  /** Troca a lista inteira sem agendar envio (usado pela sincronização e pelo sair da conta). */
  replaceAll(list: Film[]) { hist = list; persist(); emit(); },

  remove(film: Film) { hist = hist.filter((h) => h !== film); films.save(); },

  /** Apaga uma sessão. Se for a última, a anterior volta a ser a que vale (nota, data, review...). */
  removeSession(film: RatedFilm, no: number) {
    const past = pastOf(film).slice();
    if (!past.length) { films.remove(film); return; }
    const gone = no >= past.length ? 0 : past.length - 1 - no;
    if (no >= past.length) setCurrent(film, past[0]);
    past.splice(gone, 1);
    const n = timesSeen(film) - 1;
    film.old = past.length ? past : undefined;
    film.p = past[0]?.s;
    film.n = n > 1 && past.length ? n : undefined;
    films.save();
  },

  /** Põe as sessões de cada filme na ordem das datas. Chamar quando a pessoa termina de avaliar ou de editar, nunca no meio:
   *  a sessão que está na tela pode deixar de ser a última. Os rascunhos acompanham a sessão deles. */
  settle() {
    let changed = false;
    for (const f of hist) {
      const order = isRated(f) ? dateOrder(f) : null;
      if (!order) continue;
      const k = fkey(f), last = order.length - 1;
      drafts.rename(new Map(order.map((from, to) => [draftKey(k, f, last - from), draftKey(k, f, last - to)])));
      reorder(f as RatedFilm, order);
      changed = true;
    }
    if (changed) films.save();
  },

  /** Coloca um filme avaliado no topo, substituindo o registro anterior do mesmo filme. */
  putRated(entry: RatedFilm): Film | null {
    const k = fkey(entry);
    const replaced = hist.find((h) => fkey(h) === k) || null;
    hist = hist.filter((h) => h !== replaced);
    hist.unshift(entry);
    films.save();
    return replaced;
  },

  /** Desfaz um `putRated` (a pessoa cancelou a avaliação). Acha pela chave: a sincronização pode ter trocado o registro. */
  undoRated(entry: FilmInfo, replaced: Film | null) {
    const k = fkey(entry);
    hist = hist.filter((h) => fkey(h) !== k);
    if (replaced) hist.unshift(replaced);
    films.save();
  },

  /** Cria ou atualiza um filme sem nota. Nunca rebaixa um filme já avaliado.
   *  Filme já visto fica como está (data, ingresso). Só volta para "Quero ver" com `unsee`, depois de a pessoa confirmar.
   *  `day`: quando viu. Vazio = sem data, para quando a pessoa só diz que já viu, sem dizer quando (ex.: na votação). */
  setStatus(info: FilmInfo, st: FilmState, by?: string, unsee = false, day = today()): Film {
    const cur = films.find(info);
    if (cur && !cur.st) return cur;
    if (cur?.st === 'seen' && (st === 'seen' || !unsee)) return cur;
    const e: Film = { t: info.t, st, c: false, ts: Date.now() };
    if (info.id) { e.id = info.id; if (info.y) e.y = info.y; if (info.o) e.o = info.o; if (info.img) e.img = info.img; }
    const seenOn = st === 'seen' && (cur?.d || day);
    if (seenOn) e.d = seenOn;
    if (st === 'want') { const b = by || cur?.by; if (b) e.by = b; }
    hist = hist.filter((h) => h !== cur);
    hist.unshift(e);
    films.save();
    return e;
  },

  /** Dá a nota a um filme marcado só como visto, sem passar pela tela de avaliar. A data, o lugar e o ingresso continuam. */
  rateSeen(film: Film, s: number, classic: boolean) {
    if (film.st !== 'seen') return;
    const { st: _st, by: _by, ...rest } = film;
    films.putRated({ ...rest, s, c: classic, ts: Date.now() });
  },

  /** O amigo confirmou que viu junto: o filme entra como visto no cinema (a nota, se houver, fica como está). */
  fromTag(info: FilmInfo, cine: string, seen: string): Film {
    let cur = films.find(info);
    if (!cur || cur.st === 'want') {
      const e: Film = { t: info.t, st: 'seen', c: false, ts: Date.now() };
      if (info.id) { e.id = info.id; if (info.y) e.y = info.y; if (info.o) e.o = info.o; if (info.img) e.img = info.img; }
      const old = cur;
      hist = hist.filter((h) => h !== old);
      hist.unshift(e);
      cur = e;
    }
    cur.w = 'cine';
    if (cine && !cur.tk?.cine) cur.tk = { ...cur.tk, cine };
    const d = pastDate(seen);
    if (d && !cur.d) cur.d = d;
    films.save();
    return cur;
  },

  /** Junta um backup aos filmes atuais. Devolve quantos entraram e quantos foram atualizados.
   *  Nunca rebaixa um filme já avaliado (um backup antigo com ele no "Quero ver" não apaga a nota)
   *  nem troca por uma versão com menos vezes vistas (um backup de antes de você rever). */
  merge(incoming: Film[]): { added: number; updated: number } {
    let added = 0, updated = 0;
    incoming.slice().reverse().forEach((f) => {
      if (!f.ts) f.ts = Date.now();
      const i = hist.findIndex((h) => fkey(h) === fkey(f));
      if (i >= 0 && isRated(hist[i]) && !isRated(f)) return;
      if (i >= 0 && pastOf(hist[i]).length > pastOf(f).length) return;
      if (i >= 0) { hist[i] = f; updated++; } else { hist.unshift(f); added++; }
    });
    films.save();
    return { added, updated };
  },

  setLocalChangeHandler(fn: () => void) { onLocalChange = fn; },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
};

/** Hook: devolve a lista de filmes e redesenha o componente quando ela muda. */
export function useFilms(): Film[] {
  useSyncExternalStore(films.subscribe, () => version);
  return hist;
}
