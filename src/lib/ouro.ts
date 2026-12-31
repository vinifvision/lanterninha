// Lanterninha de Ouro: a votação dos melhores do ano. As datas moram no banco (tabela ouro_editions, supabase-ouro.sql):
// o prazo que vale é o do relógio do servidor. Aqui ficam as fases, a limpeza dos votos e o modo de teste.
import { OLD_SITE_URL, SITE_URL } from './config';
import { POSTER_PATH } from './format';
import type { FilmInfo } from './types';

/** As categorias, na ordem da votação e da cerimônia. Os nomes são os mesmos aceitos pelo banco (supabase-ouro-categorias.sql). */
export const OURO_CATS = [
  'foto', 'roteiro', 'trilha', 'design', 'surpresa', 'decepcao', 'terror', 'atriz', 'ator', 'animacao', 'dir', 'roubado', 'nac', 'ano',
] as const;
export type OuroCat = (typeof OURO_CATS)[number];
/** Categorias em que se vota numa pessoa (e no filme dela). */
export const isPersonCat = (c: OuroCat) => c === 'atriz' || c === 'ator' || c === 'dir';

export interface OuroVote {
  cat: OuroCat;
  film: FilmInfo & { id: number };
  /** Só em atriz, ator e direção */
  person?: { id: number; name: string; photo: string };
}

/** O nome de cada categoria e a frase de baixo, como na tela de votar. */
export const OURO_INFO: Record<OuroCat, { name: string; hint: string }> = {
  foto: { name: 'Melhor fotografia', hint: 'A luz, as cores e os enquadramentos' },
  roteiro: { name: 'Melhor roteiro', hint: 'A história e os diálogos' },
  trilha: { name: 'Melhor trilha sonora', hint: 'A música do filme' },
  design: { name: 'Melhor design de produção', hint: 'Os cenários e os objetos de cena' },
  surpresa: { name: 'Maior surpresa', hint: 'Você não esperava nada e adorou' },
  decepcao: { name: 'Maior decepção', hint: 'Não vale pontos. Só aparece na sua imagem, se você quiser' },
  terror: { name: 'Melhor terror', hint: 'O que te fez dormir de luz acesa' },
  atriz: { name: 'Melhor atriz', hint: 'A atuação que mais te marcou' },
  ator: { name: 'Melhor ator', hint: 'A atuação que mais te marcou' },
  animacao: { name: 'Melhor animação', hint: 'A que mais te encantou' },
  dir: { name: 'Melhor direção', hint: 'Quem melhor comandou um filme' },
  roubado: { name: 'Roubado do cinema', hint: 'O streaming levou. Qual fez mais falta na tela grande?' },
  nac: { name: 'Melhor filme nacional', hint: 'O melhor do cinema brasileiro no ano' },
  ano: { name: 'Filme do ano', hint: 'De tudo que você viu, qual foi o melhor?' },
};

/** O mesmo voto? Em pessoa, conta o par: a mesma atriz em dois filmes são duas opções. */
export const sameVote = (a: OuroVote | undefined, b: OuroVote | undefined) =>
  !!a && !!b && a.cat === b.cat && a.film.id === b.film.id && a.person?.id === b.person?.id;
/** Quanto vale o 1º, o 2º e o 3º lugar. A apuração (etapa do resultado) tem que usar os mesmos. */
export const OURO_POINTS = [5, 3, 1] as const;
/** Quantas escolhas cabem na categoria. A decepção é só da pessoa: uma. */
export const maxOf = (c: OuroCat) => (c === 'decepcao' ? 1 : OURO_POINTS.length);
/** Escolhe na categoria, no próximo lugar livre. Tocar de novo no escolhido tira, e quem vinha depois sobe. */
export function toggleVote(votes: OuroVote[], v: OuroVote): OuroVote[] {
  if (votes.some((x) => sameVote(x, v))) return votes.filter((x) => !sameVote(x, v));
  if (maxOf(v.cat) === 1) return [...votes.filter((x) => x.cat !== v.cat), v];
  return votes.filter((x) => x.cat === v.cat).length >= maxOf(v.cat) ? votes : [...votes, v];
}
/** O 2º ou o 3º vira o 1º; os outros descem um lugar. */
export const promote = (votes: OuroVote[], v: OuroVote): OuroVote[] =>
  [...votes.filter((x) => x.cat !== v.cat), v, ...votes.filter((x) => x.cat === v.cat && !sameVote(x, v))];
