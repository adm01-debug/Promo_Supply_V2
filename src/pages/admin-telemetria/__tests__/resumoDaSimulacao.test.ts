import { describe, expect, it, vi } from 'vitest';

// A pagina importa o client do Supabase, que exige env no import; aqui so a
// funcao pura de desembrulho do `summary` e exercitada.
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(), functions: { invoke: vi.fn() } } }));

import { resumoDaSimulacao } from '../AdminTelemetria';

// A edge `system-simulation` responde { message, summary } e a tela lia os
// contadores no topo de `data`: "undefined sucessos, undefined falhas",
// "sem cenarios" no badge e crash em details.map.

describe('resumoDaSimulacao', () => {
  it('le os contadores dentro de summary, nao no topo da resposta', () => {
    const r = resumoDaSimulacao({
      message: 'Simulation completed',
      summary: {
        total: 4,
        success: 3,
        error: 1,
        avgDuration: '123.45ms',
        details: [{ name: 'telemetry', status: 'success', duration: 90.2 }],
      },
    });
    expect(r.total).toBe(4);
    expect(r.success).toBe(3);
    expect(r.error).toBe(1);
    expect(r.avgDuration).toBe('123.45ms');
    expect(r.details).toHaveLength(1);
  });

  it('resposta no formato antigo (contadores no topo) falha em vez de virar undefined na tela', () => {
    expect(() => resumoDaSimulacao({ total: 4, success: 3, error: 1, details: [] })).toThrow(/summary/);
  });

  it('resposta vazia ou nula falha explicitamente', () => {
    expect(() => resumoDaSimulacao(null)).toThrow(/summary/);
    expect(() => resumoDaSimulacao({})).toThrow(/summary/);
  });

  it('summary incompleto nao quebra o card: details vira lista vazia e contadores viram 0', () => {
    const r = resumoDaSimulacao({ summary: { total: 0 } });
    expect(r.details).toEqual([]);
    expect(r.success).toBe(0);
    expect(r.error).toBe(0);
    expect(r.avgDuration).toBe('-');
  });
});
