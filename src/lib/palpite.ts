// O filme do Palpite no Início: o mais recente de um amigo em que você ainda não chutou.
// Ele some do diário para não entregar a nota antes do chute.
import { fkey } from './films';
import type { FriendRating } from './types';

/**
 * Olha os 12 mais recentes do diário. `getKeys` diz em quais filmes daquele amigo você já chutou.
 * Devolve null se não sobrar nenhum, ou se o palpite ainda não estiver ligado no banco (getKeys devolve null).
 */
export async function pickGuess(
  activity: FriendRating[],
  getKeys: (friendId: string) => Promise<Set<string> | null>,
): Promise<FriendRating | null> {
  const done = new Map<string, Set<string> | null>();
  for (const r of activity.slice(0, 12)) {
    const id = r.p.id!;
    if (!done.has(id)) done.set(id, await getKeys(id));
    const chutados = done.get(id);
    if (!chutados) return null;
    if (!chutados.has(fkey(r.f))) return r;
  }
  return null;
}
