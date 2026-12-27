// Estatísticas do ano ("2026 em filmes"): as contas a partir da lista de filmes e,
// para horas, gêneros, diretores e atores, os dados de cada filme no TMDB (guardados no aparelho).
import { useEffect, useState } from 'react';
import { cloud } from './cloud';
import { movieCredits, movieDetails, movieRatings } from './api';
import { entriesOf, fkey, isRated } from './films';
import { decade, decadeName } from './format';
import type { Entry, Film, RatedFilm } from './types';

/** O que interessa de cada filme no TMDB, em formato curto para caber no aparelho. */
interface Facts {
  /** Duração em minutos */
  r: number;
  /** Gêneros */
  g: string[];
  /** Diretores [id, nome, foto] */
  d: [number, string, string?][];
  /** Elenco principal [id, nome, foto] */
  a: [number, string, string?][];
  /** Nota do público no TMDB, já de 0 a 5 (sem ela quando há poucos votos) */
  p?: number;
}

const KEY = 'lanterninha.fatos.v3';
// A v1 não tinha a nota do público, e a v2 não tinha as fotos: somem para não ocupar espaço
try { ['v1', 'v2'].forEach((v) => localStorage.removeItem('lanterninha.fatos.' + v)); } catch { /* ok */ }
const MAX = 1500;
let store: Record<string, Facts> | null = null;

function load(): Record<string, Facts> {
  if (store) return store;
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, Facts>; } catch { store = {}; }
  if (!store || typeof store !== 'object') store = {};
  return store;
}
function save() {
  const s = load();
  const keys = Object.keys(s);
  // Guarda no máximo MAX filmes: os mais antigos (primeiros gravados) saem
  if (keys.length > MAX) keys.slice(0, keys.length - MAX).forEach((k) => delete s[k]);
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sem espaço: segue só na memória */ }
}

async function fetchFacts(id: number): Promise<Facts> {
  const [det, cred] = await Promise.all([movieDetails(id), movieCredits(id).catch(() => null)]);
  // A nota do público vem nos detalhes; enquanto o servidor novo não está no ar, pega na função de notas
  const vote = det.vote !== undefined ? det.vote : await movieRatings(id).then((r) => r.tmdb).catch(() => null);
  // A foto de quem dirigiu vem nos créditos, não nos detalhes
  const face = (id: number) => cred?.key.find((p) => p.id === id)?.photo || '';
  return {
    ...(vote != null ? { p: Math.round(vote * 5) / 10 } : {}),
    r: det.runtime || 0,
    g: det.genres,
    d: det.directors.map((p) => [p.id, p.name, face(p.id)] as [number, string, string]),
    a: (cred?.cast || []).filter((p) => p.id).slice(0, 5).map((p) => [p.id!, p.name, p.photo] as [number, string, string]),
  };
}

/**
 * Dados do TMDB para uma lista de filmes. Os que já estão no aparelho chegam na hora;
 * os outros são buscados de 6 em 6, e a tela vai se completando (done/total).
 */
