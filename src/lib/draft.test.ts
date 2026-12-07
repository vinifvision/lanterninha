// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { drafts } from './draft';

beforeEach(() => localStorage.clear());

describe('rascunho da review', () => {
  it('guarda o texto e devolve depois', () => {
    drafts.keep('m1', 'Gostei muito', true, {});
    expect(drafts.get('m1')).toEqual({ key: 'm1', note: 'Gostei muito', sp: true });
    expect(drafts.get('m2')).toBeNull();
  });

  it('não guarda quando o texto é igual à review salva', () => {
    drafts.keep('m1', 'Mudei', false, { note: 'Original' });
    drafts.keep('m1', 'Original', false, { note: 'Original' });
    expect(drafts.get('m1')).toBeNull();
  });

  it('guarda só os 20 mais recentes', () => {
    for (let i = 0; i < 25; i++) drafts.keep('m' + i, 'texto', false, {});
    expect(drafts.get('m0')).toBeNull();
    expect(drafts.get('m24')).not.toBeNull();
  });

  it('sair da conta apaga todos', () => {
    drafts.keep('m1', 'a', false, {});
    drafts.clearAll();
    expect(drafts.get('m1')).toBeNull();
  });

  it('dado estragado no aparelho não quebra', () => {
    localStorage.setItem('lantRascunhos', '[null, 3, {"key":1}]');
    expect(drafts.get('m1')).toBeNull();
    localStorage.setItem('lantRascunhos', '{quebrado');
    expect(drafts.get('m1')).toBeNull();
  });
});
