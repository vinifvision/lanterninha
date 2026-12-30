// Atalhos de um filme fora da página dele (botões no pôster e no destaque do Início).
// Só para filme que você ainda não viu: em filme visto, marcar de novo apagaria a data, a nota ou o ingresso.
import { movieDetails } from './api';
import { films } from './films';
import { notOutYet } from './format';
import { seenToast } from './seenToast';
import { sfx } from './sfx';
import type { FilmInfo } from './types';

/** O filme pode receber os atalhos? (não está na lista, ou está só no Quero ver) */
export const canQuick = (info: FilmInfo): boolean => {
  const f = films.find(info);
  return !f || f.st === 'want';
};
export const inQueue = (info: FilmInfo): boolean => films.find(info)?.st === 'want';

/** Põe no Quero ver, ou tira se já estava. */
export function quickWant(info: FilmInfo) {
  if (!canQuick(info)) return;
  sfx.tap();
  const f = films.find(info);
  if (f) films.remove(f);
  else films.setStatus(info, 'want');
}

/** Marca como visto. Devolve false se o filme ainda não estreou. Sem internet não dá para saber a data, então marca. */
export async function quickSeen(info: FilmInfo): Promise<boolean> {
  sfx.tap();
  const release = info.id ? await movieDetails(info.id).then((d) => d.release).catch(() => '') : '';
  if (notOutYet(release)) return false;
  if (!canQuick(info)) return true;
  films.setStatus(info, 'seen', undefined, true);
  seenToast.show(info);
  return true;
}