export function useFacts(ids: number[]) {
  const key = ids.join(',');
  const [state, setState] = useState(() => ({ facts: pick(ids), done: 0 }));
  useEffect(() => {
    let alive = true;
    const s = load();
    const missing = ids.filter((id) => !s[id]);
    setState({ facts: pick(ids), done: ids.length - missing.length });
    if (!missing.length) return;
    let i = 0;
    let done = ids.length - missing.length;
    const worker = async () => {
      while (alive && i < missing.length) {
        const id = missing[i++];
        try { s[id] = await fetchFacts(id); } catch { /* fica sem esse filme */ }
        done++;
        if (alive && (done % 6 === 0 || done === ids.length)) setState({ facts: pick(ids), done });
      }
    };
    void Promise.all(Array.from({ length: 6 }, worker)).then(() => {
      save();
      if (alive) setState({ facts: pick(ids), done: ids.length });
    });
    return () => { alive = false; save(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { ...state, total: ids.length, loading: state.done < ids.length };
}
function pick(ids: number[]) {
  const s = load();
  const m = new Map<number, Facts>();
  ids.forEach((id) => s[id] && m.set(id, s[id]));
  return m;
}

/** Anos em que a pessoa tem algum filme no diário, do mais novo para o mais velho. */
export function diaryYears(films: Film[]): string[] {
  const ys = new Set<string>();
  entriesOf(films).forEach((h) => /^\d{4}/.test(h.d || '') && ys.add(h.d!.slice(0, 4)));
  return [...ys].sort((a, b) => b.localeCompare(a));
}

/** Todas as sessões de um ano. Filme revisto no mesmo ano aparece uma vez para cada sessão. */
export const entriesOfYear = (films: Film[], year: string): Entry[] =>
  entriesOf(films).filter((h) => (h.d || '').startsWith(year));

/** Os filmes vistos num ano (com nota e "Já vi"), um de cada: quem foi revisto entra com a última sessão daquele ano. */
export function filmsOfYear(films: Film[], year: string): Entry[] {
  const last = new Map<string, Entry>();
  entriesOfYear(films, year).forEach((h) => {
    const cur = last.get(fkey(h));
    if (!cur || h.d! > cur.d!) last.set(fkey(h), h);
  });
  return [...last.values()];
}

export interface Rank<T = string | number> {
  key: T;
  label: string;
  /** Quantos filmes */
  n: number;
  films: Film[];
  /** Média das suas notas nesses filmes (0 se nenhum tem nota) */
  avg: number;
  /** Quantos têm nota */
  rated: number;
  /** Foto, quando o grupo é uma pessoa */
  photo?: string;
}
/** Os dois jeitos de ver um grupo: os mais vistos e os de maior nota média. */
export interface Ranks { seen: Rank[]; liked: Rank[] }

/** Média das suas notas (0 se nenhum tem nota) */
export const avgOf = (films: Film[]) => {
  const r = films.filter(isRated);
  return r.length ? r.reduce((t, h) => t + h.s, 0) / r.length : 0;
};
interface Group { label: string; films: Film[]; photo?: string }
const toRanks = <T,>(groups: Map<T, Group>): Rank<T>[] =>
  [...groups.entries()].map(([key, g]) => ({
    key, label: g.label, n: g.films.length, films: g.films, avg: avgOf(g.films), rated: g.films.filter(isRated).length, photo: g.photo,
  }));

/**
 * Mais vistos (mais filmes primeiro; empate pela ordem do nome) e Maior nota (média, só com 2 notas ou mais,
 * para um filme só não decidir). `min` = mínimo de filmes para entrar nos mais vistos.
 */
function ranks<T extends string | number>(groups: Map<T, Group>, top: number, min: number): Ranks {
  const all = toRanks(groups);
  return {
    seen: all.filter((r) => r.n >= min).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, top),
    liked: all.filter((r) => r.rated >= 2).sort((a, b) => b.avg - a.avg || b.rated - a.rated).slice(0, top),
  };
}
function add<T>(m: Map<T, Group>, key: T, label: string, h: Film, photo?: string) {
  const g = m.get(key);
  if (g) { g.films.push(h); g.photo ||= photo; }
  else m.set(key, { label, films: [h], photo });
}

export const NOTES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

/** Tudo o que a tela do ano mostra, calculado de uma vez. */
export function yearStats(films: Film[], facts: Map<number, Facts>) {
  const rated = films.filter(isRated);
  const factOf = (h: Film) => (h.id ? facts.get(h.id) : undefined);

  const months: Film[][] = Array.from({ length: 12 }, () => []);
  films.forEach((h) => months[+h.d!.slice(5, 7) - 1]?.push(h));

  const notes: RatedFilm[][] = NOTES.map((s) => rated.filter((h) => h.s === s));

  const minutes = films.reduce((t, h) => t + (factOf(h)?.r || 0), 0);
  const avg = rated.length ? rated.reduce((t, h) => t + h.s, 0) / rated.length : 0;

  const genres = new Map<string, Group>();
  const directors = new Map<number, Group>();
  const actors = new Map<number, Group>();
  films.forEach((h) => {
    const f = factOf(h);
    if (!f) return;
    f.g.forEach((g) => add(genres, g, g, h));
    f.d.forEach(([id, name, photo]) => add(directors, id, name, h, photo));
    f.a.forEach(([id, name, photo]) => add(actors, id, name, h, photo));
  });

  const decades = new Map<string, Group>();
  films.forEach((h) => {
    const d = decade(h.y);
    if (d) add(decades, d, decadeName(d), h);
  });

  const where = (['cine', 'casa', 'outro'] as const).map((w) => ({ key: w, films: films.filter((h) => h.w === w) }));

  // Do contra: onde a sua nota mais fugiu da do público (1 estrela ou mais de diferença)
  const vs = rated
    .filter((h) => factOf(h)?.p != null)
    .map((h) => ({ h, pub: factOf(h)!.p!, gap: h.s - factOf(h)!.p! }));
  const above = vs.filter((x) => x.gap >= 1).sort((a, b) => b.gap - a.gap).slice(0, 3);
  const below = vs.filter((x) => x.gap <= -1).sort((a, b) => a.gap - b.gap).slice(0, 3);

  return {
    count: films.length,
    hours: Math.round(minutes / 60),
    avg,
    months,
    notes,
    genres: ranks(genres, 6, 1),
    // Diretor e ator só entram com 2 filmes ou mais (um filme só não diz muito)
    directors: ranks(directors, 5, 2),
    actors: ranks(actors, 5, 2),
    decades: toRanks(decades).sort((a, b) => String(b.key).localeCompare(String(a.key))),
    where,
    contra: { above, below, compared: vs.length },
  };
}
/** Os filmes do topo da tela: as maiores notas do ano (em empate, os mais recentes). Sem nota, os últimos vistos. */
export const topFilms = (films: Film[], n = 3): Film[] =>
  [...films].sort((a, b) => (b.s || 0) - (a.s || 0) || (b.d || '').localeCompare(a.d || '')).slice(0, n);

export type YearStatsData = ReturnType<typeof yearStats>;

/**
 * Meta de filmes por ano. Fica no Supabase (tabela goals, só o dono lê) e uma cópia no aparelho,
 * para aparecer na hora e funcionar sem internet.
 */
const GOAL_KEY = 'lanterninha.meta.v1';
const readGoals = (): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(GOAL_KEY) || '{}') as Record<string, number>; } catch { return {}; }
};
const writeGoals = (g: Record<string, number>) => {
  try { localStorage.setItem(GOAL_KEY, JSON.stringify(g)); } catch { /* modo privado: segue sem a cópia */ }
};
const okGoal = (n: unknown) => (Number.isInteger(n) && (n as number) > 0 ? (n as number) : 0);

