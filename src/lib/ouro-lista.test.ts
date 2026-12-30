// Confere o arquivo da lista fixa (public/ouro-2026.json), montado por scripts/ouro-lista.mjs.
import { describe, expect, it } from 'vitest';
import { POSTER_PATH } from './format';
import type { OuroFilm } from './ouro-filmes';

const raw = Object.values(import.meta.glob('../../public/ouro-2026.json', { eager: true, query: '?raw', import: 'default' }))[0] as string | undefined;

describe('public/ouro-2026.json', () => {
  it('existe, sem filme repetido e com tudo o que a votação usa', () => {
    expect(raw, 'rode: node scripts/ouro-lista.mjs').toBeTruthy();
    const list = JSON.parse(raw!) as OuroFilm[];
    expect(list.length).toBeGreaterThan(60);
    expect(new Set(list.map((f) => f.film.id)).size).toBe(list.length);
    for (const f of list) {
      expect(f.film.t, String(f.film.id)).toBeTruthy();
      expect(f.film.img, f.film.t).toMatch(POSTER_PATH);
      expect(Object.keys(f.heads).sort(), f.film.t).toEqual(['design', 'dir', 'foto', 'roteiro', 'trilha']);
    }
    expect(list.some((f) => f.film.id === 693134), 'Duna 2 é de 2024').toBe(false);
    expect(list.some((f) => f.film.id === 1368166), 'A Empregada entra').toBe(true);
  });
});
