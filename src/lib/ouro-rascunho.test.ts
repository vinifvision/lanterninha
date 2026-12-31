// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { drafts, hasDrafts } from './draft';
import type { OuroVote } from './ouro';
import { ouroDraft } from './ouro-rascunho';

beforeEach(() => localStorage.clear());

describe('rascunho dos votos', () => {
  const voto: OuroVote = { cat: 'ano', film: { id: 1, t: 'Bacurau', y: '2026', img: '' } };

  it('volta igual, só para a mesma pessoa e a mesma edição', () => {
    ouroDraft.keep('2026', 'eu', [voto]);
    expect(ouroDraft.get('2026', 'eu')).toEqual([voto]);
    expect(ouroDraft.get('2026', 'outra')).toBeNull();
    expect(ouroDraft.get('teste', 'eu')).toBeNull();
  });
  it('tirar todos os votos não é o mesmo que não ter rascunho', () => {
    expect(ouroDraft.get('2026', 'eu')).toBeNull();
    ouroDraft.keep('2026', 'eu', []);
    expect(ouroDraft.get('2026', 'eu')).toEqual([]);
  });
  it('sair da conta apaga, e enquanto existe ele conta como algo não salvo', () => {
    ouroDraft.keep('2026', 'eu', [voto]);
    expect(hasDrafts()).toBe(true);
    drafts.clearAll();
    expect(ouroDraft.get('2026', 'eu')).toBeNull();
    expect(hasDrafts()).toBe(false);
  });
  it('dado estragado no aparelho não quebra', () => {
    for (const ruim of ['{x', '3', '{"edition":"2026","user":"eu","rows":7}']) {
      localStorage.setItem('lantOuro', ruim);
      expect(ouroDraft.get('2026', 'eu')).toBeNull();
    }
  });
});
