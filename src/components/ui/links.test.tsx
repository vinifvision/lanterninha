// @vitest-environment jsdom
// A regra dos toques: pessoa abre o perfil, filme abre a página do filme, e o cartão faz o resto.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nav } from '../../nav';
import { LikedBy } from '../LikeButton';
import { FilmRow } from './FilmRow';
import { FilmLink, PersonLink, TapCard } from './Links';
import { PosterCell } from './PosterGrid';

vi.mock('../../lib/api', () => ({ posterUrl: () => 'poster.jpg' }));
vi.mock('../../lib/sfx', () => ({ sfx: { tap: vi.fn() } }));

const FILME = { id: 1, t: 'Bacurau' };
const topo = () => nav.state.stack[nav.state.stack.length - 1];
beforeEach(() => nav.home());
afterEach(cleanup);

describe('links de pessoa e de filme', () => {
  it('pessoa abre o perfil, filme abre a página, e o cartão não dispara junto', () => {
    const cartao = vi.fn();
    render(
      <TapCard label="Ler a review" onClick={cartao}>
        <PersonLink id="amigo">Teteus</PersonLink>
        <FilmLink film={FILME}>Bacurau</FilmLink>
      </TapCard>,
    );
    fireEvent.click(screen.getByText('Teteus'));
    expect(topo()).toEqual({ k: 'friend', id: 'amigo' });
    fireEvent.keyDown(screen.getByRole('link', { name: 'Bacurau' }), { key: 'Enter' });
    expect(topo()).toMatchObject({ k: 'film', info: FILME });
    expect(cartao).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ler a review' }));
    expect(cartao).toHaveBeenCalledOnce();
  });

  it('já na página do filme ou do amigo, só fecha o que está por cima', () => {
    nav.openFilm(FILME);
    nav.open({ k: 'reviews', info: FILME });
    nav.openFilm(FILME);
    expect(nav.state.stack.length).toBe(1);
    expect(nav.state.overlays.length).toBe(0);
    nav.openFriend('a');
    nav.openFriend('a');
    expect(nav.state.stack.length).toBe(2);
  });

  it('sem id, o nome aparece mas não é link', () => {
    render(<PersonLink>Alguém</PersonLink>);
    expect(screen.getByText('Alguém')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('símbolo de review', () => {
  it('na grade, o símbolo abre a review e o pôster abre o filme', () => {
    const filme = vi.fn(), review = vi.fn();
    render(<PosterCell title="Bacurau" note={4} review onReview={review} onClick={filme} />);
    fireEvent.click(screen.getByRole('link', { name: 'Ler a review de Bacurau' }));
    expect(review).toHaveBeenCalledOnce();
    expect(filme).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Bacurau, ★ 4' }));
    expect(filme).toHaveBeenCalledOnce();
  });

  it('na lista, é o símbolo no lugar da palavra Review', () => {
    render(<FilmRow title="Bacurau" note={4} review onClick={() => {}} />);
    expect(screen.getByRole('img', { name: 'Tem review' })).toBeTruthy();
    expect(screen.queryByText('Review')).toBeNull();
  });
});

describe('Curtida por', () => {
  const p = (id: string) => ({ id, username: id, display_name: id, bio: '', avatar: '', banner: '', since: '', top4: [] });
  const texto = (ids: string[], amigos: string[]) => render(<LikedBy ids={ids} friends={amigos.map(p)} />).container.textContent;
  it('escreve os nomes certos', () => {
    expect(texto(['Teteus'], ['Teteus'])).toBe('Teteus');
    expect(texto(['Teteus', 'Vanessa'], ['Teteus', 'Vanessa'])).toBe('Teteus e Vanessa');
    expect(texto(['Teteus', 'Vanessa', 'x', 'y'], ['Teteus', 'Vanessa'])).toBe('Teteus, Vanessa e mais 2');
    expect(texto(['x', 'y'], [])).toBe('2 pessoas');
  });
});
