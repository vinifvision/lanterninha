// @vitest-environment jsdom
// Voltar do navegador: uma marcação no histórico para cada passo dentro do app.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backSteps, setupHistory } from './history';
import { nav } from './nav';

const FILME = { id: 1, t: 'Bacurau' };

/** Histórico de mentira, que funciona como o do navegador (o go e o voltar avisam pelo popstate depois). */
function fakeHistory() {
  const entries: unknown[] = [null];
  let i = 0;
  let queued: number | null = null;
  const pop = () => window.dispatchEvent(new PopStateEvent('popstate'));
  return {
    get state() { return entries[i]; },
    get length() { return i; },
    pushState(s: unknown) { entries.splice(i + 1); entries.push(s); i++; },
    go(n: number) { queued = n; },
    /** O navegador termina o history.go pedido pelo app. */
    flush() { if (queued !== null) { i = Math.max(0, i + queued); queued = null; pop(); } },
    /** A pessoa aperta o voltar do navegador. Devolve false se sairia do site. */
    userBack() { if (i === 0) return false; i--; pop(); return true; },
  };
}

let h: ReturnType<typeof fakeHistory>;
let stop: () => void;
beforeEach(() => {
  nav.home();
  nav.tab('home');
  h = fakeHistory();
  stop = setupHistory(true, h as unknown as History);
});
afterEach(() => stop());

describe('voltar do navegador', () => {
  it('na casa não há marcação: o voltar sai do site', () => {
    expect(h.length).toBe(0);
  });

  it('perfil, filme, voltar, voltar, sair', () => {
    nav.tab('prof');
    nav.openFilm(FILME);
    expect(h.length).toBe(2);
    h.userBack();
    expect(nav.state.stack).toEqual([]);
    expect(nav.state.tab).toBe('prof');
    h.userBack();
    expect(nav.state.tab).toBe('home');
    expect(h.userBack()).toBe(false);
  });

  it('Quero ver, Sorteio, filme: volta pelo Sorteio e pelo Quero ver até a casa', () => {
    nav.tab('lib');
    nav.open({ k: 'tonight' });
    nav.openFilm(FILME);
    expect(h.length).toBe(backSteps());
    h.userBack();
    expect(nav.state.overlays[0]).toMatchObject({ k: 'tonight' });
    h.userBack();
    expect(nav.state.overlays).toEqual([]);
    h.userBack();
    expect(nav.state.tab).toBe('home');
    expect(h.userBack()).toBe(false);
  });

  it('voltar pelo botão do app tira a marcação que sobrou', () => {
    nav.tab('prof');
    nav.openFilm(FILME);
    nav.back();
    h.flush();
    expect(h.length).toBe(1);
    h.userBack();
    expect(nav.state.tab).toBe('home');
  });

  it('trocar de aba com telas abertas acerta as marcações', () => {
    nav.tab('prof');
    nav.openFilm(FILME);
    nav.tab('lib');
    h.flush();
    expect(h.length).toBe(1);
    nav.tab('home'); // a casa não tem marcação
    h.flush();
    expect(h.length).toBe(0);
  });

  it('atalho do Início para outra aba: uma marcação só', () => {
    nav.tab('lib', 'home');
    expect(h.length).toBe(1);
    h.userBack();
    expect(nav.state.tab).toBe('home');
    expect(h.userBack()).toBe(false);
  });

  it('o voltar do navegador não cria marcação nova', () => {
    nav.tab('prof');
    nav.openFilm(FILME);
    h.userBack();
    expect(h.length).toBe(1);
  });
});
