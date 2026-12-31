// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import regras from '../../supabase-ouro-regras.sql?raw';
import sql from '../../supabase-ouro.sql?raw';
import top3 from '../../supabase-ouro-top3.sql?raw';
import categorias from '../../supabase-ouro-categorias.sql?raw';
import { canSend, maxOf, OURO_CATS, OURO_DATES, OURO_MIN_SEEN, ouroPhase, promote, rowToVote, sameVotes, testPhase, toggleVote, votesToRows, voteToRow, type OuroVote } from './ouro';

const ms = (quando: string) => Date.parse(quando);

describe('fases', () => {
  const fase = (quando: string, votou = false) => ouroPhase(OURO_DATES, votou, ms(quando));

  it('as datas e o mínimo de filmes do código são os mesmos do banco', () => {
    const linha = /\('2026',\s*'([^']+)', '([^']+)', '([^']+)'\)/.exec(sql)!;
    expect(linha.slice(1).map((d) => ms(d.replace(' ', 'T')))).toEqual([OURO_DATES.opens, OURO_DATES.closes, OURO_DATES.result]);
    expect(regras).toContain(`ouro_seen_count() >= ${OURO_MIN_SEEN}`);
    expect(regras).toContain(`ouro_seen_count() < ${OURO_MIN_SEEN}`);
  });

  it('troca na hora exata de cada data', () => {
    expect(fase('2027-01-07T23:59:59-03:00')).toBe('vemai');
    expect(fase('2027-01-08T00:00:00-03:00')).toBe('votar');
    expect(fase('2027-01-15T23:59:59-03:00')).toBe('votar');
    expect(fase('2027-01-16T00:00:00-03:00')).toBe('hoje');
    expect(fase('2027-01-16T18:59:59-03:00')).toBe('hoje');
    expect(fase('2027-01-16T19:00:00-03:00')).toBe('resultado');
  });
  it('quem já votou só vê diferença enquanto a votação está aberta', () => {
    expect(fase('2027-01-10T12:00:00-03:00', true)).toBe('votou');
    expect(fase('2027-01-16T12:00:00-03:00', true)).toBe('hoje');
  });
});

describe('modo de teste', () => {
  const em = (url: string, dev = false) => testPhase(dev, new URL(url) as unknown as Location);

  it('funciona no npm run dev e na prévia da Vercel', () => {
    expect(em('http://localhost:5173/?ouro=votar', true)).toBe('votar');
    expect(em('https://lanterninha-git-feat-x.vercel.app/?ouro=resultado')).toBe('resultado');
  });
  it('nunca funciona no site publicado', () => {
    for (const site of ['https://lanterninha.com', 'https://www.lanterninha.com', 'https://lanterninha.vercel.app', 'https://vercel.app.outro.com'])
      expect(em(`${site}/?ouro=resultado`)).toBeNull();
  });
  it('ignora fase que não existe ou endereço sem ela', () => {
    expect(em('http://localhost:5173/?ouro=xyz', true)).toBeNull();
    expect(em('http://localhost:5173/', true)).toBeNull();
  });
});

describe('votos', () => {
  const filme: OuroVote = { cat: 'ano', film: { id: 1, t: 'Bacurau', y: '2026', img: '/b.jpg' } };
  const pessoa: OuroVote = { cat: 'atriz', film: filme.film, person: { id: 9, name: 'Sônia Braga', photo: '/s.jpg' } };

  it('vai para o banco e volta igual', () => {
    for (const v of [filme, pessoa]) expect(rowToVote(voteToRow(v))).toEqual(v);
  });
  it('voto em filme não leva pessoa', () => {
    expect(voteToRow({ ...pessoa, cat: 'nac' }).person_id).toBeNull();
  });
  const top = (...ids: number[]): OuroVote[] => ids.map((id) => ({ cat: 'ano', film: { id, t: 'F' + id } }));
  const ids = (votes: OuroVote[]) => votes.map((v) => v.film.id);
  it('cada escolha ocupa o próximo lugar, a quarta não entra, e tirar uma faz as de baixo subirem', () => {
    const tres = top(1, 2, 3).reduce(toggleVote, [] as OuroVote[]);
    expect(ids(tres)).toEqual([1, 2, 3]);
    expect(toggleVote(tres, top(4)[0])).toBe(tres);
    expect(ids(toggleVote(tres, top(1)[0]))).toEqual([2, 3]);
  });
  it('a decepção é uma só: escolher outra troca', () => {
    const [a, b] = top(1, 2).map((v): OuroVote => ({ ...v, cat: 'decepcao' }));
    expect(toggleVote([pessoa, a], b)).toEqual([pessoa, b]);
  });
  it('o 3º vira o 1º e os outros descem, sem mexer nas outras categorias', () => {
    const depois = promote([pessoa, ...top(1, 2, 3)], top(3)[0]);
    expect(depois).toEqual([pessoa, ...top(3, 1, 2)]);
  });
  it('o lugar vai para o banco pela ordem dentro da categoria', () => {
    expect(votesToRows([...top(5), pessoa, ...top(6, 7)]).map((r) => [r.category, r.film_id, r.place])).toEqual([['ano', 5, 1], ['atriz', 1, 1], ['ano', 6, 2], ['ano', 7, 3]]);
  });
  it('trocar a ordem conta como mudança; a ordem entre categorias, não', () => {
    expect(sameVotes(top(1, 2), top(2, 1))).toBe(false);
    expect(sameVotes([pessoa, ...top(1, 2)], [...top(1, 2), pessoa])).toBe(true);
    expect(sameVotes(top(1), top(1, 2))).toBe(false);
  });
  it('o banco aceita os mesmos lugares que o app', () => {
    expect(top3).toContain(`place between 1 and ${maxOf('ano')}`);
    expect(top3).toContain(`category <> 'decepcao' or place = ${maxOf('decepcao')}`);
    expect(top3).toContain(`ouro_seen_count() < ${OURO_MIN_SEEN}`);
  });
  it('a mesma atriz em outro filme é outro voto', () => {
    const outroFilme: OuroVote = { ...pessoa, film: { id: 2, t: 'Aquarius' } };
    expect(toggleVote([pessoa], outroFilme)).toEqual([pessoa, outroFilme]);
  });
  it('só a decepção não basta para enviar', () => {
    expect(canSend([{ ...filme, cat: 'decepcao' }])).toBe(false);
    expect(canSend([filme])).toBe(true);
  });
  it('descarta linha fora do formato e imagem de outro site', () => {
    const linha = voteToRow(filme);
    for (const ruim of [null, {}, { ...linha, category: 'pior' }, { ...linha, film_id: 0 }, { ...linha, info: {} }, { ...linha, category: 'ator' }])
      expect(rowToVote(ruim)).toBeNull();
    expect(rowToVote({ ...linha, info: { t: 'Bacurau', img: 'https://outro.com/x.jpg' } })?.film.img).toBe('');
  });
  it('as categorias são as mesmas aceitas pelo banco', () => {
    const lista = /category in\s*\(('foto'[^)]*)\)/.exec(categorias)![1];
    expect(lista.replace(/'/g, '').split(',')).toEqual([...OURO_CATS]);
  });
});