/** A meta de um ano e um jeito de mudar. Mostra a cópia do aparelho e confere a da nuvem logo depois. */
export function useGoal(year: string) {
  const [goal, setLocal] = useState(() => okGoal(readGoals()[year]));
  const [err, setErr] = useState('');
  useEffect(() => {
    let alive = true;
    void cloud.goals().then((remote) => {
      if (!alive || !remote) return;
      const local = okGoal(readGoals()[year]);
      const there = okGoal(remote[year]);
      if (there) {
        writeGoals({ ...readGoals(), [year]: there });
        setLocal(there);
      } else if (local) {
        // Meta criada antes de existir a nuvem: sobe agora
        void cloud.saveGoal(year, local);
      }
    });
    return () => { alive = false; };
  }, [year]);
  const save = async (n: number) => {
    const v = n > 0 ? Math.min(9999, Math.round(n)) : 0;
    const g = readGoals();
    if (v) g[year] = v;
    else delete g[year];
    writeGoals(g);
    setLocal(v);
    setErr(await cloud.saveGoal(year, v));
  };
  return { goal, save, err };
}

/** Como está a meta: quanto falta, se está no ritmo e com quantos filmes fecha o ano nesse ritmo. */
export function goalPace(year: string, count: number, goal: number, now = new Date()) {
  const y = +year;
  const start = new Date(y, 0, 1).getTime();
  const end = new Date(y + 1, 0, 1).getTime();
  const t = Math.min(end, Math.max(start, now.getTime()));
  const part = (t - start) / (end - start);
  const past = now.getFullYear() > y;
  const daysLeft = Math.max(0, Math.ceil((end - t) / 86400000));
  const left = Math.max(0, goal - count);
  return {
    past,
    done: count >= goal,
    left,
    /** Quanto do ano já passou, de 0 a 1 (é onde fica o risco "hoje" na barra) */
    part,
    /** Positivo: filmes à frente do ritmo; negativo: atrás */
    ahead: Math.round(count - goal * part),
    /** Com quantos filmes fecha o ano, mantendo o ritmo atual */
    projected: part > 0.02 ? Math.round(count / part) : 0,
    /** O que falta, em linguagem de gente: "4 filmes por semana", "1 filme a cada 10 dias" */
    need: needText(left, daysLeft),
  };
}