/** Quantos filmes a pessoa precisa ter visto para votar (de qualquer ano). O banco confere: supabase-ouro-regras.sql. */
export const OURO_MIN_SEEN = 5;
/** Precisa de pelo menos um voto que conte: a decepção é só da pessoa. */
export const canSend = (votes: OuroVote[]) => votes.some((v) => v.cat !== 'decepcao');

const isId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const image = (v: unknown) => (typeof v === 'string' && v.length <= 100 && POSTER_PATH.test(v) ? v : '');

/** Voto → linha do banco. Título, pôster e nome vão junto só para mostrar "Seus votos" em outro aparelho. */
export const voteToRow = ({ cat, film, person }: OuroVote) => ({
  category: cat,
  film_id: film.id,
  person_id: isPersonCat(cat) && person ? person.id : null,
  info: {
    t: film.t.trim().slice(0, 120), y: film.y || '', img: film.img || '',
    ...(isPersonCat(cat) && person ? { n: person.name.trim().slice(0, 80), ph: person.photo } : {}),
  },
});

/** Todos os votos → linhas, com o lugar de cada um. O lugar é a ordem dentro da categoria. */
export const votesToRows = (votes: OuroVote[]) => votes.map((v, i) => ({ ...voteToRow(v), place: votes.slice(0, i).filter((x) => x.cat === v.cat).length + 1 }));
/** Os mesmos votos, nos mesmos lugares? A ordem entre categorias não importa. */
export const sameVotes = (a: OuroVote[], b: OuroVote[]) => a.length === b.length && OURO_CATS.every((c) => {
  const x = a.filter((v) => v.cat === c), y = b.filter((v) => v.cat === c);
  return x.length === y.length && x.every((v, i) => sameVote(v, y[i]));
});

/** Linha do banco → voto. Devolve null se algo não estiver no formato certo. */
export function rowToVote(row: unknown): OuroVote | null {
  const r = row as Record<string, unknown> | null;
  if (!r || !OURO_CATS.includes(r.category as OuroCat) || !isId(r.film_id)) return null;
  const cat = r.category as OuroCat;
  const info = (r.info && typeof r.info === 'object' ? r.info : {}) as Record<string, unknown>;
  const t = text(info.t, 120);
  if (!t) return null;
  const vote: OuroVote = { cat, film: { id: r.film_id, t, y: /^\d{4}$/.test(String(info.y)) ? String(info.y) : '', img: image(info.img) } };
  if (isPersonCat(cat)) {
    const name = text(info.n, 80);
    if (!isId(r.person_id) || !name) return null;
    vote.person = { id: r.person_id, name, photo: image(info.ph) };
  }
  return vote;
}

// ---------- fases

/** Momentos da edição, em milissegundos. */
export interface OuroDates { opens: number; closes: number; result: number }
/** As datas de 2026, iguais às do supabase-ouro.sql (o ouro.test.ts confere). Servem até as do banco chegarem.
 *  O -03:00 é o horário de Recife e vale para qualquer fuso de celular. */
export const OURO_DATES: OuroDates = {
  opens: Date.parse('2027-01-08T00:00-03:00'), closes: Date.parse('2027-01-16T00:00-03:00'), result: Date.parse('2027-01-16T19:00-03:00'),
};
export type OuroPhase = 'vemai' | 'votar' | 'votou' | 'hoje' | 'resultado';

/** Em que fase a premiação está. `voted`: a pessoa já enviou os votos dela. */
export function ouroPhase(d: OuroDates, voted: boolean, now = Date.now()): OuroPhase {
  if (now < d.opens) return 'vemai';
  if (now < d.closes) return voted ? 'votou' : 'votar';
  return now < d.result ? 'hoje' : 'resultado';
}

// ---------- modo de teste

const PHASES: OuroPhase[] = ['vemai', 'votar', 'votou', 'hoje', 'resultado'];

/** Modo de teste: abrir o site com ?ouro=votar (ou outra fase) finge que estamos nela, sem esperar a data.
 *  Só no npm run dev e nas prévias da Vercel. Qualquer outro endereço, inclusive o site publicado, ignora. */
export function testPhase(dev: boolean = import.meta.env.DEV, at: Pick<Location, 'origin' | 'hostname' | 'search'> = location): OuroPhase | null {
  const preview = at.hostname.endsWith('.vercel.app') && ![SITE_URL, OLD_SITE_URL].includes(at.origin + '/');
  if (!dev && !preview) return null;
  const v = new URLSearchParams(at.search).get('ouro') as OuroPhase | null;
  return v && PHASES.includes(v) ? v : null;
}

/** A edição em uso. No modo de teste os votos vão para uma edição separada, que não conta para o resultado. */
export const ouroEdition = () => (testPhase() ? 'teste' : '2026');
