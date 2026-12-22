import { describe, expect, it } from 'vitest';
import { cleanMark, FIRST_LOOK_MS, likeNotices, newAsk, newestByFriend, unseenFriends, wroteLater } from './avisos';
import type { CineTag, Film, FriendRating, Profile } from './types';

const NOW = Date.UTC(2026, 11, 4, 12);
const HOUR = 3600000;

// Monta uma linha do diário dos amigos só com o que a regra usa (id do amigo e data da nota).
const r = (id: string, ts: number): FriendRating => ({ p: { id }, f: { ts } } as unknown as FriendRating);

describe('newestByFriend', () => {
  it('pega a review mais nova de cada amigo', () => {
    const m = newestByFriend([r('ana', NOW - 5 * HOUR), r('ana', NOW - HOUR), r('bia', NOW - 2 * HOUR)]);
    expect(m.get('ana')?.f.ts).toBe(NOW - HOUR);
    expect(m.get('bia')?.f.ts).toBe(NOW - 2 * HOUR);
  });
});

describe('unseenFriends', () => {
  it('acende quando o amigo avaliou depois da última review que você viu', () => {
    const s = unseenFriends([r('ana', NOW - HOUR)], { ana: NOW - 3 * HOUR }, NOW);
    expect(s.has('ana')).toBe(true);
  });

  it('apaga depois que você abriu a review mais nova', () => {
    const s = unseenFriends([r('ana', NOW - HOUR)], { ana: NOW - HOUR }, NOW);
    expect(s.has('ana')).toBe(false);
  });

  it('acende de novo quando o amigo avalia outro filme', () => {
    const seen = { ana: NOW - 3 * HOUR };
    const s = unseenFriends([r('ana', NOW - 3 * HOUR), r('ana', NOW - HOUR)], seen, NOW);
    expect(s.has('ana')).toBe(true);
  });

  it('não acende por review antiga, mesmo que você nunca tenha aberto', () => {
    const s = unseenFriends([r('ana', NOW - FIRST_LOOK_MS - HOUR)], {}, NOW);
    expect(s.has('ana')).toBe(false);
  });

  it('acende para amigo nunca aberto com review desta semana', () => {
    const s = unseenFriends([r('ana', NOW - 2 * 86400000)], {}, NOW);
    expect(s.has('ana')).toBe(true);
  });

  it('amigo sem reviews fica apagado', () => {
    expect(unseenFriends([], { ana: NOW }, NOW).size).toBe(0);
  });
});

describe('review escrita depois da nota', () => {
  const depois = { p: { id: 'ana' }, f: { ts: NOW - 5 * HOUR, nts: NOW - HOUR } } as unknown as FriendRating;

  it('acende de novo, mesmo com a nota já vista', () => {
    expect(unseenFriends([depois], { ana: NOW - 5 * HOUR }, NOW).has('ana')).toBe(true);
    expect(unseenFriends([depois], { ana: NOW - HOUR }, NOW).has('ana')).toBe(false);
  });

  it('só conta como "escreveu uma review" se não foi logo depois da nota', () => {
    expect(wroteLater(depois.f)).toBe(true);
    expect(wroteLater({ ...depois.f, nts: depois.f.ts! + 60000 })).toBe(false);
    expect(wroteLater(r('ana', NOW).f)).toBe(false);
  });
});

describe('likeNotices', () => {
  const amigos = [{ id: 'ana' }, { id: 'bia' }] as Profile[];
  const filmes: Film[] = [
    { id: 1, t: 'Aquarius', s: 5, c: false, note: 'Lindo' },
    { id: 2, t: 'Bacurau', s: 4, c: false, note: 'Forte' },
    { id: 3, t: 'Só nota', s: 4, c: false },
  ];
  const curtiu = (by: string, id: number, at = NOW - HOUR) => ({ key: 'm' + id, by, at });
  const listas = (likes: ReturnType<typeof curtiu>[], seen = {}) => {
    const r = likeNotices({ likes, seen }, filmes, amigos, NOW);
    const nomes = (l: typeof r.fresh) => l.map((n) => [n.film.t, n.who.map((p) => p.id).join()]);
    return { novos: nomes(r.fresh), antes: nomes(r.old) };
  };
  const avisos = (...a: Parameters<typeof listas>) => listas(...a).novos;

  it('junta quem curtiu a mesma review, do mais novo para o mais antigo', () => {
    expect(avisos([curtiu('ana', 1, NOW - 3 * HOUR), curtiu('ana', 2, NOW - 2 * HOUR), curtiu('bia', 1)])).toEqual([['Aquarius', 'bia,ana'], ['Bacurau', 'ana']]);
  });

  it('abrir uma review não apaga o aviso da outra', () => {
    expect(avisos([curtiu('ana', 1), curtiu('ana', 2)], { m1: NOW - HOUR })).toEqual([['Bacurau', 'ana']]);
  });

  it('curtida nova depois de vista avisa só quem curtiu agora', () => {
    expect(avisos([curtiu('ana', 1, NOW - 3 * HOUR), curtiu('bia', 1)], { m1: NOW - 3 * HOUR })).toEqual([['Aquarius', 'bia']]);
  });

  it('a curtida já vista não some: desce para "Antes"', () => {
    expect(listas([curtiu('ana', 1), curtiu('ana', 2)], { m1: NOW }).antes).toEqual([['Aquarius', 'ana']]);
  });

  it('a já vista some depois de uma semana; a que você não viu continua esperando', () => {
    const velha = NOW - FIRST_LOOK_MS - HOUR;
    expect(listas([curtiu('ana', 1, velha)], { m1: NOW })).toEqual({ novos: [], antes: [] });
    expect(listas([curtiu('ana', 1, velha)], { m1: velha - HOUR }).novos).toEqual([['Aquarius', 'ana']]);
  });

  it('não avisa curtida antiga, de quem não é mais amigo ou de review apagada', () => {
    expect(avisos([curtiu('ana', 1, NOW - FIRST_LOOK_MS - HOUR), curtiu('ex', 2), curtiu('ana', 3), curtiu('ana', 9)])).toEqual([]);
  });
});

describe('newAsk (convites e pedidos)', () => {
  const tag = (id: number) => ({ id }) as CineTag;
  const visto = { tag: 5, from: ['ana'] };

  it('acende com convite ou pedido novo, e fica apagada para o que já foi visto, mesmo sem resposta', () => {
    expect(newAsk([tag(5)], [{ id: 'ana' } as Profile], visto)).toBe(false);
    expect(newAsk([tag(6)], [], visto)).toBe(true);
    expect(newAsk([], [{ id: 'bia' } as Profile], visto)).toBe(true);
  });

  it('dado estranho na conta conta como nada visto', () => {
    expect(cleanMark('x')).toEqual({ tag: 0, from: [] });
    expect(cleanMark({ tag: 'a', from: [1, 'ana'] })).toEqual({ tag: 0, from: ['ana'] });
  });
});
