// Os sons da votação. Só baixam quando a pessoa abre a votação com o som ligado. Licenças em public/licencas-sons.txt.
import { OURO_CATS, type OuroVote } from '../lib/ouro';
import { createPlayer } from '../lib/player';

const FILES = import.meta.glob<string>('./som/*.mp3', { eager: true, query: '?url', import: 'default' });
export const som = createPlayer(Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.slice(6, -4), url])), 'lantSomOuro');

/** Votos das categorias que vêm antes da número `step` (1 é a primeira). A música e as notas seguem o ponto em que a pessoa
 *  está, e não o total: quem volta com votos no rascunho também ouve tudo crescer. */
export const antes = (votes: OuroVote[], step: number) => votes.filter((v) => OURO_CATS.indexOf(v.cat) < step - 1);

/** O fundo são três camadas da mesma música: a segunda entra com 3 votos e a terceira com 7. */
export const FUNDO = ['fundo1', 'fundo2', 'fundo3'];
export const camadas = (votes: number) => [0.8, votes >= 3 ? 0.85 : 0, votes >= 7 ? 0.9 : 0];
/** Cada voto que cai no envelope toca uma nota mais alta que a anterior. */
export const entra = (inside: number) => `entra${Math.min(12, Math.max(0, inside - 1))}`;
