// @vitest-environment jsdom
// Peças base: grade de pôster e linha de filme mostram a nota pequena certa e abrem o filme.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilmRow } from './FilmRow';
import { PosterCell, PosterGrid, PosterSkeleton } from './PosterGrid';

vi.mock('../../lib/api', () => ({ posterUrl: () => 'poster.jpg' }));

afterEach(cleanup);

describe('PosterGrid', () => {
  it('usa 3 colunas por padrão e 4 quando pedido', () => {
    const { container, rerender } = render(<PosterGrid>{null}</PosterGrid>);
    expect(container.firstElementChild?.className).toBe('ui-pgrid c3');
    rerender(<PosterGrid cols={4}>{null}</PosterGrid>);
    expect(container.firstElementChild?.className).toBe('ui-pgrid c4');
  });

  it('mostra a nota com vírgula e nunca o ½', () => {
    render(<PosterCell title="Bacurau" img="/b.jpg" note={4.5} onClick={() => {}} />);
    expect(screen.getByText('★ 4,5')).toBeTruthy();
    expect(document.body.textContent).not.toContain('½');
  });

  it('mostra o texto quando não tem nota, e nada quando não tem nenhum dos dois', () => {
    const { rerender } = render(<PosterCell title="Bacurau" label="Quero ver" onClick={() => {}} />);
    expect(screen.getByText('Quero ver').className).toBe('ui-note off');
    rerender(<PosterCell title="Bacurau" onClick={() => {}} />);
    expect(document.querySelector('.ui-note')).toBeNull();
  });

  it('quem viu sem dar nota ganha o ✓ no lugar da palavra, e a nota vence o ✓', () => {
    const { rerender } = render(<PosterCell title="Bacurau" seen onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Bacurau, Já vi' })).toBeTruthy();
    expect(document.querySelector('.seenmk')).toBeTruthy();
    expect(document.body.textContent).not.toContain('Já vi');
    rerender(<PosterCell title="Bacurau" seen note={4} onClick={() => {}} />);
    expect(document.querySelector('.seenmk')).toBeNull();
    expect(screen.getByText('★ 4')).toBeTruthy();
  });

  it('abre o filme no clique e só anima os primeiros', () => {
    const fn = vi.fn();
    const { rerender } = render(<PosterCell title="Bacurau" index={2} onClick={fn} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bacurau' }));
    expect(fn).toHaveBeenCalledOnce();
    expect(screen.getByRole('button').className).toContain('in');
    rerender(<PosterCell title="Bacurau" index={40} onClick={fn} />);
    expect(screen.getByRole('button').className).not.toContain('in');
  });

  it('aceita uma classe a mais na grade e no pôster', () => {
    const { container } = render(<PosterGrid className="pgrid"><PosterCell title="Bacurau" className="got" index={40} onClick={() => {}} /></PosterGrid>);
    expect(container.firstElementChild?.className).toBe('ui-pgrid c3 pgrid');
    expect(screen.getByRole('button').className).toBe('ui-pcell got');
  });

  it('põe o selo dentro do pôster', () => {
    render(<PosterCell title="Bacurau" onClick={() => {}} badge={<i className="mk">✓</i>} />);
    expect(document.querySelector('.ui-poster .mk')).toBeTruthy();
  });

  it('mostra o ícone ao lado da nota, mesmo sem nota nem texto', () => {
    render(<PosterCell title="Bacurau" onClick={() => {}} extra={<svg aria-label="Cinema" />} />);
    expect(document.querySelector('.ui-note svg')).toBeTruthy();
  });

  it('mostra pôsteres vazios enquanto carrega, escondidos do leitor de tela', () => {
    const { container } = render(<PosterGrid><PosterSkeleton n={4} /></PosterGrid>);
    const cells = container.querySelectorAll('.ui-pcell.sk');
    expect(cells.length).toBe(4);
    expect(cells[0].getAttribute('aria-hidden')).toBe('true');
  });
});

describe('FilmRow', () => {
  it('mostra nome, nota e a linha de baixo', () => {
    render(<FilmRow title="O Agente Secreto" img="/a.jpg" note={5} sub="2025" onClick={() => {}} />);
    expect(screen.getByText('O Agente Secreto')).toBeTruthy();
    expect(screen.getByText('★ 5')).toBeTruthy();
    expect(screen.getByText('2025')).toBeTruthy();
  });

  it('mostra o que vier antes e depois, e abre o filme', () => {
    const fn = vi.fn();
    render(<FilmRow title="Aquarius" seen lead={<span>12</span>} trail={<span>›</span>} onClick={fn} />);
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('›')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Já vi' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button'));
    expect(fn).toHaveBeenCalledOnce();
  });

  it('troca o pôster pela imagem dada (pessoa ou produtora)', () => {
    render(<FilmRow title="Kleber Mendonça Filho" pic={<span className="v2sface">KF</span>} onClick={() => {}} />);
    expect(document.querySelector('.v2sface')).toBeTruthy();
    expect(document.querySelector('.ui-poster')).toBeNull();
  });
});
