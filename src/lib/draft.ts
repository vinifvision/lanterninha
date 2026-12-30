// Rascunhos: o que a pessoa está escrevendo ou ajeitando fica guardado no aparelho até ela salvar ou descartar.
// Assim nada se perde se o app fechar no meio. Só fica no aparelho: não vai para a nuvem nem aparece para os amigos.
// Três tipos: o texto das reviews (drafts), as mudanças do Editar do filme ainda sem "Pronto" (editDrafts)
// e os votos do Lanterninha de Ouro ainda não enviados (ouro-rascunho.ts).
import type { Session } from './session';
import type { Where } from './types';

const KEY = 'lantRascunhos';
const EDITS = 'lantEdicoes';
/** Os votos: quem lê e escreve é o ouro-rascunho.ts. Aqui só entra no apagar tudo e no aviso de "tem algo não salvo". */
export const OURO_KEY = 'lantOuro';
const hasOuro = () => { try { return !!localStorage.getItem(OURO_KEY); } catch { return false; } };
/** Guarda só os últimos, para não encher o aparelho. */
const MAX = 20;

export interface Draft { key: string; note: string; sp: boolean }

function load(): Draft[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return (raw as (Partial<Draft> | null)[])
      .filter((d): d is Draft => !!d && typeof d.key === 'string' && typeof d.note === 'string')
      .map((d) => ({ key: d.key, note: d.note.slice(0, 5000), sp: d.sp === true }));
  } catch { return []; }
}
function store(list: Draft[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    else localStorage.removeItem(KEY);
  } catch { /* sem espaço ou modo privado: segue sem rascunho */ }
}

export const drafts = {
  /** O rascunho de um filme (a chave é a do draftKey, em lib/films), se houver. */
  get(key: string): Draft | null { return load().find((d) => d.key === key) || null; },
  clear(key: string) { store(load().filter((d) => d.key !== key)); },
  /** Filme apagado: somem os rascunhos de todas as vezes em que ele foi visto. */
  clearFilm(key: string) { store(load().filter((d) => d.key !== key && !d.key.startsWith(key + '#'))); },
  /** As sessões de um filme mudaram de ordem: cada rascunho (texto e edição) troca de chave junto com a sua. */
  rename(keys: Map<string, string>) {
    const moved = <T extends { key: string }>(list: T[]) => list.map((d) => ({ ...d, key: keys.get(d.key) ?? d.key }));
    store(moved(load()));
    storeEdits(moved(loadEdits()));
  },
  /** Sair da conta: os rascunhos não podem aparecer para outra pessoa no mesmo aparelho. */
  clearAll() { store([]); try { localStorage.removeItem(EDITS); localStorage.removeItem(OURO_KEY); } catch { /* ok */ } },
  /** Guarda o texto se ele for diferente da review já salva. Se ficou igual, não há o que guardar. */
  keep(key: string, note: string, sp: boolean, saved: { note?: string; sp?: boolean }) {
    const rest = load().filter((d) => d.key !== key);
    const same = note.trim() === (saved.note || '') && (!note.trim() || sp === !!saved.sp);
    store(same ? rest : [{ key, note, sp }, ...rest]);
  },
};

// ---------- Editar do filme: data, lugar, ingresso e com quem, enquanto a pessoa não toca em "Pronto"

export interface EditDraft { key: string; s: Session }

const WHERE: Where[] = ['cine', 'casa', 'outro'];
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : []);

/** Confere o que veio do aparelho: só passa o que tem o formato certo. */
function cleanSession(v: unknown): Session {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const s: Session = {};
  if (WHERE.includes(r.w as Where)) s.w = r.w as Where;
  if (typeof r.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.d)) s.d = r.d;
  const tk = (r.tk && typeof r.tk === 'object' ? r.tk : null) as Record<string, unknown> | null;
  if (tk) {
    const t: NonNullable<Session['tk']> = {};
    if (typeof tk.cine === 'string' && tk.cine.trim()) t.cine = tk.cine.slice(0, 60);
    const w = ids(tk.with);
    if (w.length) t.with = w;
    if (t.cine || t.with) s.tk = t;
  }
  const com = ids(r.com);
  if (com.length) s.com = com;
  return s;
}
function loadEdits(): EditDraft[] {
  try {
    const raw = JSON.parse(localStorage.getItem(EDITS) || '[]') as unknown;
    if (!Array.isArray(raw)) return [];
    return (raw as ({ key?: unknown; s?: unknown } | null)[])
      .filter((d): d is { key: string; s: unknown } => !!d && typeof d.key === 'string')
      .map((d) => ({ key: d.key, s: cleanSession(d.s) }));
  } catch { return []; }
}
function storeEdits(list: EditDraft[]) {
  try {
    if (list.length) localStorage.setItem(EDITS, JSON.stringify(list.slice(0, MAX)));
    else localStorage.removeItem(EDITS);
  } catch { /* sem espaço ou modo privado: segue sem rascunho */ }
}

/** Tem algo escrito ou mudado que ainda só existe neste aparelho? */
export const hasDrafts = () => load().length + loadEdits().length > 0 || hasOuro();

export const editDrafts = {
  get(key: string): Session | null { return loadEdits().find((d) => d.key === key)?.s || null; },
  keep(key: string, s: Session) { storeEdits([{ key, s: cleanSession(s) }, ...loadEdits().filter((d) => d.key !== key)]); },
  clear(key: string) { storeEdits(loadEdits().filter((d) => d.key !== key)); },
  clearFilm(key: string) { storeEdits(loadEdits().filter((d) => d.key !== key && !d.key.startsWith(key + '#'))); },
};
