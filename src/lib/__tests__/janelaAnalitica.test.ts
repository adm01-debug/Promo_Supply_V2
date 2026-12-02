import { describe, expect, it } from 'vitest';

import { JANELA_ANALITICA_MESES, inicioDaJanelaAnalitica } from '../janelaAnalitica';

describe('inicioDaJanelaAnalitica (etapa 216)', () => {
  it('a janela e de 12 meses', () => {
    expect(JANELA_ANALITICA_MESES).toBe(12);
  });

  it('volta exatamente 12 meses', () => {
    expect(inicioDaJanelaAnalitica(new Date('2026-12-02T01:00:00.000Z')))
      .toBe('2025-12-02T01:00:00.000Z');
  });

  it('atravessa a virada do ano', () => {
    expect(inicioDaJanelaAnalitica(new Date('2026-01-15T12:00:00.000Z')))
      .toBe('2025-01-15T12:00:00.000Z');
  });

  it('nao estoura em 29 de fevereiro de ano bissexto', () => {
    // 2024-02-29 menos 12 meses nao existe em 2023: o JS normaliza para 01/03.
    const r = inicioDaJanelaAnalitica(new Date('2024-02-29T00:00:00.000Z'));
    expect(r.startsWith('2023-03-01')).toBe(true);
  });

  it('nao altera a data recebida', () => {
    const agora = new Date('2026-12-02T01:00:00.000Z');
    inicioDaJanelaAnalitica(agora);
    expect(agora.toISOString()).toBe('2026-12-02T01:00:00.000Z');
  });

  it('devolve ISO, que e o formato que o filtro gte do Supabase espera', () => {
    expect(inicioDaJanelaAnalitica(new Date('2026-06-10T08:30:00.000Z')))
      .toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
