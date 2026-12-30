// Lanterninha de Ouro: a lista fixa de filmes de 2026, igual para todo mundo.
// Mora em public/ouro-2026.json e é montada por scripts/ouro-lista.mjs, depois de conferir a estreia de cada filme.
import { API_BASE } from './config';
import type { OuroFilm } from './ouro-filmes';

let list: Promise<OuroFilm[]> | null = null;

/** Baixada uma vez por visita. Se falhar, a próxima chamada tenta de novo. */
export function ouroList(): Promise<OuroFilm[]> {
  if (!list) {
    list = fetch(`${API_BASE}ouro-2026.json`).then(async (r) => {
      const films = r.ok ? await r.json() as unknown : null;
      if (!Array.isArray(films)) throw new Error('lista de 2026 indisponível');
      return films as OuroFilm[];
    });
    list.catch(() => { list = null; });
  }
  return list;
}
