// Os avisos do app (só as regras; quem marca como visto é lib/seen.ts):
// 1. Anel de "review nova" nos rostos, na dinâmica do Stories: o amigo deu uma nota ou escreveu uma review, o anel acende;
//    você abre a review mais nova dele, em qualquer tela, o anel apaga. Corrigir a nota não acende.
// 2. Sininho do Início: convite de ingresso, pedido de amizade e curtida nas suas reviews.
//    A bolinha acende com qualquer coisa nova e apaga quando você abre a tela de Avisos.
import { fkey, isRated } from './films';
import type { CineTag, Film, FriendRating, Profile, RatedFilm } from './types';

/** Até quando você já viu as reviews de cada amigo (id do amigo → data em ms). Vem da tabela friend_seen. */
export type SeenMap = Record<string, number>;

/** Uma semana. Amigo que você ainda nunca abriu: o anel só acende se a review for desta última semana,
 *  para não acender por reviews antigas logo que a função chega. É também o prazo das curtidas já vistas nos Avisos. */
export const FIRST_LOOK_MS = 7 * 86400000;

/** Quando foi a última novidade de um filme do amigo: a nota ou a review escrita depois dela. */
export const newsAt = (f: Film) => Math.max(f.ts || 0, f.nts || 0);

/** A review foi escrita bem depois da nota? Quem dá a nota e já escreve em seguida só "avaliou". */
export const wroteLater = (f: Film) => !!f.nts && f.nts - (f.ts || 0) > 3600000;

/** A review mais nova de cada amigo no diário (id do amigo → a review). */
export function newestByFriend(activity: FriendRating[]): Map<string, FriendRating> {
  const out = new Map<string, FriendRating>();
  for (const r of activity) {
    const id = r.p.id;
    if (!id) continue;
    const cur = out.get(id);
    if (!cur || newsAt(r.f) > newsAt(cur.f)) out.set(id, r);
  }
  return out;
}

/** Ids dos amigos com anel aceso: a review mais nova deles é mais recente do que a que você já viu. */
export function unseenFriends(activity: FriendRating[], seen: SeenMap, now = Date.now()): Set<string> {
  const out = new Set<string>();
  for (const [id, r] of newestByFriend(activity)) {
    const ts = newsAt(r.f);
    if (!ts) continue;
    const until = seen[id];
    if (until === undefined ? now - ts < FIRST_LOOK_MS : ts > until) out.add(id);
  }
  return out;
}

/** Uma curtida numa review sua: de que filme, de quem e quando (ms). */
export interface MyLike { key: string; by: string; at: number }
/** As curtidas nas suas reviews e até quando você já viu as de cada filme (chave do filme → data em ms, tabela likes_seen). */
export interface MyLikes { likes: MyLike[]; seen: SeenMap }

/** Aviso de curtida: um por filme, com os amigos que curtiram (o mais recente primeiro). */
export interface LikeNotice { film: RatedFilm; who: Profile[]; at: number }

/** As curtidas nas suas reviews, do mais novo para o mais antigo: as que você ainda não viu e as de antes.
 *  A já vista some sozinha uma semana depois da curtida. A que você ainda não viu espera você abrir os Avisos.
 *  Review que você nunca abriu depois da curtida: só é nova a desta última semana, como no anel. */
export function likeNotices({ likes, seen }: MyLikes, mine: Film[], friends: Profile[], now = Date.now()): { fresh: LikeNotice[]; old: LikeNotice[] } {
  const fresh = new Map<string, LikeNotice>(), old = new Map<string, LikeNotice>();
  for (const l of [...likes].sort((a, b) => b.at - a.at)) {
    const until = seen[l.key];
    const recent = now - l.at < FIRST_LOOK_MS;
    const isNew = until === undefined ? recent : l.at > until;
    if (!isNew && !recent) continue;
    const to = isNew ? fresh : old;
    const p = friends.find((x) => x.id === l.by);
    const film = mine.find((h) => fkey(h) === l.key);
    // Desfez a amizade, ou a review não existe mais: não há o que mostrar
    if (!p || !isRated(film) || !film.note) continue;
    const cur = to.get(l.key);
    if (cur) cur.who.push(p); else to.set(l.key, { film, who: [p], at: l.at });
  }
  return { fresh: [...fresh.values()], old: [...old.values()] };
}

/** O que você já viu do que espera resposta: o número do último convite de ingresso e quem pediu amizade.
 *  Fica nos dados da conta (campo "avisos"), para valer em todos os aparelhos. */
export interface AskMark { tag: number; from: string[] }

/** Confere o que veio da conta: só passa o que tem o formato certo. */
export function cleanMark(v: unknown): AskMark {
  const r = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    tag: Number.isInteger(r.tag) ? (r.tag as number) : 0,
    from: Array.isArray(r.from) ? r.from.filter((x): x is string => typeof x === 'string') : [],
  };
}

/** Chegou convite ou pedido que você ainda não viu? */
export const newAsk = (tags: CineTag[], incoming: Profile[], seen: AskMark) =>
  tags.some((t) => t.id > seen.tag) || incoming.some((p) => !seen.from.includes(p.id!));
