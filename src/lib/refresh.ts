// Recarregar: o "puxar para baixo" e os botões "Tentar de novo" usam isto.
// Primeiro sincroniza os seus filmes e amigos; depois a central (lib/query.ts) busca de novo
// tudo o que está na tela. O que não está na tela é buscado de novo quando a tela abrir.
import { cloud } from './cloud';
import { queryClient } from './query';

let busy: Promise<void> | null = null;

export const refresh = {
  /** Quantas vezes a pessoa pediu para recarregar. Uma tela pode comparar para saber se foi ela que pediu. */
  runs: 0,
  /** Recarrega tudo. Dura pelo menos 0,7 s, para a animação não piscar. Puxar de novo no meio não começa outra. */
  run(): Promise<void> {
    if (busy) return busy;
    refresh.runs++;
    const wait = new Promise<void>((r) => setTimeout(r, 700));
    const sync = (cloud.state.user
      ? Promise.allSettled([cloud.syncNow(), cloud.loadFriends()]).then(() => undefined)
      : Promise.resolve())
      .then(() => queryClient.invalidateQueries())
      .catch(() => { /* a tela mostra o erro dela */ });
    busy = Promise.all([wait, sync]).then(() => undefined).finally(() => { busy = null; });
    return busy;
  },
};
