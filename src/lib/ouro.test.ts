// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import sql from '../../supabase-ouro.sql?raw';
import { canSend, OURO_CATS, ouroPhase, ouroVemAi, rowToVote, testPhase, toggleVote, voteToRow, type OuroVote } from './ouro';

const ms = (quando: string) => Date.parse(quando);
const em = (quando: string) => vi.spyOn(Date, 'now').mockReturnValue(ms(quando));
afterEach(() => vi.restoreAllMocks());

describe('Vem aí o Lanterninha de Ouro', () => {
  it('vale até o último minuto de 15 de janeiro, no horário de Recife', () => {
    em('2027-01-15T23:59:00-03:00');
    expect(ouroVemAi()).toBe(true);
  });
  it('some quando o prazo passa', () => {
    em('2027-01-16T00:00:00-03:00');
    expect(ouroVemAi()).toBe(false);
  });
});

describe('fases', () => {
  const datas = { opens: ms('2027-01-08T00:00-03:00'), closes: ms('2027-01-16T00:00-03:00'), result: ms('2027-01-16T19:00-03:00') };
  const fase = (quando: string, votou = false) => ouroPhase(datas, votou, ms(quando));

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
  it('escolher troca o voto da categoria, e tocar de novo tira', () => {
    const outro: OuroVote = { ...filme, film: { id: 2, t: 'Aquarius' } };
    expect(toggleVote([filme, pessoa], outro)).toEqual([pessoa, outro]);
    expect(toggleVote([filme, pessoa], filme)).toEqual([pessoa]);
  });
  it('a mesma atriz em outro filme é outro voto', () => {
    const outroFilme: OuroVote = { ...pessoa, film: { id: 2, t: 'Aquarius' } };
    expect(toggleVote([pessoa], outroFilme)).toEqual([outroFilme]);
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
    const lista = /category in\s*\(('foto'[^)]*)\)/.exec(sql)![1];
    expect(lista.replace(/'/g, '').split(',')).toEqual([...OURO_CATS]);
  });
});
