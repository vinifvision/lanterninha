// Os sons da votação. Só baixam quando a pessoa abre a votação com o som ligado. Licenças em public/licencas-sons.txt.
import { OURO_CATS, type OuroVote } from '../lib/ouro';
import { createPlayer } from '../lib/player';

const FILES = import.meta.glob<string>('./som/*.mp3', { eager: true, query: '?url', import: 'default' });
const pick = (music: boolean) => Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.slice(6, -4), url]).filter(([name]) => name.startsWith('fundo') === music));
/** Efeitos e música são dois tocadores: cada um tem o próprio liga e desliga, guardado no aparelho. */
export const som = createPlayer(pick(false), 'lantSomOuro');
export const musica = createPlayer(pick(true), 'lantMusicaOuro');

/** Um voto por categoria (o 1º lugar): o top 3 inteiro é um ingresso só. */
export const ingressos = (votes: OuroVote[]) => votes.filter((v, i) => votes.findIndex((x) => x.cat === v.cat) === i);
/** Ingressos das categorias que vêm antes da número `step` (1 é a primeira). A música e as notas seguem o ponto em que a pessoa
 *  está, e não o total: quem volta com votos no rascunho também ouve tudo crescer. */
export const antes = (votes: OuroVote[], step: number) => ingressos(votes).filter((v) => OURO_CATS.indexOf(v.cat) < step - 1);

/** O fundo são três camadas da mesma música: a segunda entra com 3 votos e a terceira com 7. */
export const FUNDO = ['fundo1', 'fundo2', 'fundo3'];
export const camadas = (votes: number) => [0.8, votes >= 3 ? 0.85 : 0, votes >= 7 ? 0.9 : 0];
/** Cada voto que cai no envelope toca uma nota mais alta que a anterior. */
export const entra = (inside: number) => `entra${Math.min(12, Math.max(0, inside - 1))}`;