/** O ritmo de uma meta no ano todo, para ajudar a escolher: "cerca de 1 por semana" */
export function yearRhythm(goal: number): string {
  if (goal >= 330) return `cerca de ${Math.round(goal / 365) || 1} por dia`;
  if (goal >= 40) return `cerca de ${Math.round(goal / 52)} por semana`;
  if (goal >= 9) return `cerca de ${Math.round(goal / 12)} por mês`;
  return '';
}

function needText(left: number, days: number): string {
  if (!left || !days) return '';
  const films = (n: number) => `${n} ${n === 1 ? 'filme' : 'filmes'}`;
  // Última semana do ano: não adianta falar em "por semana"
  if (days <= 7) return `${films(left)} até o fim do ano`;
  const perWeek = left / (days / 7);
  if (perWeek >= 1) return `${films(Math.ceil(perWeek))} por semana`;
  return `1 filme a cada ${Math.floor(days / left)} dias`;
}

const DAY = 86400000;
const dayNum = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / DAY;
const isoOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

/**
 * Marcos e sequências, no estilo Duolingo: a maior sequência de dias seguidos com filme, a sequência
 * de agora, o dia da semana favorito e os filmes de número redondo (10º, 25º, 50º…).
 * Recebe as sessões do ano (entriesOfYear): rever conta como um dia com filme, mas não como um filme a mais nos marcos.
 */
export function marks(films: Film[], year: string, now = new Date()) {
  const dated = films.filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.d || ''));
  const byDate = [...dated].sort((a, b) => a.d!.localeCompare(b.d!) || (a.ts || 0) - (b.ts || 0));
  const days = new Map<number, Film[]>();
  byDate.forEach((h) => {
    const k = dayNum(h.d!);
    days.set(k, [...(days.get(k) || []), h]);
  });
  const keys = [...days.keys()].sort((a, b) => a - b);

  // Maior sequência (em empate, a mais recente)
  let best = { len: 0, from: 0, to: 0 };
  let from = keys[0];
  keys.forEach((k, i) => {
    if (i && k !== keys[i - 1] + 1) from = k;
    if (k - from + 1 >= best.len) best = { len: k - from + 1, from, to: k };
  });
  const range = (a: number, b: number) => keys.filter((k) => k >= a && k <= b).flatMap((k) => days.get(k)!);

  // Sequência de agora: conta para trás a partir de hoje (ou de ontem, se ainda não viu nada hoje)
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
  let current = 0;
  let seenToday = false;
  if (String(now.getFullYear()) === year) {
    seenToday = days.has(today);
    let k = seenToday ? today : today - 1;
    while (days.has(k)) { current++; k--; }
  }

  // Dia da semana (0 = domingo)
  const week: Film[][] = Array.from({ length: 7 }, () => []);
  byDate.forEach((h) => week[new Date(dayNum(h.d!) * DAY).getUTCDay()].push(h));

  const once = new Set<string>();
  const firsts = byDate.filter((h) => !once.has(fkey(h)) && once.add(fkey(h)));
  const MILESTONES = [10, 25, 50, 75, 100, 150, 200, 250, 300, 365, 400, 500, 750, 1000];
  return {
    streak: best.len > 1 ? { len: best.len, from: isoOf(best.from), to: isoOf(best.to), films: range(best.from, best.to) } : null,
    current: current > 1 ? { len: current, seenToday, films: range(today - current - (seenToday ? -1 : 0), today) } : null,
    week,
    first: byDate[0] as Film | undefined,
    last: byDate[byDate.length - 1] as Film | undefined,
    milestones: MILESTONES.filter((n) => n <= firsts.length).map((n) => ({ n, h: firsts[n - 1] })),
  };
}
