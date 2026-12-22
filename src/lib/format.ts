import type { FilmState, Profile } from './types';

export const LABELS: Record<number, string> = {
  5: 'Obra-prima', 4.5: 'Excelente', 4: 'Muito bom', 3.5: 'Bom', 3: 'Legal',
  2.5: 'Mediano', 2: 'Fraco', 1.5: 'Ruim', 1: 'Muito ruim', 0.5: 'Desastre',
};
export const STATE: Record<FilmState, string> = { want: 'Quero ver', seen: 'Já vi' };
export const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const STAR_PATH = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const POSTER_PATH = /^\/[\w.-]+$/;

/** "No Lanterninha desde novembro de 2026", no fuso de quem está vendo. Vazio se a data não for válida. */
export function sinceText(iso?: string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `No Lanterninha desde ${MONTHS[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`;
}

/** AAAA-MM-DD → "março de 2024" */
export const monthYear = (iso: string) => `${MONTHS[+iso.slice(5, 7) - 1].toLowerCase()} de ${iso.slice(0, 4)}`;

/** AAAA-MM-DD → "11 dez", com o ano quando não é o atual: "14 mar 2024" */
export const dayMonth = (iso: string) => {
  const y = iso.slice(0, 4);
  return `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1].slice(0, 3).toLowerCase()}${y === today().slice(0, 4) ? '' : ` ${y}`}`;
};

export const pad = (n: number) => String(n).padStart(2, '0');
/** Nota com vírgula, do jeito brasileiro: 4,5 */
export const fmt = (n: number) => String(n).replace('.', ',');
export const clamp = (n: number) => Math.min(5, Math.max(0.5, n));
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
/** Data em que viu o filme: só um dia que existe e que já chegou. Data no futuro vira hoje; o resto, nada. */
export const pastDate = (iso: unknown): string | undefined => {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setFullYear(y); // anos abaixo de 100 não viram 19xx
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return undefined;
  const t = today();
  return iso > t ? t : iso;
};
/** O filme ainda não estreou: a data de estreia (AAAA-MM-DD) é depois de hoje. Sem data, conta como lançado. */
export const notOutYet = (release?: string): boolean =>
  typeof release === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(release) && release > today();
/** Década do lançamento pelo ano do filme: "1994" → "1990". Vazio se não tiver ano. */
export const decade = (year?: string) => (/^\d{4}/.test(year || '') ? year!.slice(0, 3) + '0' : '');
/** "1990" → "Anos 90"; "2010" → "Anos 2010" */
export const decadeName = (d: string) => (+d < 2000 ? `Anos ${d.slice(2)}` : `Anos ${d}`);
/** AAAA-MM-DD → DD/MM/AAAA */
export const fd = (iso?: string) => (iso ? iso.split('-').reverse().join('/') : '');
export const nFriends = (n: number) => `${n} ${n === 1 ? 'amigo' : 'amigos'}`;
/** Há quanto tempo, curto: "agora", "12 min", "5 h", "3 dias", "2 sem." */
export function sinceShort(at: number, now = Date.now()): string {
  const min = Math.floor((now - at) / 60000), h = Math.floor(min / 60), d = Math.floor(h / 24);
  if (min < 1) return 'agora';
  if (h < 1) return `${min} min`;
  if (d < 1) return `${h} h`;
  if (d < 7) return d === 1 ? '1 dia' : `${d} dias`;
  return `${Math.floor(d / 7)} sem.`;
}

export const pname = (p?: Pick<Profile, 'display_name' | 'username'> | null) =>
  p ? p.display_name || (p.username ? '@' + p.username : 'Alguém') : 'Alguém';
export const duration = (min: number) =>
  min ? (Math.floor(min / 60) ? Math.floor(min / 60) + 'h' : '') + pad(min % 60) + 'min' : '';

/** Números grandes do jeito curto: 49, 1,5 mil, 168 mil, 1,2 mi. */
export const compact = (n: number) =>
  new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(n).replace(/\u00a0/g, ' ');

/** Quantidade de avaliações embaixo de uma nota de fora: "168 mil notas", "1 crítica". */
export const nVotes = (n: number, kind: 'notas' | 'críticas') =>
  `${compact(n)} ${n === 1 ? kind.slice(0, -1) : kind}`;
