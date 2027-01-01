// @vitest-environment jsdom
// Nota pronta do primeiro filme do ano: abre a bandinha uma vez só e muda o título e o ingresso.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bandinha } from '../lib/bandinha';
import { films } from '../lib/films';
import { today } from '../lib/format';
import { Result } from './Result';

const m = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock('../lib/api', () => ({ posterUrl: () => '' }));
vi.mock('../lib/cloud', () => ({
  cloud: { accountData: () => ({}), saveAccountData: vi.fn() },
  useCloud: () => ({ friends: { list: [] }, sent: {}, withMe: {} }),
}));
vi.mock('../lib/share', () => ({ preloadCard: vi.fn() }));
vi.mock('./RateHome', () => ({ clearRateDraft: vi.fn() }));
vi.mock('../lib/sfx', () => ({ sfx: { tick: vi.fn(), tap: vi.fn(), reelLand: vi.fn() } }));
vi.mock('../nav', () => ({ nav: { setBackHandler: vi.fn(), open: m.open, back: vi.fn(), replace: vi.fn() } }));

const ano = String(new Date().getFullYear());
const pronta = () => render(<Result info={{ id: 1, t: 'Bacurau' }} filmKey="m1" base={4} classic={false} rewatch={null} replaced={null} answers={[]} />);
const festas = () => m.open.mock.calls.filter(([o]) => o.k === 'bandinha');

beforeEach(() => { m.open.mockClear(); localStorage.clear(); films.replaceAll([]); });
afterEach(cleanup);

it('primeiro do ano: abre a bandinha com o filme e a nota; depois de vista, só tocando nos músicos', () => {
  films.putRated({ id: 1, t: 'Bacurau', s: 4.5, c: false, d: today(), ts: 1 });
  pronta();
  expect(festas()).toHaveLength(1);
  expect(festas()[0][0]).toMatchObject({ info: { id: 1, t: 'Bacurau' }, nota: 4.5, year: ano });
  expect(screen.getByRole('heading').textContent).toBe(`Seu primeiro filme de ${ano}`);
  expect(screen.getByText(`1ª sessão de ${ano}`)).toBeTruthy();
  cleanup();
  bandinha.seen(ano); // a cena marca quando a porta abre
  pronta();
  expect(festas()).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Ver a bandinha de novo' }));
  expect(festas()).toHaveLength(2);
});

it('do segundo em diante, a Nota pronta continua como era', () => {
  films.putRated({ id: 2, t: 'Aquarius', s: 4, c: false, d: today(), ts: 1 });
  films.putRated({ id: 1, t: 'Bacurau', s: 4.5, c: false, d: today(), ts: 2 });
  pronta();
  expect(festas()).toHaveLength(0);
  expect(screen.getByRole('heading').textContent).toBe('Seu 2º filme do ano');
});
