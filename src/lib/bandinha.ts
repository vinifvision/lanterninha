// A bandinha do cinema: a festa do primeiro filme do ano. Aqui ficam só as regras (qual é o filme, quem já viu).
// A cena mora em src/bandinha e só baixa na hora. O ano vem sempre da data: todo janeiro ela volta sozinha.
import { cloud } from './cloud';
import { isNativeApp, onPublishedSite } from './config';
import { fkey } from './films';
import { entriesOfYear, filmsOfYear } from './stats';
import type { Entry, Film } from './types';

const KEY = 'lantBandinha';
const local = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export const thisYear = (now = new Date()) => String(now.getFullYear());

/** O primeiro filme visto no ano, com ou sem nota. No mesmo dia, vale o que foi registrado antes. */
export function firstOfYear(films: Film[], year = thisYear()): Entry | null {
  return entriesOfYear(films, year).sort((a, b) => a.d!.localeCompare(b.d!) || (a.ts || 0) - (b.ts || 0))[0] ?? null;
}

/** Este filme é o único do ano até agora? É o que faz a Nota pronta virar festa. */
export function opensYear(films: Film[], filmKey: string, year = thisYear()): boolean {
  const list = filmsOfYear(films, year);
  return list.length === 1 && fkey(list[0]) === filmKey;
}

/** Modo de teste: `?bandinha` no endereço, só no npm run dev e no preview da Vercel. Mostra a cena sempre, sem marcar como vista. */
export function testBandinha(dev: boolean = import.meta.env.DEV, at: Pick<Location, 'hostname' | 'search'> = location): boolean {
  return (dev || (at.hostname.endsWith('.vercel.app') && !onPublishedSite())) && new URLSearchParams(at.search).has('bandinha');
}

export const bandinha = {
  /** Esta conta ainda não viu a bandinha deste ano */
  due(year = thisYear()): boolean {
    return testBandinha() || (local() !== year && cloud.accountData().bandinha !== year);
  },
  /** Marca como vista no aparelho e na conta. Fora do site publicado, só no aparelho: o teste não gasta a estreia. */
  seen(year = thisYear()) {
    if (testBandinha()) return;
    try { localStorage.setItem(KEY, year); } catch { /* modo privado */ }
    if (isNativeApp || onPublishedSite()) cloud.saveAccountData({ bandinha: year });
  },
};
