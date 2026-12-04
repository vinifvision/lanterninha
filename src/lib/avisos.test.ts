import { describe, expect, it } from 'vitest';
import { FIRST_LOOK_MS, newestByFriend, unseenFriends } from './avisos';
import type { FriendRating } from './types';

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
