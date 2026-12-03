import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./cloud', () => ({
  cloud: { state: { user: null }, syncNow: vi.fn(), loadFriends: vi.fn() },
}));

import { refresh } from './refresh';
import { queryClient } from './query';

describe('recarregar', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('manda a central buscar de novo os dados da tela', async () => {
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    const p = refresh.run();
    await vi.advanceTimersByTimeAsync(700);
    await p;
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('não começa outra recarga enquanto uma está rodando', async () => {
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    const a = refresh.run();
    const b = refresh.run();
    expect(b).toBe(a);
    await vi.advanceTimersByTimeAsync(700);
    await a;
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
