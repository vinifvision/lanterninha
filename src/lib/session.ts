// Os dados de uma sessão (quando e onde você viu, ingresso e com quem) e o jeito de gravar mudanças neles.
// As peças de editar (WherePicker, TicketEditor, WatchedWith, WhenRow) não gravam sozinhas: só avisam o que mudou.
// Quem decide quando gravar é a tela: Review e detalhes grava na hora; o Editar do filme espera o "Pronto".
import { cloud } from './cloud';
import { films } from './films';
import type { Film } from './types';

export type Session = Pick<Film, 'w' | 'tk' | 'com' | 'd'>;
export type SessionPatch = Partial<Session>;

/** Só os dados da sessão de um filme (para o Editar trabalhar numa cópia). */
export const sessionOf = (f: Session): Session => {
  const s: Session = {};
  if (f.w) s.w = f.w;
  if (f.d) s.d = f.d;
  if (f.tk) s.tk = { ...f.tk, ...(f.tk.with ? { with: [...f.tk.with] } : {}) };
  if (f.com) s.com = [...f.com];
  return s;
};

/** As duas sessões dizem a mesma coisa? (a ordem dos amigos não importa) */
export const sameSession = (a: Session, b: Session) => {
  const norm = (s: Session) => JSON.stringify([s.w ?? null, s.d ?? null, s.tk?.cine ?? null, [...(s.tk?.with || [])].sort(), [...(s.com || [])].sort()]);
  return norm(a) === norm(b);
};

/** Grava as mudanças direto no filme (ou numa sessão antiga dele). Mexeu no lugar ou no ingresso: confere os convites dos amigos. */
export function saveSession(film: Session, patch: SessionPatch) {
  Object.assign(film, patch);
  films.save();
  if ('w' in patch || 'tk' in patch) cloud.syncTags();
}
