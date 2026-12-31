// Lanterninha de Ouro: quais filmes e pessoas aparecem para votar, e a busca de quem faltou.
// Todo mundo vê a mesma lista fixa (ouro-lista.ts), mais o que a pessoa viu e não está nela.
// Vale o filme que estreou no Brasil em 2026. O app só guarda o ano mundial, então a data daqui vem do TMDB (api/movie.js).
import { movieCredits, movieDetails, personPage, searchNames, searchPage, type Credits, type HeadArea } from './api';
import { ouroList } from './ouro-lista';
import { isPersonCat, type OuroCat, type OuroVote } from './ouro';
import type { Film, MovieDetails } from './types';

const YEAR = '2026';
/** Ano mundial mais antigo que ainda pode ter estreado aqui em 2026. Evita consultar tudo o que a pessoa já viu,
 *  e deixa de fora clássico que só voltou aos cinemas. */
const OLDEST = 2024;
/** O TMDB não diz quem é protagonista, mas a ordem do elenco costuma dizer: só os primeiros nomes contam como papel principal. */
const LEADS = 4;
/** Quem aparece como a própria pessoa (documentário, participação especial) não está atuando. */
const SELF = /\b(self|himself|herself|themselves)\b|\bel[ea] mesm[oa]\b/i;
const DOCUMENTARY = 99, ANIMATION = 16, HORROR = 27; // gêneros no TMDB
/** Quantas pessoas do resto do elenco aparecem antes de digitar na busca. */
const MAX_MORE = 60;
/** Quantos resultados da busca são conferidos no TMDB. */
const MAX_FILMS = 8, MAX_PEOPLE = 4;

type VoteFilm = OuroVote['film'];
type VotePerson = NonNullable<OuroVote['person']>;

/** Categorias em que nem todo filme concorre. */
type OwnList = 'terror' | 'animacao' | 'roubado';
const hasOwnList = (c: OuroCat): c is OwnList => c === 'terror' || c === 'animacao' || c === 'roubado';

/** Um filme que pode receber voto. */
export interface OuroFilm {
  film: VoteFilm;
  /** Sua nota, se você deu */
  s?: number;
  brazilian: boolean;
  /** Quem atua. Vazio em documentário */
  cast: Pick<Credits['cast'][number], 'id' | 'name' | 'photo' | 'gender'>[];
  heads: Credits['heads'];
  /** Categorias de lista própria em que o filme concorre. Na lista fixa, conferidas à mão */
  cats?: OwnList[];
  /** Só em "Roubado do cinema": quanto ele passou no cinema (ex.: "Nunca passou no cinema"). O TMDB não informa: vem da lista fixa */
  cinema?: string;
  /** Está na parte da lista fixa, depois dos que a pessoa já tinha visto */
  listed?: true;
}
/** Uma opção para votar: o filme e, em atriz, ator e direção, a pessoa. */
export interface OuroOption {
  film: VoteFilm;
  /** Em direção, uma dupla é uma opção só: os nomes juntos, a chave da primeira pessoa e a foto da segunda em `photo2` */
  person?: VotePerson & { photo2?: string };
  s?: number;
  /** Está na parte da lista fixa, depois dos que a pessoa já tinha visto */
  listed?: true;
}

const NO_HEADS: Credits['heads'] = { dir: [], roteiro: [], foto: [], trilha: [], design: [] };

/** Lançado oficialmente no Brasil em 2026, no cinema ou no streaming?
 *  Estrear lá fora não basta. Sem a data daqui no TMDB, só passa com prova de que chegou: é brasileiro ou já dá para assistir aqui. */
export const isEligible = (d: Pick<MovieDetails, 'release' | 'releaseBR'> & Partial<Pick<MovieDetails, 'brazilian' | 'providers'>>) => {
  const arrived = d.brazilian || Object.values(d.providers ?? {}).some((where) => where.length > 0);
  return (d.releaseBR || (arrived ? d.release : '')).startsWith(YEAR) && Number((d.release || d.releaseBR).slice(0, 4)) >= OLDEST;
};

