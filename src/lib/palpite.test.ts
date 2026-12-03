import { describe, expect, it, vi } from 'vitest';
import { pickGuess } from './palpite';
import type { FriendRating, Profile } from './types';

/** Um amigo e um filme que ele avaliou, como aparece no diário. */
const amigo = (id: string): Profile => ({ id, username: id } as Profile);
const nota = (quem: string, filme: number): FriendRating =>
  ({ p: amigo(quem), f: { t: 'Filme ' + filme, id: filme, s: 4, c: false } } as FriendRating);

describe('pickGuess (filme do Palpite)', () => {
  it('escolhe o mais recente em que você ainda não chutou', async () => {
    const diario = [nota('ana', 1), nota('ana', 2), nota('bia', 3)];
    const chutes = vi.fn(async (id: string) => new Set(id === 'ana' ? ['m1'] : []));
    expect(await pickGuess(diario, chutes)).toBe(diario[1]);
  });

  it('busca os chutes de cada amigo uma vez só', async () => {
    const chutes = vi.fn(async () => new Set(['m1', 'm2']));
    await pickGuess([nota('ana', 1), nota('ana', 2)], chutes);
    expect(chutes).toHaveBeenCalledTimes(1);
  });

  it('devolve null quando você já chutou em todos', async () => {
    expect(await pickGuess([nota('ana', 1)], async () => new Set(['m1']))).toBeNull();
  });

  it('devolve null quando o palpite ainda não está ligado no banco', async () => {
    expect(await pickGuess([nota('ana', 1)], async () => null)).toBeNull();
  });

  it('só olha os 12 mais recentes', async () => {
    const diario = Array.from({ length: 13 }, (_, i) => nota('ana', i + 1));
    const todosMenosOUltimo = new Set(diario.slice(0, 12).map((r) => 'm' + r.f.id));
    expect(await pickGuess(diario, async () => todosMenosOUltimo)).toBeNull();
  });
});
