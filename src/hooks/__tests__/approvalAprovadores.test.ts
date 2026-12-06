import { describe, it, expect } from 'vitest';
import { resolverAprovadoresRegra } from '../approvalAprovadores';

describe('resolverAprovadoresRegra', () => {
  it('le user_id da forma gravada pela UI', () => {
    expect(resolverAprovadoresRegra({ aprovadores: [{ user_id: 'u1', ordem: 1 }] as never })).toEqual(['u1']);
  });

  it('le id de regra gravada por SQL/backfill', () => {
    // O backfill antigo gravou [{ nome, id }]; ler so user_id deixava o
    // workflow sem etapa e ninguem conseguia aprovar.
    expect(
      resolverAprovadoresRegra({ aprovadores: [{ id: 'u2' }] as never }),
    ).toEqual(['u2']);
  });

  it('descarta entrada sem identificador e lista ausente', () => {
    expect(resolverAprovadoresRegra({ aprovadores: [{ user_id: '' }, {}] as never })).toEqual([]);
    expect(resolverAprovadoresRegra(null)).toEqual([]);
    expect(resolverAprovadoresRegra({})).toEqual([]);
  });

  it('mantem a ordem das etapas', () => {
    expect(
      resolverAprovadoresRegra({ aprovadores: [{ user_id: 'a' }, { user_id: 'b' }] as never }),
    ).toEqual(['a', 'b']);
  });
});
