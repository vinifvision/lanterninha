// Marca o que você já viu: as reviews dos amigos (apaga o anel) e os avisos do sininho (apaga a bolinha).
// Some da tela na hora e a nuvem guarda, para valer nos outros aparelhos. As regras de quando avisar estão em lib/avisos.ts.
import { cleanMark, newAsk, newsAt, type AskMark, type MyLikes, type SeenMap } from './avisos';
import { cloud } from './cloud';
import { keys } from './keys';
import { queryClient } from './query';
import type { CineTag, FriendRating, Profile } from './types';

/** Você viu a nota ou a review deste amigo. Vale de qualquer tela.
 *  Só avança: abrir uma review mais antiga não apaga o anel de uma mais nova. */
export async function markSeen(uid: string, r: FriendRating): Promise<void> {
  const id = r.p.id, ts = newsAt(r.f);
  if (!uid || !id || !ts) return;
  const k = keys.friendSeen(uid);
  try {
    // Sem passar pelo Início, o que já foi visto ainda não carregou: busca antes, para não voltar a data para trás
    await queryClient.ensureQueryData({ queryKey: k, queryFn: () => cloud.friendSeen() });
    const cur = queryClient.getQueryData<SeenMap>(k) || {};
    if ((cur[id] ?? 0) >= ts) return;
    queryClient.setQueryData<SeenMap>(k, { ...cur, [id]: ts });
    await cloud.markFriendSeen(id, ts);
  } catch { /* sem conexão: o anel continua aceso */ }
}

/** Marca como vistas as curtidas de um filme, ou de todos. Só grava o que mudou. */
async function bumpLikes(uid: string, { likes, seen }: MyLikes, only?: string): Promise<void> {
  const changed: SeenMap = {};
  for (const l of likes) if ((!only || l.key === only) && l.at > (changed[l.key] ?? seen[l.key] ?? 0)) changed[l.key] = l.at;
  if (!Object.keys(changed).length) return;
  queryClient.setQueryData<MyLikes>(keys.myLikes(uid), { likes, seen: { ...seen, ...changed } });
  await cloud.markLikesSeen(changed);
}

/** Você abriu a sua review deste filme, de qualquer tela: as curtidas dela deixam de ser novas.
 *  Busca as curtidas de novo, para contar também a que chegou agora e já está na tela. */
export async function markLikesSeen(uid: string, filmKey: string): Promise<void> {
  if (!uid) return;
  try {
    await bumpLikes(uid, await queryClient.fetchQuery({ queryKey: keys.myLikes(uid), queryFn: () => cloud.myLikes(), staleTime: 0 }), filmKey);
  } catch { /* sem conexão: o aviso continua */ }
}

/** Você abriu a tela de Avisos: tudo o que está nela conta como visto, e a bolinha do sininho apaga. */
export async function markNotices(uid: string, likes: MyLikes | undefined, tags: CineTag[], incoming: Profile[]): Promise<void> {
  if (!uid) return;
  const cur = cleanMark(cloud.accountData().avisos);
  if (newAsk(tags, incoming, cur)) {
    const avisos: AskMark = { tag: Math.max(cur.tag, ...tags.map((t) => t.id)), from: incoming.slice(0, 50).map((p) => p.id!) };
    cloud.saveAccountData({ avisos });
  }
  if (likes) await bumpLikes(uid, likes);
}
