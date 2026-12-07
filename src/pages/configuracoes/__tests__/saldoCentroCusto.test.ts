import { describe, expect, it, vi } from 'vitest';

// A pagina importa o client do Supabase, que exige env no import. O teste cobre
// so a funcao pura de saldo, entao o client e dispensavel aqui.
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));

import { saldoExibidoDoCentroCusto } from '../ConfiguracoesCentroCusto';

// Item "budget_transactions vazio": a coluna "Disponivel" vinha de
// cost_centers.committed_amount/used_amount, colunas que nenhum gatilho
// alimenta (o unico escritor seria budget_transactions, tabela com 0 linhas),
// entao a tela dava 100% do teto como livre. Agora vem de
// check_budget_availability, a mesma funcao que trava a solicitacao.

describe('saldoExibidoDoCentroCusto', () => {
  it('sem resposta da RPC nao inventa saldo: cai em "apurando" e mantem o teto cadastrado', () => {
    const s = saldoExibidoDoCentroCusto(undefined, 50000);
    expect(s.apurado).toBe(false);
    expect(s.disponivel).toBeNull();
    expect(s.teto).toBe(50000);
  });

  it('com orcamento do periodo usa o disponivel da RPC, nao o teto', () => {
    const s = saldoExibidoDoCentroCusto(
      { has_budget: true, budget_total: 100000, budget_available: 1500.5 },
      999999,
    );
    expect(s.apurado).toBe(true);
    expect(s.temOrcamento).toBe(true);
    expect(s.teto).toBe(100000);
    expect(s.disponivel).toBe(1500.5);
  });

  it('numero em string (json do Postgres) e convertido', () => {
    const s = saldoExibidoDoCentroCusto(
      { has_budget: true, budget_total: '80000.00', budget_available: '-250.00' },
      0,
    );
    expect(s.teto).toBe(80000);
    expect(s.disponivel).toBe(-250);
  });

  it('centro de custo sem orcamento no periodo nao mostra saldo apurado', () => {
    const s = saldoExibidoDoCentroCusto(
      { has_budget: false, budget_total: 0, budget_available: 0 },
      30000,
    );
    expect(s.temOrcamento).toBe(false);
    expect(s.disponivel).toBeNull();
    expect(s.teto).toBe(30000);
  });

  it('teto zerado na RPC conta como sem orcamento, mesmo com has_budget true', () => {
    const s = saldoExibidoDoCentroCusto(
      { has_budget: true, budget_total: 0, budget_available: 0 },
      12345,
    );
    expect(s.temOrcamento).toBe(false);
    expect(s.disponivel).toBeNull();
  });
});