/** O ano mundial permite que o filme tenha estreado aqui em 2026? Sem ano, só o TMDB sabe. */
const maybe = (year?: string) => !year || (Number(year) >= OLDEST && Number(year) <= Number(YEAR));

/** Os filmes já vistos que podem valer, da maior nota para a menor. Os sem nota ficam no fim, do mais recente ao mais antigo. */
export const candidates = (all: Film[]) => all
  .filter((f): f is Film & { id: number } => !!f.id && f.st !== 'want' && maybe(f.y))
  .sort((a, b) => (b.s ?? 0) - (a.s ?? 0) || (b.ts ?? 0) - (a.ts ?? 0));

/** Faz `work` em cada item, poucos por vez, e devolve na mesma ordem. */
async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>, atOnce = 6): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await work(items[i]); }
  }));
  return out;
}

/** Confere um filme no TMDB. null = não vale para 2026. Dá erro sem internet. */
async function check(film: VoteFilm, s?: number): Promise<OuroFilm | null> {
  // O que está na lista fixa já foi conferido, e a data do TMDB às vezes engana (ex.: pré-estreia contada como estreia)
  const known = (await ouroList().catch(() => [])).find((f) => f.film.id === film.id);
  if (known) return { ...known, film: { ...known.film, ...film, img: film.img || known.film.img }, ...(s ? { s } : {}) };
  const d = await movieDetails(film.id);
  if (!isEligible(d)) return null;
  // Sem os créditos o filme ainda recebe voto; só não aparece quem fez
  const c = await movieCredits(film.id).catch(() => null);
  return { film, ...(s ? { s } : {}), brazilian: d.brazilian,
    cast: d.genreIds?.includes(DOCUMENTARY) ? [] : (c?.cast ?? []).filter((p) => !SELF.test(p.character)),
    heads: c?.heads ?? NO_HEADS,
    // Filme fora da lista fixa: vale o gênero do TMDB. "Roubado do cinema" só tem os da lista, porque ninguém informa a janela de cinema
    cats: [...(d.genreIds?.includes(HORROR) ? ['terror' as const] : []), ...(d.genreIds?.includes(ANIMATION) ? ['animacao' as const] : [])] };
}

/** Os seus filmes que valem e a lista fixa. `missing`: quantos seus não deu para conferir agora (sem internet, por exemplo).
 *  `list` vazia = a lista fixa não veio. */
export async function loadOuroFilms(all: Film[]): Promise<{ films: OuroFilm[]; missing: number; list: OuroFilm[] }> {
  const list = await ouroList().catch(() => []);
  const got = await inBatches(candidates(all), (f) =>
    check({ id: f.id, t: f.t, y: f.y || '', img: f.img || '' }, f.s).catch(() => 'missing' as const));
  return { films: got.filter((x): x is OuroFilm => !!x && x !== 'missing'), missing: got.filter((x) => x === 'missing').length, list };
}

/** Dá destaque ao cinema brasileiro: um em cada quatro filmes, em lugares alternados da fileira, até acabarem. O resto segue a ordem da lista. */
function mixBrazilian(list: OuroFilm[]): OuroFilm[] {
  const ours = list.filter((f) => f.brazilian), others = list.filter((f) => !f.brazilian), out: OuroFilm[] = [];
  for (let row = 0; ours.length || others.length; row++) {
    const four = others.splice(0, ours.length ? 3 : 4);
    if (ours.length) four.splice([0, 2, 1, 3][row % 4], 0, ours.shift()!);
    out.push(...four);
  }
  return out;
}

/** Tudo o que aparece para votar: primeiro o que a pessoa já viu (na mesma nota, brasileiro na frente), depois o resto da lista fixa.
 *  `late`: filmes marcados como vistos durante a votação. Ficam onde estavam, para a lista não pular debaixo do dedo. */
