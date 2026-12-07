// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChipMenu } from './ChipMenu';
import { ChipRow } from './ui/Chip';

vi.mock('../nav', () => ({ scroller: () => null }));
afterEach(cleanup);

const options = [{ value: '', label: 'Todos' }, { value: '2026', label: '2026' }];
const montar = (value = '', onChange = vi.fn()) => {
  render(<ChipRow label="Filtros" kind="group"><ChipMenu label="Ano" chip="Ano" value={value} options={options} onChange={onChange} /></ChipRow>);
  return onChange;
};
const chip = () => screen.getByRole('button', { name: /^Ano:/ });

describe('ChipMenu', () => {
  it('abre fora da fileira, para não ser cortado por ela', () => {
    montar();
    fireEvent.click(chip());
    expect(screen.getByRole('group').contains(screen.getByRole('listbox'))).toBe(false);
  });

  it('escolher uma opção avisa a tela e fecha o menu', () => {
    const onChange = montar();
    fireEvent.click(chip());
    const opcao = screen.getByRole('button', { name: '2026' });
    fireEvent.pointerDown(opcao);
    fireEvent.click(opcao);
    expect(onChange).toHaveBeenCalledWith('2026');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('fecha ao tocar fora, ao deslizar a fileira e com Esc', () => {
    montar();
    [() => fireEvent.pointerDown(document.body), () => fireEvent.scroll(screen.getByRole('group')), () => fireEvent.keyDown(document, { key: 'Escape' })].forEach((fechar) => {
      fireEvent.click(chip());
      expect(screen.getByRole('listbox')).toBeTruthy();
      fechar();
      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  it('fica aceso quando tem um filtro escolhido', () => {
    montar('2026');
    expect(chip().className).toContain(' on');
    cleanup();
    montar();
    expect(chip().className).not.toContain(' on');
  });
});
