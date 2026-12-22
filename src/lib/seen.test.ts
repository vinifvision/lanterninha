import { beforeEach, describe, expect, it, vi } from 'vitest';
import { keys } from './keys';
import { queryClient } from './query';
import { markLikesSeen, markNotices, markSeen } from './seen';
import type { CineTag, FriendRating, Profile } from './types';

const nuvem = vi.hoisted(() => ({ friendSeen: vi.fn(), markFriendSeen: vi.fn(), myLikes: vi.fn(), markLikesSeen: vi.fn(), saveAccountData: vi.fn(), accountData: vi.fn() }));
vi.mock('./cloud', () => ({ cloud: nuvem }));

const daAna = (ts: number, nts?: number) => ({ p: { id: 'ana' }, f: { ts, nts } }) as unknown as FriendRating;
const vistos = () => queryClient.getQueryData(keys.friendSeen('eu'));

beforeEach(() => { vi.clearAllMocks(); queryClient.clear(); nuvem.friendSeen.mockResolvedValue({ ana: 50, bia: 9 }); });

describe('markSeen', () => {
  it('sem ter passado pelo Início, busca antes e não perde o que já foi visto dos outros', async () => {
    await markSeen('eu', daAna(80));
    expect(vistos()).toEqual({ ana: 80, bia: 9 });
    expect(nuvem.markFriendSeen).toHaveBeenCalledWith('ana', 80);
  });

  it('review antiga não volta a data para trás', async () => {
    await markSeen('eu', daAna(20));
    expect(vistos()).toEqual({ ana: 50, bia: 9 });
    expect(nuvem.markFriendSeen).not.toHaveBeenCalled();
  });

  it('conta a hora da review escrita depois da nota', async () => {
    await markSeen('eu', daAna(20, 90));
    expect(nuvem.markFriendSeen).toHaveBeenCalledWith('ana', 90);
  });
});

describe('markLikesSeen', () => {
  const likes = [{ key: 'm1', by: 'ana', at: 30 }, { key: 'm1', by: 'bia', at: 40 }, { key: 'm2', by: 'ana', at: 99 }];

  it('marca até a curtida mais nova só daquele filme', async () => {
    nuvem.myLikes.mockResolvedValue({ likes, seen: {} });
    await markLikesSeen('eu', 'm1');
    expect(nuvem.markLikesSeen).toHaveBeenCalledWith({ m1: 40 });
    expect(queryClient.getQueryData(keys.myLikes('eu'))).toEqual({ likes, seen: { m1: 40 } });
  });

  it('nada novo: não grava de novo', async () => {
    nuvem.myLikes.mockResolvedValue({ likes, seen: { m1: 40 } });
    await markLikesSeen('eu', 'm1');
    expect(nuvem.markLikesSeen).not.toHaveBeenCalled();
  });
});

describe('markNotices (abrir a tela de Avisos)', () => {
  const tags = [{ id: 7 }, { id: 4 }] as CineTag[];
  const pedidos = [{ id: 'bia' }] as Profile[];
  const likes = { likes: [{ key: 'm1', by: 'ana', at: 30 }, { key: 'm2', by: 'ana', at: 99 }], seen: { m2: 99 } };

  it('marca convites, pedidos e curtidas de uma vez', async () => {
    nuvem.accountData.mockReturnValue({});
    await markNotices('eu', likes, tags, pedidos);
    expect(nuvem.saveAccountData).toHaveBeenCalledWith({ avisos: { tag: 7, from: ['bia'] } });
    expect(nuvem.markLikesSeen).toHaveBeenCalledWith({ m1: 30 });
  });

  it('sem nada novo, não grava', async () => {
    nuvem.accountData.mockReturnValue({ avisos: { tag: 7, from: ['bia'] } });
    await markNotices('eu', { ...likes, seen: { m1: 30, m2: 99 } }, tags, pedidos);
    expect(nuvem.saveAccountData).not.toHaveBeenCalled();
    expect(nuvem.markLikesSeen).not.toHaveBeenCalled();
  });
});
