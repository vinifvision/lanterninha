// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SentRequest } from './SentRequest';

const m = vi.hoisted(() => ({ cancelRequest: vi.fn() }));
vi.mock('../lib/cloud', () => ({ cloud: m }));
vi.mock('../nav', () => ({ nav: {} }));

const p = { id: 'a1', username: 'pedro', display_name: 'Pedro', bio: '', avatar: '', banner: '', since: '', top4: [] };
const tocar = () => act(async () => { fireEvent.click(screen.getByRole('button')); });

beforeEach(() => { vi.useFakeTimers(); m.cancelRequest.mockReset().mockResolvedValue(''); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Cancelar pedido de amizade', () => {
  it('só cancela no segundo toque', async () => {
    const onResult = vi.fn();
    render(<SentRequest p={p} onResult={onResult} />);
    await tocar();
    expect(m.cancelRequest).not.toHaveBeenCalled();
    expect(screen.getByText('Cancelar mesmo?')).toBeTruthy();
    await tocar();
    expect(m.cancelRequest).toHaveBeenCalledWith('a1');
    expect(onResult).toHaveBeenCalledWith('');
  });

  it('sem o segundo toque, volta ao normal sozinho', async () => {
    render(<SentRequest p={p} onResult={() => {}} />);
    await tocar();
    act(() => { vi.advanceTimersByTime(3100); });
    expect(screen.getByText('Cancelar')).toBeTruthy();
    expect(m.cancelRequest).not.toHaveBeenCalled();
  });
});
