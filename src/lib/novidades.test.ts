// @vitest-environment jsdom
// Ver as Novidades testando (npm run dev, preview) não pode gastar a tela da conta no lançamento.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ conta: {} as Record<string, unknown>, site: 'https://lanterninha.vercel.app/' }));
vi.mock('./cloud', () => ({ cloud: { accountData: () => m.conta, saveAccountData: (d: Record<string, unknown>) => { Object.assign(m.conta, d); } } }));
vi.mock('./config', () => ({ isNativeApp: false, get SITE_URL() { return m.site; } }));
import { NOVIDADES, novidades } from './novidades';

beforeEach(() => { localStorage.clear(); m.conta = {}; m.site = 'https://lanterninha.vercel.app/'; });

describe('Novidades vistas', () => {
  it('testando no computador: some ali, mas a conta ainda vê no celular', () => {
    novidades.seen();
    expect(novidades.due()).toBe(false);
    localStorage.clear(); // outro aparelho, com a mesma conta
    expect(novidades.due()).toBe(true);
  });

  it('no site publicado: vale para a conta em todos os aparelhos', () => {
    m.site = location.origin + '/';
    novidades.seen();
    expect(m.conta.novidades).toBe(NOVIDADES.id);
    localStorage.clear();
    expect(novidades.due()).toBe(false);
  });
});
