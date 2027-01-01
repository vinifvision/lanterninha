// @vitest-environment jsdom
// A bandinha para quem já viu filme no ano: abre uma vez, com o primeiro filme, e nunca por cima de outra coisa.
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { bandinha } from '../lib/bandinha';
import { films } from '../lib/films';
import { YearOpener } from './YearOpener';

const m = vi.hoisted(() => ({
  nav: { overlays: [] as unknown[], stack: [] as unknown[] },
  cloud: { user: { id: 'eu' } as { id: string } | null, sync: 'ok' },
  novidades: false, open: vi.fn(), prepara: vi.fn(),
}));
vi.mock('../nav', () => ({ nav: { state: m.nav, open: m.open }, useNav: () => m.nav }));
vi.mock('../lib/cloud', () => ({ cloud: { accountData: () => ({}), saveAccountData: vi.fn() }, useCloud: () => m.cloud }));
vi.mock('../lib/novidades', () => ({ novidades: { due: () => m.novidades } }));
vi.mock('../lib/guide', () => ({ guide: { pending: () => false } }));
vi.mock('../bandinha/Bandinha', () => ({ prepara: m.prepara, deitada: () => false }));

const ano = new Date().getFullYear();
const entra = async () => {
  render(<YearOpener />);
  await act(async () => { await vi.advanceTimersByTimeAsync(1000); await vi.dynamicImportSettled(); });
};
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear(); m.open.mockClear();
  m.nav.overlays = []; m.nav.stack = []; m.cloud.user = { id: 'eu' }; m.cloud.sync = 'ok'; m.novidades = false;
  films.replaceAll([
    { id: 2, t: 'Aquarius', s: 5, c: false, d: `${ano}-01-01`, ts: 2 },
    { id: 1, t: 'Bacurau', s: 3, c: false, d: `${ano}-01-01`, ts: 1 },
    { id: 9, t: 'Antigo', s: 4, c: false, d: `${ano - 1}-12-31`, ts: 9 },
  ]);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

it('abre com o primeiro filme do ano, e depois de vista não volta', async () => {
  await entra();
  expect(m.open).toHaveBeenCalledTimes(1);
  expect(m.open.mock.calls[0][0]).toMatchObject({ k: 'bandinha', info: { id: 1 }, nota: 3, year: String(ano) });
  cleanup();
  bandinha.seen(String(ano)); // a cena marca quando a porta abre
  await entra();
  expect(m.open).toHaveBeenCalledTimes(1);
});

it('espera: sem conta, sincronizando, com algo aberto ou com Novidades na frente, não abre', async () => {
  m.cloud.user = null; await entra(); cleanup();
  m.cloud.user = { id: 'eu' }; m.cloud.sync = 'busy'; await entra(); cleanup();
  m.cloud.sync = 'ok'; m.nav.stack = [{ k: 'film' }]; await entra(); cleanup();
  m.nav.stack = []; m.novidades = true; await entra();
  expect(m.open).not.toHaveBeenCalled();
});

it('sem filme no ano, nada acontece', async () => {
  films.replaceAll([{ id: 9, t: 'Antigo', s: 4, c: false, d: `${ano - 1}-12-31`, ts: 9 }]);
  await entra();
  expect(m.open).not.toHaveBeenCalled();
});
