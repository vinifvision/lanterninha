// @vitest-environment jsdom
// O aviso "Marcado como visto": some sozinho, e some antes se a pessoa desmarcar ou der a nota.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { films } from '../lib/films';
import { seenToast } from '../lib/seenToast';
import { SeenToast } from './SeenToast';

const m = vi.hoisted(() => ({ startQuiz: vi.fn() }));
vi.mock('../nav', () => ({ nav: { startQuiz: m.startQuiz } }));
vi.mock('../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));

const INFO = { id: 1, t: 'Bacurau', y: '2019' };
const marcar = (info = INFO) => act(() => { films.setStatus(info, 'seen'); seenToast.show(info); });
const aviso = () => screen.queryByText('Marcado como visto');

beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); films.replaceAll([]); seenToast.hide(); render(<SeenToast />); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('Marcado como visto', () => {
  it('aparece e some sozinho em 3 segundos', () => {
    expect(aviso()).toBeNull();
    marcar();
    act(() => { vi.advanceTimersByTime(2900); });
    expect(aviso()).toBeTruthy();
    act(() => { vi.advanceTimersByTime(200); });
    act(() => { vi.advanceTimersByTime(300); });
    expect(aviso()).toBeNull();
  });

  it('"Dar nota" abre as estrelas e fecha o aviso', () => {
    marcar();
    fireEvent.click(screen.getByRole('button', { name: 'Dar nota' }));
    expect(m.startQuiz).toHaveBeenCalledWith(expect.objectContaining({ id: 1, t: 'Bacurau' }), { classic: false });
    expect(aviso()).toBeNull();
  });

  it('desmarcar o filme tira o aviso na hora', () => {
    marcar();
    act(() => { films.remove(films.all[0]); });
    expect(aviso()).toBeNull();
  });

  it('marcar outro filme recomeça o tempo', () => {
    marcar();
    act(() => { vi.advanceTimersByTime(2500); });
    marcar({ id: 2, t: 'Aquarius', y: '2016' });
    act(() => { vi.advanceTimersByTime(2500); });
    expect(aviso()).toBeTruthy();
  });
});
