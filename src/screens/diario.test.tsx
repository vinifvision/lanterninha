// @vitest-environment jsdom
// Diário e Reviews com um filme revisto: cada sessão no seu dia, com a sua nota e a sua review.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import type { Film } from '../lib/types';
import { nav } from '../nav';
import { Diary } from './Diary';
import { MyReviews } from './MyReviews';

vi.mock('../lib/cloud', () => ({ useCloud: () => ({ friends: { list: [] } }) }));
vi.mock('../lib/api', () => ({ posterUrl: () => '' }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));

const revisto: Film = { t: 'Aquarius', id: 1, s: 4.5, c: false, d: '2026-12-20', ts: 2, n: 2, p: 4, note: 'Segunda', old: [{ s: 4, ts: 1, d: '2024-03-14', w: 'cine', note: 'Primeira' }] };
const linhas = () => screen.getAllByRole('button', { name: /Aquarius/ }).map((b) => b.textContent);

beforeEach(() => films.replaceAll([structuredClone(revisto)]));
afterEach(() => { cleanup(); nav.home(); });

describe('Diário', () => {
  it('mostra o filme revisto em cada mês, com a nota daquela vez', () => {
    render(<Diary />);
    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(screen.getByText('Março de 2024')).toBeTruthy();
    const [nova, velha] = linhas();
    expect(nova).toContain('★ 4,5');
    expect(nova).toContain('Revi');
    expect(velha).toContain('★ 4');
    expect(velha).toContain('Cinema');
    expect(velha).not.toContain('Revi');
  });

  it('sessão do Revi antigo, sem data, não aparece', () => {
    films.replaceAll([{ ...structuredClone(revisto), old: undefined }]);
    render(<Diary />);
    expect(linhas()).toHaveLength(1);
    expect(screen.queryByText('Sem data')).toBeNull();
  });

  it('última sessão sem data continua no diário, em "Sem data"', () => {
    films.replaceAll([{ ...structuredClone(revisto), d: undefined }]);
    render(<Diary />);
    expect(linhas()).toHaveLength(2);
    expect(screen.getByText('Sem data')).toBeTruthy();
  });
});

describe('Minhas reviews', () => {
  it('mostra a review de cada sessão', () => {
    render(<MyReviews />);
    expect(screen.getByText('Segunda')).toBeTruthy();
    expect(screen.getByText('Primeira')).toBeTruthy();
  });

  it('do ano, só as daquele ano', () => {
    render(<MyReviews year="2024" />);
    expect(screen.queryByText('Segunda')).toBeNull();
    expect(screen.getByText('Primeira')).toBeTruthy();
  });

  it('tocar abre a review, e a antiga já vem aberta', () => {
    render(<MyReviews />);
    const [nova, velha] = screen.getAllByRole('button', { name: 'Ler a review de Aquarius' });
    fireEvent.click(nova);
    expect(nav.state.overlays.slice(-1)[0]).toMatchObject({ k: 'reviews', no: undefined });
    fireEvent.click(velha);
    expect(nav.state.overlays.slice(-1)[0]).toMatchObject({ k: 'reviews', no: 0 });
    expect(nav.state.stack).toHaveLength(0);
  });

  it('o nome do filme continua abrindo o filme', () => {
    render(<MyReviews />);
    fireEvent.click(screen.getAllByRole('link', { name: 'Aquarius' })[0]);
    expect(nav.state.stack.slice(-1)[0]).toMatchObject({ k: 'film' });
  });
});
