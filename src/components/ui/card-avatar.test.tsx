// @vitest-environment jsdom
// Peças base: cartão e avatar.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Avatar } from './Avatar';
import { Card } from './Card';

afterEach(cleanup);

describe('Card', () => {
  it('sem clique é só uma caixa', () => {
    render(<Card>Seu 2026</Card>);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Seu 2026').className).toBe('ui-card pad-m');
  });

  it('com clique vira botão e chama a função', () => {
    const fn = vi.fn();
    render(<Card onClick={fn} pad="l" label="Elenco e equipe">Elenco</Card>);
    const b = screen.getByRole('button', { name: 'Elenco e equipe' });
    expect(b.className).toContain('pad-l');
    fireEvent.click(b);
    expect(fn).toHaveBeenCalledOnce();
  });
});

describe('Avatar', () => {
  it('mostra a foto quando tem', () => {
    const { container } = render(<Avatar p={{ avatar: 'foto.jpg', display_name: 'Pedro', username: 'pedro' }} />);
    expect(container.querySelector('img')?.getAttribute('src')).toBe('foto.jpg');
  });

  it('sem foto, mostra a inicial do nome, depois do usuário, depois do fallback', () => {
    const { rerender } = render(<Avatar p={{ avatar: '', display_name: 'vanessa', username: 'v' }} />);
    expect(screen.getByText('V')).toBeTruthy();
    rerender(<Avatar p={{ avatar: '', display_name: '', username: 'teteus' }} />);
    expect(screen.getByText('T')).toBeTruthy();
    rerender(<Avatar p={null} fallback="lima@x.com" />);
    expect(screen.getByText('L')).toBeTruthy();
    rerender(<Avatar />);
    expect(screen.getByText('?')).toBeTruthy();
  });

  it('o anel só aparece quando tem novidade', () => {
    const { rerender } = render(<Avatar p={null} fallback="a" />);
    expect(screen.queryByLabelText('Tem novidade')).toBeNull();
    rerender(<Avatar p={null} fallback="a" ring />);
    expect(screen.getByLabelText('Tem novidade')).toBeTruthy();
  });

  it('aplica o tamanho só quando pedido', () => {
    const { container, rerender } = render(<Avatar fallback="a" />);
    expect(container.querySelector('.av')?.className).toBe('av');
    rerender(<Avatar fallback="a" size="m" />);
    expect(container.querySelector('.av')?.className).toBe('av av-m');
  });
});
