// Os sons da bandinha. Música: "Ó Abre Alas" (Chiquinha Gonzaga, 1899). Licenças em public/licencas-sons.txt.
import { createPlayer } from '../lib/player';

const FILES = import.meta.glob<string>('./som/*.mp3', { eager: true, query: '?url', import: 'default' });
export const som = createPlayer(Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.slice(6, -4), url])), 'lantSomBandinha');
