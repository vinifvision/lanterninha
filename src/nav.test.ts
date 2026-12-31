// @vitest-environment jsdom
// Voltar sempre retorna para onde você estava: telas, overlays guardados embaixo e a casa (aba Início).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nav } from './nav';

const FILME = { id: 1, t: 'Bacurau' };
const OUTRO = { id: 2, t: 'Aquarius' };
const topo = () => nav.state.stack[nav.state.stack.length - 1];
beforeEach(() => { nav.home(); nav.tab('home'); });

describe('overlays guardados embaixo', () => {
  it('Reviews: abrir o filme e voltar retorna para as Reviews', () => {
    nav.openFilm(FILME);
    nav.open({ k: 'reviews', info: OUTRO });
    const reviews = nav.state.overlays[0];
    nav.openFilm(OUTRO);
    expect(topo()).toMatchObject({ k: 'film', info: OUTRO });
    expect(nav.state.overlays).toEqual([]);
    expect(nav.state.parked).toEqual([{ at: 1, list: [reviews] }]);

    nav.back();
    expect(nav.state.stack.length).toBe(1);
    expect(nav.state.overlays).toEqual([reviews]); // o mesmo overlay, não um novo
    expect(nav.state.parked).toEqual([]);
  });

  it('Sorteio: filme, voltar, fechar e voltar até a casa', () => {
    nav.tab('lib');
    nav.open({ k: 'tonight' });
    nav.openFilm(FILME);
    expect(nav.back()).toBe(true);
    expect(nav.state.overlays[0]).toMatchObject({ k: 'tonight' });
    expect(nav.back()).toBe(true); // fecha o Sorteio
    expect(nav.state.overlays).toEqual([]);
    expect(nav.state.tab).toBe('lib');
    expect(nav.back()).toBe(true); // vai para a casa
    expect(nav.state.tab).toBe('home');
    expect(nav.back()).toBe(false); // na casa: sai
  });

  it('o overlay guardado mantém o mesmo número (o React não recria a tela)', () => {
    nav.open({ k: 'tonight' });
    const id = nav.idOf(nav.state.overlays[0]);
    nav.openPerson('person', 7, 'Kleber');
    nav.back();
    expect(nav.idOf(nav.state.overlays[0])).toBe(id);
  });

  it('vários níveis: cada grupo volta na sua altura', () => {
    nav.open({ k: 'reviews', info: FILME });
    nav.openFriend('teteus');
    nav.open({ k: 'reviews', info: OUTRO });
    nav.openFilm(OUTRO);
    expect(nav.state.parked.map((g) => g.at)).toEqual([0, 1]);
    nav.back();
    expect(nav.state.overlays[0]).toMatchObject({ info: OUTRO });
    nav.back(); // fecha as Reviews de Aquarius
    nav.back(); // sai do perfil
    expect(nav.state.overlays[0]).toMatchObject({ info: FILME });
  });

  it('o voltar próprio do overlay (ex.: aviso de review não salva) vale de novo quando ele volta', () => {
    const voltar = vi.fn(() => true);
    nav.open({ k: 'reviews', info: FILME });
    nav.setOverlayBackHandler(voltar);
    nav.openFilm(FILME);
    nav.back();
    expect(voltar).not.toHaveBeenCalled();
    nav.back();
    expect(voltar).toHaveBeenCalledOnce();
  });

  it('Avaliar e trocar de aba começam do zero', () => {
    nav.open({ k: 'reviews', info: FILME });
    nav.startQuiz(FILME, { classic: false });
    expect(nav.state.overlays).toEqual([]);
    expect(nav.state.parked).toEqual([]);
    nav.open({ k: 'tonight' });
    nav.openFilm(OUTRO);
    nav.tab('prof');
    expect(nav.state.parked).toEqual([]);
  });
});

describe('casa', () => {
  it('no Início sem nada aberto não há para onde voltar', () => {
    expect(nav.canGoBack()).toBe(false);
    nav.tab('prof');
    expect(nav.canGoBack()).toBe(true);
    nav.back();
    expect(nav.state.tab).toBe('home');
  });

  it('do Avaliar, o voltar leva ao Início', () => {
    nav.tab('rate');
    expect(nav.back()).toBe(true);
    expect(nav.state.tab).toBe('home');
    expect(nav.back()).toBe(false);
  });

  it('atalho do Início volta para o Início', () => {
    nav.tab('lib', 'home');
    nav.back();
    expect(nav.state.tab).toBe('home');
  });
});

describe('Seu ano', () => {
  it('trocar o ano muda a tela aberta, e o voltar continua com um passo só', () => {
    nav.push({ k: 'year', year: '2026' });
    nav.setYear('2025');
    expect(nav.state.stack).toEqual([{ k: 'year', year: '2025' }]);
    nav.openFilm(FILME);
    nav.setYear('2024'); // outra tela em cima: não mexe em nada
    expect(topo()).toMatchObject({ k: 'film' });
    nav.back();
    expect(topo()).toEqual({ k: 'year', year: '2025' });
  });
});