export function joinList(mine: OuroFilm[], list: OuroFilm[], late: ReadonlySet<number>): OuroFilm[] {
  const inList = new Set(list.map((f) => f.film.id));
  const first = mine.filter((f) => !(late.has(f.film.id) && inList.has(f.film.id)))
    .sort((a, b) => (b.s ?? 0) - (a.s ?? 0) || Number(b.brazilian) - Number(a.brazilian));
  const shown = new Set(first.map((f) => f.film.id));
  return [...first, ...mixBrazilian(list.filter((f) => !shown.has(f.film.id))).map((f): OuroFilm => ({ ...f, listed: true }))];
}

/** "Fulana, Sicrano e Beltrano" */
const joinNames = (people: { name: string }[]) => people.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' e $1');

/** Pessoas do filme que concorrem na categoria, na ordem dos créditos. Quem não tem gênero no TMDB vale para atriz e para ator. */
function peopleOf(f: OuroFilm, cat: OuroCat, leadsOnly: boolean): NonNullable<OuroOption['person']>[] {
  if (cat === 'dir') {
    // O prêmio é da direção do filme: quem dirigiu junto concorre junto, para o voto não se dividir
    const [first, second] = f.heads.dir;
    return first ? [{ ...first, name: joinNames(f.heads.dir), ...(second ? { photo2: second.photo } : {}) }] : [];
  }
  const g = cat === 'atriz' ? 'f' : 'm';
  const fits = f.cast.filter((p) => p.id && (p.gender === g || !p.gender));
  const lead = f.cast.slice(0, LEADS).find((p) => p.id && p.gender === g);
  // Os dois primeiros nomes do filme são sempre protagonistas (ex.: A Empregada tem duas). Quem está sem gênero no TMDB vale nas duas categorias
  const found = leadsOnly ? fits.filter((p) => p === lead || f.cast.indexOf(p) < 2) : fits;
  return found.map((p) => ({ id: p.id!, name: p.name, photo: p.photo }));
}

/** Cada pessoa uma vez só. Fica o filme que veio primeiro: o que você deu a maior nota. */
function onePerPerson(list: OuroOption[]): OuroOption[] {
  const seen = new Set<number>();
  return list.filter((o) => !seen.has(o.person!.id) && !!seen.add(o.person!.id));
}

/** "Outra pessoa", antes de digitar: o resto do elenco dos filmes que você viu. */
export function moreFor(cat: OuroCat, films: OuroFilm[]): OuroOption[] {
  if (!isPersonCat(cat)) return [];
  const shown = new Set(optionsFor(cat, films).map((o) => o.person!.id));
  return onePerPerson(films.flatMap((f) => peopleOf(f, cat, false).map((person): OuroOption => ({ film: f.film, person }))))
    .filter((o) => !shown.has(o.person!.id)).slice(0, MAX_MORE);
}

/** O que aparece para votar numa categoria. Em atriz e ator, só os protagonistas. */
export function optionsFor(cat: OuroCat, films: OuroFilm[]): OuroOption[] {
  if (isPersonCat(cat)) {
    const all = films.flatMap((f) => peopleOf(f, cat, true).map((person): OuroOption => ({ film: f.film, person, s: f.s, listed: f.listed })));
    return cat === 'dir' ? all : onePerPerson(all); // direção é uma opção por filme, mesmo que a pessoa tenha dirigido dois
  }
  const list = cat === 'nac' ? films.filter((f) => f.brazilian) : hasOwnList(cat) ? films.filter((f) => f.cats?.includes(cat)) : films;
  // Decepção começa pela sua menor nota; a lista fixa continua no fim
  const order = cat === 'decepcao' ? [...list.filter((f) => !f.listed).reverse(), ...list.filter((f) => f.listed)] : list;
  return order.map((f) => ({ film: f.film, s: f.s, listed: f.listed }));
}

