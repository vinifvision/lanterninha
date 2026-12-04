// Anel de "review nova" nos rostos dos amigos, na dinâmica do Stories:
// o amigo avaliou um filme, o anel acende; você abre a review mais nova dele, o anel apaga.
import type { FriendRating } from './types';

/** Até quando você já viu as reviews de cada amigo (id do amigo → data em ms). Vem da tabela friend_seen. */
export type SeenMap = Record<string, number>;

/** Amigo que você ainda nunca abriu: o anel só acende se a review for desta última semana,
 *  para não acender por reviews antigas logo que a função chega. */
export const FIRST_LOOK_MS = 7 * 86400000;

/** A review mais nova de cada amigo no diário (id do amigo → a review). */
export function newestByFriend(activity: FriendRating[]): Map<string, FriendRating> {
  const out = new Map<string, FriendRating>();
  for (const r of activity) {
    const id = r.p.id;
    if (!id) continue;
    const cur = out.get(id);
    if (!cur || (r.f.ts || 0) > (cur.f.ts || 0)) out.set(id, r);
  }
  return out;
}

/** Ids dos amigos com anel aceso: a review mais nova deles é mais recente do que a que você já viu. */
export function unseenFriends(activity: FriendRating[], seen: SeenMap, now = Date.now()): Set<string> {
  const out = new Set<string>();
  for (const [id, r] of newestByFriend(activity)) {
    const ts = r.f.ts || 0;
    if (!ts) continue;
    const until = seen[id];
    if (until === undefined ? now - ts < FIRST_LOOK_MS : ts > until) out.add(id);
  }
  return out;
}
