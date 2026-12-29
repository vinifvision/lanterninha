// @vitest-environment jsdom
// O aviso de APK novo diz a verdade para cada pessoa: quem troca de endereço precisa entrar na conta de novo.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drafts } from '../lib/draft';
import { UpdateSheet } from './UpdateSheet';

const m = vi.hoisted(() => ({ build: 5 as number | null, conta: {} as { user: { email: string } | null; sync: string }, syncNow: vi.fn() }));
vi.mock('../lib/cloud', () => ({ cloud: { syncNow: m.syncNow }, useCloud: () => m.conta }));
vi.mock('../native', () => ({ appBuild: async () => m.build, appVersion: async () => null, devApkBuild: () => null }));
vi.mock('../nav', () => ({ useNav: () => ({ overlays: [] }) }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));

const abrir = async (build: number | null) => {
  m.build = build;
  render(<UpdateSheet />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1300); });
};
const tem = (t: RegExp) => screen.queryByText(t) !== null;

beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); m.syncNow.mockReset(); m.conta = { user: { email: 'eu@teste' }, sync: 'ok' }; });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Aviso de APK novo', () => {
  it('APK do endereço antigo: salva os filmes e avisa que precisa entrar de novo', async () => {
    await abrir(5);
    expect(tem(/mudou de endereço/)).toBe(true);
    expect(tem(/entrar na conta de novo/)).toBe(true);
    expect(tem(/por cima, sem desinstalar/)).toBe(true);
    expect(tem(/Seus filmes estão salvos na conta/)).toBe(true);
    expect(tem(/seus filmes continuam aqui/)).toBe(false);
    expect(m.syncNow).toHaveBeenCalled();
  });

  it('só diz que salvou quando salvou mesmo', async () => {
    m.conta.sync = 'err';
    await abrir(5);
    expect(tem(/Não consegui salvar/)).toBe(true);
    expect(tem(/Seus filmes estão salvos/)).toBe(false);
  });

  it('sem conta: pede para entrar ou criar uma antes', async () => {
    m.conta = { user: null, sync: 'off' };
    await abrir(5);
    expect(tem(/crie uma antes de trocar/)).toBe(true);
  });

  it('avisa se tem review sem salvar', async () => {
    drafts.keep('m1', 'Que filme', false, {});
    await abrir(5);
    expect(tem(/sem salvar/)).toBe(true);
  });

  it('APK com a assinatura antiga continua pedindo para desinstalar', async () => {
    await abrir(4);
    expect(tem(/Reinstale o Lanterninha/)).toBe(true);
    expect(screen.getByText('Desinstalar')).toBeTruthy();
  });

  it('não aparece no APK novo nem no site', async () => {
    await abrir(6);
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    await abrir(null);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
