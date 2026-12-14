// Os dados de uma sessão (quando e onde você viu, ingresso e com quem) e o jeito de gravar mudanças neles.
// As peças de editar (WherePicker, TicketEditor, WatchedWith, WhenRow) não gravam sozinhas: só avisam o que mudou.
// Quem decide quando gravar é a tela: Review e detalhes grava na hora; o Editar do filme espera o "Pronto".
import { cloud } from './cloud';
import { films } from './films';
import type { Film } from './types';

export type Session = Pick<Film, 'w' | 'tk' | 'com' | 'd'>;
export type SessionPatch = Partial<Session>;

/** Grava as mudanças direto no filme. Mexeu no lugar ou no ingresso: confere os convites dos amigos. */
export function saveSession(film: Film, patch: SessionPatch) {
  Object.assign(film, patch);
  films.save();
  if ('w' in patch || 'tk' in patch) cloud.syncTags();
}
