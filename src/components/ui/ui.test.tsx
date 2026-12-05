// @vitest-environment jsdom
// Peças base: botão e chips aparecem certo e respondem ao clique.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Chip, ChipRow } from './Chip';

afterEach(cleanup);

describe('Button', () => {
  it('é dourado por padrão e não envia formulário sem querer', () => {
    render(<Button>Avaliar</Button>);
    const b = screen.getByRole('button', { name: 'Avaliar' });
    expect(b.className).toContain('btn-primary');
    expect(b.getAttribute('type')).toBe('button');
  });

  it('aceita a versão secundária, pequena e de largura toda', () => {
    render(<Button variant="secondary" size="sm" block>Editar perfil</Button>);
    const b = screen.getByRole('button');
    expect(b.className).toContain('btn-sec');
    expect(b.className).toContain('btn-sm');
    expect(b.className).toContain('block');
  });

  it('chama o clique', () => {
    const fn = vi.fn();
    render(<Button onClick={fn}>Ok</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(fn).toHaveBeenCalledOnce();
  });
});

describe('Chip', () => {
  it('marca só o chip escolhido numa fileira de abas', () => {
    render(
      <ChipRow label="Seções">
        <Chip on onClick={() => {}}>Pra você</Chip>
        <Chip on={false} onClick={() => {}}>Amigos</Chip>
      </ChipRow>,
    );
    expect(screen.getByRole('tablist', { name: 'Seções' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Pra você' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Amigos' }).getAttribute('aria-selected')).toBe('false');
  });

  it('numa fileira de opções usa aria-checked', () => {
    render(
      <ChipRow label="Tempo" kind="radiogroup">
        <Chip kind="radio" on onClick={() => {}}>Até 2h</Chip>
      </ChipRow>,
    );
    expect(screen.getByRole('radio').getAttribute('aria-checked')).toBe('true');
  });

  it('chama o clique e mostra a bolinha só quando tem novidade', () => {
    const fn = vi.fn();
    const { rerender } = render(<Chip on={false} onClick={fn}>Amigos</Chip>);
    expect(screen.queryByLabelText('Novidades')).toBeNull();
    fireEvent.click(screen.getByRole('tab'));
    expect(fn).toHaveBeenCalledOnce();
    rerender(<Chip on={false} onClick={fn} dot>Amigos</Chip>);
    expect(screen.getByLabelText('Novidades')).toBeTruthy();
  });

  it('como filtro, liga e desliga com aria-pressed', () => {
    render(<ChipRow label="Filtros" kind="group"><Chip kind="toggle" on onClick={() => {}}>Só os que não vi</Chip></ChipRow>);
    expect(screen.getByRole('group').getAttribute('aria-label')).toBe('Filtros');
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });

  it('não chama o clique quando está desativado', () => {
    const fn = vi.fn();
    render(<Chip on={false} onClick={fn} disabled>Amigos</Chip>);
    fireEvent.click(screen.getByRole('tab'));
    expect(fn).not.toHaveBeenCalled();
  });
});