const AREA: Partial<Record<OuroCat, [HeadArea, string]>> = {
  foto: ['foto', 'Fotografia de '], roteiro: ['roteiro', 'Roteiro de '], trilha: ['trilha', 'Música de '], design: ['design', 'Design de '],
};
/** O que vai embaixo do filme escolhido: "Fotografia de Fulana e Beltrano" ou, em "Roubado do cinema", quanto ele passou no cinema. Vazio nas outras categorias ou se o TMDB não souber. */
export function madeBy(cat: OuroCat, f: OuroFilm): string {
  if (cat === 'roubado') return f.cinema ?? '';
  const area = AREA[cat];
  return area && f.heads[area[0]].length ? area[1] + joinNames(f.heads[area[0]]) : '';
}

/** A foto redondinha de quem fez, nas categorias técnicas. Sem foto no TMDB, nada: o nome já aparece embaixo. */
export function makerOf(cat: OuroCat, f: OuroFilm): { name: string; photo: string; photo2?: string } | undefined {
  const area = AREA[cat];
  const [a, b] = area ? f.heads[area[0]].filter((p) => p.photo) : [];
  return a && { name: b ? `${a.name} e ${b.name}` : a.name, photo: a.photo, ...(b ? { photo2: b.photo } : {}) };
}

/** Busca filmes que valem. Resultado que não deu para conferir fica de fora; se nenhum deu, é erro. */
async function searchFilms(q: string): Promise<OuroFilm[]> {
  const { results } = await searchPage(q, 1);
  const maybes = results.filter((m) => maybe(m.year)).slice(0, MAX_FILMS);
  const got = await inBatches(maybes, (m) => check({ id: m.id, t: m.title, y: m.year, img: m.poster }).catch(() => 'missing' as const));
  if (got.length && got.every((x) => x === 'missing')) throw new Error('busca indisponível');
  return got.filter((x): x is OuroFilm => !!x && x !== 'missing');
}

/** Busca pelo nome da pessoa: os filmes dela que valem, na função certa (atuação ou direção). */
async function searchPeople(q: string, cat: OuroCat): Promise<OuroOption[]> {
  const role = cat === 'dir' ? 'Direção' : 'Atuação';
  const { results } = await searchNames('person', q, 1);
  const people = results.filter((p) => p.sim >= 0.7).slice(0, MAX_PEOPLE);
  const found = await inBatches(people, async (p) => {
    const page = await personPage('person', p.id).catch(() => null);
    const films = (page?.films ?? []).filter((f) => f.year && maybe(f.year) && f.roles.includes(role)).slice(0, MAX_FILMS);
    const checked = await inBatches(films, (f) => check({ id: f.id, t: f.title, y: f.year, img: f.poster }).catch(() => null), 4);
    const other = cat === 'atriz' ? 'm' : 'f';
    return checked
      // Ator não entra em atriz, e vice-versa. Quem está fora do elenco principal vem sem gênero: passa
      .filter((f): f is OuroFilm => !!f && (cat === 'dir' || f.cast.find((c) => c.id === p.id)?.gender !== other))
      .map((f): OuroOption => ({ film: f.film, person: (cat === 'dir' && peopleOf(f, cat, false)[0]) || { id: p.id, name: p.name, photo: p.photo } }));
  }, 2);
  return found.flat();
}

/** "Vi outro" e "Outra pessoa": procura pelo nome do filme ou, em atriz, ator e direção, também pelo da pessoa. */
export async function searchOuro(q: string, cat: OuroCat): Promise<OuroOption[]> {
  if (q.trim().length < 2) return [];
  if (!isPersonCat(cat)) return optionsFor(cat === 'decepcao' ? 'ano' : cat, await searchFilms(q));
  // Uma das duas buscas pode falhar sem derrubar a outra
  const [people, films] = await Promise.allSettled([searchPeople(q, cat), searchFilms(q)]);
  if (people.status === 'rejected' && films.status === 'rejected') throw people.reason;
  const all = [
    ...(people.status === 'fulfilled' ? people.value : []),
    ...(films.status === 'fulfilled' ? films.value.flatMap((f) => peopleOf(f, cat, false).map((person): OuroOption => ({ film: f.film, person }))) : []),
  ];
  const seen = new Set<string>();
  return all.filter((o) => { const k = `${o.person!.id}|${o.film.id}`; return !seen.has(k) && !!seen.add(k); });
}
