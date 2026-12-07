// Rascunho das reviews: o que a pessoa está escrevendo fica guardado no aparelho até ela salvar ou descartar.
// Assim nada se perde se o app fechar no meio. Só fica no aparelho: não vai para a nuvem nem aparece para os amigos.
const KEY = 'lantRascunhos';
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
  /** O rascunho de um filme (a chave é a do fkey), se houver. */
  get(key: string): Draft | null { return load().find((d) => d.key === key) || null; },
  clear(key: string) { store(load().filter((d) => d.key !== key)); },
  /** Sair da conta: os rascunhos não podem aparecer para outra pessoa no mesmo aparelho. */
  clearAll() { store([]); },
  /** Guarda o texto se ele for diferente da review já salva. Se ficou igual, não há o que guardar. */
  keep(key: string, note: string, sp: boolean, saved: { note?: string; sp?: boolean }) {
    const rest = load().filter((d) => d.key !== key);
    const same = note.trim() === (saved.note || '') && (!note.trim() || sp === !!saved.sp);
    store(same ? rest : [{ key, note, sp }, ...rest]);
  },
};
