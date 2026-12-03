// O nome (chave) de cada dado guardado na central (lib/query.ts).
// Duas telas que usam o mesmo nome dividem o mesmo dado: o que uma carregou, a outra mostra na hora.
// Toda tela pega o nome daqui, para ninguém inventar um nome diferente para o mesmo dado.
import type { DiscoverList } from './api';

export const keys = {
  /** O diário dos amigos no Início. Muda quando a lista de amigos muda. */
  activity: (friendIds: string) => ['amigos', 'atividade', friendIds] as const,
  /** Tudo o que um amigo viu (com e sem nota). Usado no Início, no Gêmeo de gosto e na página do amigo. */
  friendWatched: (id: string) => ['amigo', id, 'filmes'] as const,
  /** Os filmes daquele amigo em que você já chutou o Palpite. */
  guessed: (id: string) => ['amigo', id, 'palpites'] as const,
  /** O filme do Palpite escolhido para o Início, a partir do diário. */
  guessPick: (activityKey: string) => ['inicio', 'palpite', activityKey] as const,
  /** Uma fileira do TMDB ("Em alta", "Parecidos"...). */
  discover: (list: DiscoverList, id?: number) => ['tmdb', 'lista', list, id ?? null] as const,
};
