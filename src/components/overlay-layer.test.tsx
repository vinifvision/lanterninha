// @vitest-environment jsdom
// Overlay guardado embaixo de uma tela: continua o mesmo (não perde o que tinha) e some de verdade,
// até o popup que vai direto no corpo da página (como o "Hoje é dia de" do Sorteio).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nav } from '../nav';
import { OverlayLayer, OverlayPortal } from './Overlay';

const FILME = { id: 1, t: 'Triângulo da Tristeza' };

/** Imita o Sorteio: tem estado próprio (o filme sorteado) e um popup no corpo da página. */
function SorteioFalso() {
  const [n, setN] = useState(0);
  return (
    <>
      <button onClick={() => setN(n + 1)}>sortear {n}</button>
      {n > 0 && <OverlayPortal><p>hoje é dia de {n}</p></OverlayPortal>}
    </>
  );
}

const guardado = (el: HTMLElement) => !!el.closest('.ovslot.parked[inert]');

beforeEach(() => { nav.home(); nav.tab('home'); });
afterEach(cleanup);

describe('overlay guardado', () => {
  it('abrir o filme pelo Sorteio esconde tudo dele, e voltar traz o mesmo sorteio', () => {
    act(() => nav.open({ k: 'tonight' }));
    render(<OverlayLayer render={() => <SorteioFalso />} />);
    fireEvent.click(screen.getByText('sortear 0'));
    expect(guardado(screen.getByText('hoje é dia de 1'))).toBe(false);

    act(() => nav.openFilm(FILME));
    expect(guardado(screen.getByText('sortear 1'))).toBe(true);
    expect(guardado(screen.getByText('hoje é dia de 1'))).toBe(true); // o popup some junto

    act(() => { nav.back(); });
    expect(guardado(screen.getByText('sortear 1'))).toBe(false); // mesmo sorteio, não recomeçou
    expect(guardado(screen.getByText('hoje é dia de 1'))).toBe(false);
  });
});
