// Limpeza das fileiras de filmes do TMDB (Início e "Parecidos com" na página do filme).
import type { SearchResult } from './types';

/** Tira da lista o próprio filme (em "Parecidos com X", o X não pode aparecer) e os repetidos. */
export function cleanRow(list: SearchResult[], selfId?: number): SearchResult[] {
  const seen = new Set<number>();
  return list.filter((m) => {
    if (m.id === selfId || seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
}
