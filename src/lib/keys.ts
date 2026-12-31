// O nome (chave) de cada dado guardado na central (lib/query.ts).
// Duas telas que usam o mesmo nome dividem o mesmo dado: o que uma carregou, a outra mostra na hora.
// Toda tela pega o nome daqui, para ninguém inventar um nome diferente para o mesmo dado.
import type { DiscoverList, PersonKind } from './api';

export const keys = {
  /** O diário dos amigos no Início. Muda quando a lista de amigos muda. */
  activity: (friendIds: string) => ['amigos', 'atividade', friendIds] as const,
  /** Tudo o que um amigo viu (com e sem nota). Usado no Início, no Gêmeo de gosto e na página do amigo. */
  friendWatched: (id: string) => ['amigo', id, 'filmes'] as const,
  /** Os filmes daquele amigo em que você já chutou o Palpite. */
  guessed: (id: string) => ['amigo', id, 'palpites'] as const,
  /** O filme do Palpite escolhido para o Início, a partir do diário. */
  guessPick: (activityKey: string) => ['inicio', 'palpite', activityKey] as const,
  /** O mesmo, de qualquer diário: para escolher outro filme depois do chute. */
  guessPicks: ['inicio', 'palpite'] as const,
  /** Detalhes do filme no TMDB (sinopse, duração, onde assistir...). */
  details: (id: number | null | undefined) => ['tmdb', 'filme', id ?? null] as const,
  /** Cenas do filme, sem texto por cima. */
  scenes: (id: number | null | undefined) => ['tmdb', 'cenas', id ?? null] as const,
  /** Os 4 primeiros do elenco, para o cartão da página do filme. */
  cast: (id: number | null | undefined) => ['tmdb', 'elenco', id ?? null] as const,
  /** Notas de fora (IMDb e Rotten Tomatoes). */
  extRatings: (id: number | null | undefined) => ['tmdb', 'notas', id ?? null] as const,
  /** As notas dos seus amigos para um filme. */
  filmRatings: (filmKey: string, friendIds: string) => ['filme', filmKey, 'amigos', friendIds] as const,
  /** Quem curtiu cada review de um filme. */
  reviewLikes: (filmKey: string) => ['filme', filmKey, 'curtidas'] as const,
  /** A média do Lanterninha para um filme. Muda quando a sua nota muda. */
  filmStats: (filmKey: string, mine: number | undefined) => ['filme', filmKey, 'media', mine ?? null] as const,
  /** Página de uma pessoa (diretor, ator) ou produtora no TMDB. */
  person: (kind: PersonKind, id: number) => ['tmdb', 'pessoa', kind, id] as const,
  /** Quais amigos viram cada filme de uma lista (página de pessoa). */
  friendsSeen: (friendIds: string, filmKeys: string) => ['amigos', 'viram', friendIds, filmKeys] as const,
  /** O que os amigos querem ver (o "match" da sua fila). */
  friendsWant: (friendIds: string) => ['amigos', 'querem', friendIds] as const,
  /** Uma fileira do TMDB ("Em alta", "Parecidos"...). */
  discover: (list: DiscoverList, id?: number) => ['tmdb', 'lista', list, id ?? null] as const,
  /** O pôster que enfeita cada clima da Buscar (computador). */
  moodArt: (mood: string) => ['tmdb', 'clima', mood] as const,
  /** Até quando você já viu as reviews de cada amigo (o anel dos rostos no Início). */
  friendSeen: (userId: string) => ['amigos', 'vistos', userId] as const,
  /** As curtidas nas suas reviews e até quando você já viu (o aviso no Início). */
  myLikes: (userId: string) => ['amigos', 'curtidas', userId] as const,
  /** As datas de uma edição do Lanterninha de Ouro. */
  ouroDates: (edition: string) => ['ouro', edition, 'datas'] as const,
  /** Os seus filmes que valem para votar. Muda quando você marca ou tira um filme, ou muda uma nota. */
  ouroFilms: (films: string) => ['ouro', 'filmes', films] as const,
  /** "Vi outro" e "Outra pessoa", na votação. */
  ouroSearch: (cat: string, q: string) => ['ouro', 'busca', cat, q] as const,
  /** Os votos que você já enviou no Lanterninha de Ouro. */
  myOuro: (edition: string, userId: string) => ['ouro', edition, 'votos', userId] as const,
};
